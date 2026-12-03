import { NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import { spawn } from "node:child_process";
import { runFFmpeg, probeVideo } from "@/lib/ffmpeg";
import { POST as processVideoPost } from "@/app/api/process/route";

function runPythonTracker(args) {
	return new Promise((resolve, reject) => {
		const proc = spawn("python", args, { cwd: process.cwd() });
		let stdout = "";
		let stderr = "";
		proc.stdout.on("data", (d) => {
			stdout += d.toString();
		});
		proc.stderr.on("data", (d) => {
			stderr += d.toString();
		});
		proc.on("close", (code) => {
			if (code !== 0) {
				reject(new Error(`Sports tracker failed (code ${code}): ${stderr || stdout}`));
				return;
			}
			const markerLine = stdout.split(/\r?\n/).find((l) => l.startsWith("SPORTS_TRACK_RESULT="));
			if (!markerLine) {
				reject(new Error(`Sports tracker did not return summary. stdout=${stdout}`));
				return;
			}
			try {
				resolve(JSON.parse(markerLine.replace("SPORTS_TRACK_RESULT=", "").trim()));
			} catch (e) {
				reject(new Error(`Invalid tracker JSON: ${e.message}`));
			}
		});
		proc.on("error", (e) => reject(e));
	});
}

export async function POST(request) {
	const tempFilesToClean = [];
	try {
		const body = await request.json();
		const {
			filename,
			clip = { start: 0, end: 32, hasGoal: true, goalTime: null },
			aspectRatio = "9:16",
			resolution = "1080p",
			goalReplayEnabled = true,
			trackStride = 3,
			...restProcessOptions
		} = body;

		if (!filename) {
			return NextResponse.json({ error: "No video filename specified" }, { status: 400 });
		}

		const uploadDir = path.join(process.cwd(), "public", "uploads");
		const inputVideoPath = path.join(uploadDir, path.basename(filename));
		if (!fsSync.existsSync(inputVideoPath)) {
			return NextResponse.json({ error: "Input video not found" }, { status: 404 });
		}

		const srcMeta = await probeVideo(inputVideoPath);
		const start = Math.max(0, Number(clip?.start) || 0);
		const end = Math.min(srcMeta.duration || 99999, Number(clip?.end) > start ? Number(clip.end) : Math.min(srcMeta.duration || 32, start + 32));
		const trackerScript = path.join(process.cwd(), "src", "services", "sports", "sportsTracker.py");

		const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
		const trackedSilentPath = path.join(uploadDir, `sports_tracked_${uid}.mp4`);
		const muxedInputName = `sports_muxed_${uid}.mp4`;
		const muxedInputPath = path.join(uploadDir, muxedInputName);
		tempFilesToClean.push(trackedSilentPath, muxedInputPath);

		// 1. Run YOLOv8 + OpenCV frame-by-frame ball circle, trajectory arrow, player spotlight, and 0.5x Slow-Mo Goal Replay
		const pyArgs = [
			trackerScript,
			"--input",
			inputVideoPath,
			"--output",
			trackedSilentPath,
			"--start",
			start.toFixed(3),
			"--end",
			end.toFixed(3),
			"--aspect",
			aspectRatio || "16:9",
			"--track-stride",
			String(Math.max(1, Number(trackStride) || 3)),
		];

		if (goalReplayEnabled && clip?.hasGoal) {
			const gTime =
				clip.goalTime !== null && clip.goalTime !== undefined && Number.isFinite(Number(clip.goalTime))
					? Number(clip.goalTime)
					: Math.max(start + 2.0, end - 4.2);
			pyArgs.push("--goal-time", gTime.toFixed(3));
		} else {
			pyArgs.push("--no-replay");
		}

		const trackInfo = await runPythonTracker(pyArgs);

		// 2. Mux tracked visuals (h264) + synced original match audio (main + 0.50x slow-mo replay audio!)
		const totalDur = Number(trackInfo.totalDuration) || Math.max(1, end - start);
		const muxArgs = ["-i", trackedSilentPath];
		const filterParts = [];

		if (srcMeta.hasAudio) {
			muxArgs.push("-i", inputVideoPath);
			const mainDur = Number(trackInfo.mainDuration) || Math.max(0.5, end - start);
			filterParts.push(
				`[1:a]atrim=${start.toFixed(3)}:${end.toFixed(3)},asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${mainDur.toFixed(3)},atrim=0:${mainDur.toFixed(3)}[amain]`
			);

			if (trackInfo.hasGoalReplay && trackInfo.replayDuration > 0.2) {
				const rDur = Number(trackInfo.replayDuration);
				const rs = Number(trackInfo.replaySrcStart) || Math.max(start, end - 3.8);
				const re = Math.max(rs + 0.4, Number(trackInfo.replaySrcEnd) || end);
				filterParts.push(
					`[1:a]atrim=${rs.toFixed(3)}:${re.toFixed(3)},asetpts=PTS-STARTPTS,atempo=0.50,aformat=sample_rates=44100:channel_layouts=stereo,volume=0.85,apad=whole_dur=${rDur.toFixed(3)},atrim=0:${rDur.toFixed(3)}[areplay]`
				);
				filterParts.push(`[amain][areplay]concat=n=2:v=0:a=1[amux]`);
			} else {
				filterParts.push(`[amain]acopy[amux]`);
			}
			muxArgs.push("-filter_complex", filterParts.join(";"), "-map", "0:v", "-map", "[amux]");
		} else {
			muxArgs.push("-f", "lavfi", "-t", totalDur.toFixed(3), "-i", "anullsrc=channel_layout=stereo:sample_rate=44100");
			muxArgs.push("-map", "0:v", "-map", "1:a");
		}

		muxArgs.push(
			"-c:v",
			"libx264",
			"-preset",
			"veryfast",
			"-crf",
			"19",
			"-pix_fmt",
			"yuv420p",
			"-c:a",
			"aac",
			"-b:a",
			"192k",
			"-shortest",
			"-y",
			muxedInputPath
		);

		await runFFmpeg(muxArgs);

		// 3. Pass tracked+audio intermediate clip through standard anti-copyright / caption / voice pipeline -> saves into Documents/Studio/Sports!
		const originalCleanBase = path.basename(filename);
		const processPayload = {
			...restProcessOptions,
			filename: muxedInputName,
			customTitle: originalCleanBase,
			outputSubfolder: "Sports",
			aspectRatio,
			resolution,
			highlightClips: [],
			trim: { enabled: false, start: 0, end: 0 },
			cliffhangerHook: { enabled: false },
			// NEVER horizontally flip Sports tracking text/badges ("GOAL", "REPLAY", arrows)
			mirror: false,
			applyZoom: false,
		};

		const internalReq = new Request("http://localhost/api/process", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(processPayload),
		});

		const procResponse = await processVideoPost(internalReq);
		const procJson = await procResponse.json();
		if (!procResponse.ok || !procJson.success) {
			return NextResponse.json({ error: procJson.error || "Sports final render failed" }, { status: procResponse.status || 500 });
		}

		return NextResponse.json({
			...procJson,
			tracking: trackInfo,
		});
	} catch (error) {
		console.error("Sports process error:", error);
		return NextResponse.json({ error: error.message || "Sports processing error" }, { status: 500 });
	} finally {
		for (const tmp of tempFilesToClean) {
			try {
				await fs.unlink(tmp);
			} catch {}
		}
	}
}
