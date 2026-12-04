import { NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { probeVideo } from "@/lib/ffmpeg";
import { extractKeyFrames, getGeminiApiKey } from "@/services/ai/videoVision";

const BUNDLED_FFMPEG = path.join(process.cwd(), "Docs", "Software", "ffmpeg.exe");
const FFMPEG_BIN = fs.existsSync(BUNDLED_FFMPEG) ? BUNDLED_FFMPEG : "ffmpeg";

/**
 * Sample 1-second RMS audio energy across the match video to detect crowd roar / goal spikes fast.
 */
function sampleAudioPeaks(videoPath, duration) {
	return new Promise((resolve) => {
		const args = [
			"-vn",
			"-i",
			videoPath,
			"-af",
			"astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level",
			"-f",
			"null",
			"-",
		];
		const proc = spawn(FFMPEG_BIN, args);
		let stderr = "";
		proc.stderr.on("data", (chunk) => {
			stderr += chunk.toString();
		});
		proc.on("close", () => {
			const bins = [];
			const lines = stderr.split(/\r?\n/);
			let currentPts = 0;
			for (const line of lines) {
				const ptsMatch = line.match(/pts_time:\s*([\d.]+)/);
				if (ptsMatch) {
					currentPts = Number.parseFloat(ptsMatch[1]) || 0;
				}
				const rmsMatch = line.match(/lavfi\.astats\.Overall\.RMS_level=([-\d.]+|-inf)/);
				if (rmsMatch) {
					const db = rmsMatch[1] === "-inf" ? -90 : Number.parseFloat(rmsMatch[1]);
					if (Number.isFinite(db)) {
						bins.push({ time: currentPts, db });
					}
				}
			}
			// Sort loudest excitement timestamps descending
			bins.sort((a, b) => b.db - a.db);
			const chosenPeaks = [];
			for (const item of bins) {
				if (item.time < 4 || item.time > Math.max(5, duration - 1)) continue;
				const tooClose = chosenPeaks.some((p) => Math.abs(p.time - item.time) < 34);
				if (!tooClose) {
					chosenPeaks.push(item);
				}
				if (chosenPeaks.length >= 6) break;
			}
			resolve(chosenPeaks);
		});
		proc.on("error", () => resolve([]));
	});
}

async function analyzeWithGeminiSports(frames, duration, apiKey) {
	if (!apiKey || !frames?.length) return null;
	try {
		const promptText = `You are a football / sports highlights director AI.
Given chronological video frames from a ${duration.toFixed(1)}s match clip, identify the 3 to 5 most exciting highlights (especially GOALS, shots on target, close saves, or big attacks).
For each clip:
- Keep each clip between 28 and 35 seconds long (or max available if video is shorter).
- If a GOAL happens inside that segment, set "hasGoal": true and provide "goalTime" (EXACT second inside the source video when the ball crosses the goal line / hits the net — NOT later cheering!). Keep goalTime roughly 4-6 seconds before "end" so buildup comes first and slow-mo replay fits cleanly after!
- Output STRICT JSON array of 3 to 5 clips:
[{"label":"Goal Highlight #1","start":12.0,"end":44.0,"hasGoal":true,"goalTime":38.5,"reason":"Long shot goal & celebration"}]`;

		const parts = [{ text: promptText }];
		for (const f of frames) {
			const cleanB64 = f.base64.replace(/^data:image\/\w+;base64,/, "");
			parts.push({ inline_data: { mime_type: "image/jpeg", data: cleanB64 } });
		}
		const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
		const res = await fetch(endpoint, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				contents: [{ parts }],
				generationConfig: { temperature: 0.25, responseMimeType: "application/json" },
			}),
		});
		if (!res.ok) return null;
		const payload = await res.json();
		const txt = payload.candidates?.[0]?.content?.parts?.[0]?.text || "";
		const parsed = JSON.parse(txt.replace(/```json|```/gi, "").trim());
		return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
	} catch {
		return null;
	}
}

export async function POST(request) {
	try {
		const { filename, targetMode = "short", videoTitle = "", apiKey = "" } = await request.json();
		if (!filename) {
			return NextResponse.json({ error: "No video filename provided" }, { status: 400 });
		}

		const videoPath = path.join(process.cwd(), "public", "uploads", path.basename(filename));
		if (!fs.existsSync(videoPath)) {
			return NextResponse.json({ error: "Uploaded video file not found" }, { status: 404 });
		}

		const meta = await probeVideo(videoPath);
		const duration = Math.max(4, Number(meta.duration) || 35);
		const desiredSpan = targetMode === "short" ? 32 : 34;

		let clips = [];
		const resolvedKey = apiKey || getGeminiApiKey();
		const audioPeaks = await sampleAudioPeaks(videoPath, duration);

		// Optional Gemini Vision confirmation over sampled keyframes
		let visionClips = null;
		if (resolvedKey) {
			try {
				const frameCount = Math.min(20, Math.max(8, Math.floor(duration / 8)));
				const { frames } = await extractKeyFrames(videoPath, frameCount);
				visionClips = await analyzeWithGeminiSports(frames, duration, resolvedKey);
			} catch {}
		}

		if (Array.isArray(visionClips) && visionClips.length > 0) {
			clips = visionClips.slice(0, targetMode === "short" ? 5 : 4).map((c, idx) => {
				let start = Math.max(0, Number(c.start) || 0);
				let end = Math.min(duration, Number(c.end) || start + desiredSpan);
				if (duration >= 30 && end - start < 29) {
					end = Math.min(duration, start + 32);
					if (end - start < 30) start = Math.max(0, end - 32);
				} else if (end - start > 35) {
					end = start + 35;
				}
				const hasGoal = Boolean(c.hasGoal);
				let goalTime = hasGoal ? Number(c.goalTime) : null;
				if (hasGoal && (!Number.isFinite(goalTime) || goalTime < start + 2 || goalTime > end)) {
					goalTime = Math.max(start + 2, end - 4.5);
				}
				const estReplay = hasGoal ? 7.2 : 0;
				return {
					id: `sport_${idx + 1}`,
					label: c.label || (hasGoal ? `⚽ গোল হাইলাইট #${idx + 1}` : `🔥 ম্যাচ অ্যাকশন #${idx + 1}`),
					start: Number(start.toFixed(1)),
					end: Number(end.toFixed(1)),
					hasGoal,
					goalTime: hasGoal ? Number(goalTime.toFixed(1)) : null,
					estimatedTotalWithReplay: Number((end - start + estReplay).toFixed(1)),
					reason: c.reason || (hasGoal ? "গোল মুহূর্ত ও স্লো-মো রিপ্লে (~40s)" : "উত্তেজনাপূর্ণ ম্যাচ অ্যাকশন (30-35s)"),
					enabled: true,
				};
			});
		} else if (duration <= 24) {
			// Very short uploaded clip (<=24s): treat as 1 full highlight + goal replay candidate
			const peakTime = audioPeaks.length > 0 ? Math.max(2.0, audioPeaks[0].time - 1.4) : Math.max(2, duration - 4.0);
			const clampedGoal = Math.max(2.0, Math.min(duration - 1.4, peakTime));
			clips = [
				{
					id: "sport_1",
					label: `⚽ গোল ও অ্যাকশন (${duration.toFixed(0)}s + Slow-Mo)`,
					start: 0,
					end: Number(duration.toFixed(1)),
					hasGoal: true,
					goalTime: Number(clampedGoal.toFixed(1)),
					estimatedTotalWithReplay: Number((duration + 7.2).toFixed(1)),
					reason: "গোল ও হাইলাইট + ০.৫x স্লো-মো রিপ্লে",
					enabled: true,
				},
			];
		} else {
			// Guarantee 3 to 5 highlights for Shorts dropdown inspection (32s segments for long matches, sliding windows for medium clips)
			const desiredCount = targetMode === "short" ? (duration >= 95 ? 5 : duration >= 55 ? 4 : 3) : Math.min(4, Math.max(2, Math.floor(duration / 32)));
			const segLen = Math.min(34, Math.max(18, Math.min(desiredSpan, duration * 0.68)));
			const candidateTimes = [];
			for (const pk of audioPeaks) {
				if (candidateTimes.every((t) => Math.abs(t - pk.time) >= Math.max(10, (duration - segLen) / Math.max(2, desiredCount)))) {
					candidateTimes.push(pk.time);
				}
				if (candidateTimes.length >= desiredCount) break;
			}
			while (candidateTimes.length < desiredCount) {
				const slotIdx = candidateTimes.length;
				const fallbackCenter = ((slotIdx + 0.65) / desiredCount) * duration;
				candidateTimes.push(Math.max(4, Math.min(duration - 2.5, fallbackCenter)));
			}

			clips = candidateTimes.slice(0, desiredCount).map((pkTime, idx) => {
				let end = Math.min(duration, Math.max(segLen, pkTime + 4.5));
				let start = Math.max(0, end - segLen);
				if (end - start < segLen && duration >= segLen) {
					end = Math.min(duration, start + segLen);
				}
				// Crowd roar peaks ~1.4s after ball hits the net, so bias goalTime right at the actual shot/goal frame
				const rawGoal = pkTime - 1.4;
				const goalTime = Math.max(start + 2.5, Math.min(end - 1.6, rawGoal));
				const isGoalCandidate = idx < 2 || pkTime === audioPeaks[0]?.time;
				return {
					id: `sport_${idx + 1}`,
					label: isGoalCandidate ? `⚽ গোল হাইলাইট #${idx + 1}` : `⚡ অ্যাকশন ক্লিপ #${idx + 1}`,
					start: Number(start.toFixed(1)),
					end: Number(end.toFixed(1)),
					hasGoal: isGoalCandidate,
					goalTime: isGoalCandidate ? Number(goalTime.toFixed(1)) : null,
					estimatedTotalWithReplay: Number((end - start + (isGoalCandidate ? 7.2 : 0)).toFixed(1)),
					reason: isGoalCandidate
						? "গোল মুহূর্ত + ০.৫x স্লো-মো রিপ্লে (~40s)"
						: "বল ট্র্যাকিং অ্যাকশন (9:16)",
					enabled: true,
				};
			});
			clips.sort((a, b) => a.start - b.start);
		}

		return NextResponse.json({
			success: true,
			duration,
			source: visionClips ? "Sports AI Vision + Crowd Audio Analyzer" : "Crowd Roar & Match Highlights Analyzer",
			clips,
		});
	} catch (err) {
		console.error("Sports analyze error:", err);
		return NextResponse.json({ error: err.message || "Failed to analyze sports video" }, { status: 500 });
	}
}
