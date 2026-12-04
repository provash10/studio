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

async function analyzeWithGeminiSports(frames, duration, apiKey, requestedCount = 5) {
	if (!apiKey || !frames?.length) return null;
	try {
		const promptText = `You are a football / sports highlights director AI.
Given chronological video frames from a ${duration.toFixed(1)}s match clip, identify the top ${requestedCount} BEST exciting moments (prioritize GOALS first, then shots on target, close saves, or big attacks).
For each clip:
- If a GOAL happens inside that segment ("hasGoal": true): make the segment 31 to 33 seconds long (or max available) and set "goalTime" at the exact second the ball crosses the goal line / hits the net (4-6 seconds before "end") so adding the 0.5x slow-mo replay produces a 35-40s Short!
- If NO goal happens ("hasGoal": false): make the segment 37 to 39 seconds long (or max available) so the final Short is 35-40s!
- Output STRICT JSON array of up to ${requestedCount} distinct highlights:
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
		const { filename, targetMode = "short", videoTitle = "", apiKey = "", shortsCount = 5 } = await request.json();
		if (!filename) {
			return NextResponse.json({ error: "No video filename provided" }, { status: 400 });
		}

		const videoPath = path.join(process.cwd(), "public", "uploads", path.basename(filename));
		if (!fs.existsSync(videoPath)) {
			return NextResponse.json({ error: "Uploaded video file not found" }, { status: 404 });
		}

		const meta = await probeVideo(videoPath);
		const duration = Math.max(4, Number(meta.duration) || 35);
		const requestedCount = targetMode === "short" ? Math.max(1, Math.min(8, Number(shortsCount) || 5)) : 4;
		const goalSpan = 32; // + ~7.6s slow-mo replay / 1.06x speed = ~37s output (35-40s)
		const actionSpan = 38; // 38s / 1.06x speed = ~36s output (35-40s)

		let clips = [];
		const resolvedKey = apiKey || getGeminiApiKey();
		const audioPeaks = await sampleAudioPeaks(videoPath, duration);

		// Optional Gemini Vision confirmation over sampled keyframes
		let visionClips = null;
		if (resolvedKey) {
			try {
				const frameCount = Math.min(20, Math.max(8, Math.floor(duration / 8)));
				const { frames } = await extractKeyFrames(videoPath, frameCount);
				visionClips = await analyzeWithGeminiSports(frames, duration, resolvedKey, requestedCount);
			} catch {}
		}

		if (Array.isArray(visionClips) && visionClips.length > 0) {
			clips = visionClips.slice(0, requestedCount).map((c, idx) => {
				const hasGoal = Boolean(c.hasGoal);
				const targetLen = hasGoal ? goalSpan : actionSpan;
				let start = Math.max(0, Number(c.start) || 0);
				let end = Math.min(duration, Number(c.end) || start + targetLen);
				if (duration >= targetLen) {
					if (end - start < targetLen - 2) {
						end = Math.min(duration, start + targetLen);
						if (end - start < targetLen - 2) start = Math.max(0, end - targetLen);
					} else if (end - start > targetLen + 2) {
						end = start + targetLen;
					}
				}
				let goalTime = hasGoal ? Number(c.goalTime) : null;
				if (hasGoal && (!Number.isFinite(goalTime) || goalTime < start + 2 || goalTime > end)) {
					goalTime = Math.max(start + 2, end - 4.5);
				}
				const estReplay = hasGoal ? 7.4 : 0;
				return {
					id: `sport_${idx + 1}`,
					label: c.label || (hasGoal ? `⚽ গোল হাইলাইট #${idx + 1}` : `🔥 ম্যাচ অ্যাকশন #${idx + 1}`),
					start: Number(start.toFixed(1)),
					end: Number(end.toFixed(1)),
					hasGoal,
					goalTime: hasGoal ? Number(goalTime.toFixed(1)) : null,
					estimatedTotalWithReplay: Number(((end - start + estReplay) / 1.06).toFixed(1)),
					reason: c.reason || (hasGoal ? "গোল মুহূর্ত + ০.৫x স্লো-মো রিপ্লে (35-40s)" : "উত্তেজনাপূর্ণ ম্যাচ অ্যাকশন (35-40s)"),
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
					estimatedTotalWithReplay: Number(((duration + 7.4) / 1.06).toFixed(1)),
					reason: "গোল ও হাইলাইট + ০.৫x স্লো-মো রিপ্লে",
					enabled: true,
				},
			];
		} else {
			// Pick requestedCount (default 5) BEST non-overlapping / high-excitement moments across the match (~35-40s each)
			const segBase = Math.min(actionSpan, duration);
			const minGap = Math.max(8, (duration - goalSpan) / Math.max(1, requestedCount));
			const candidateTimes = [];
			for (const pk of audioPeaks) {
				if (candidateTimes.every((t) => Math.abs(t - pk.time) >= minGap)) {
					candidateTimes.push(pk.time);
				}
				if (candidateTimes.length >= requestedCount) break;
			}
			// Fill any remaining requested slots evenly over uncovered best match segments
			for (let slot = 0; candidateTimes.length < requestedCount && slot < requestedCount * 2; slot++) {
				const fallbackCenter = ((slot + 0.55) / requestedCount) * duration;
				const clamped = Math.max(4, Math.min(duration - 2.5, fallbackCenter));
				if (candidateTimes.every((t) => Math.abs(t - clamped) >= Math.max(6, minGap * 0.65))) {
					candidateTimes.push(clamped);
				}
			}
			while (candidateTimes.length < requestedCount) {
				const slotIdx = candidateTimes.length;
				candidateTimes.push(Math.max(4, Math.min(duration - 2.5, ((slotIdx + 0.5) / requestedCount) * duration)));
			}

			clips = candidateTimes.slice(0, requestedCount).map((pkTime, idx) => {
				const isGoalCandidate = idx < 2 || pkTime === audioPeaks[0]?.time;
				const segLen = Math.min(duration, isGoalCandidate ? goalSpan : segBase);
				let end = Math.min(duration, Math.max(segLen, pkTime + 4.5));
				let start = Math.max(0, end - segLen);
				if (end - start < segLen && duration >= segLen) {
					end = Math.min(duration, start + segLen);
				}
				// Crowd roar peaks ~1.4s after ball hits the net, so bias goalTime right at the actual shot/goal frame
				const rawGoal = pkTime - 1.4;
				const goalTime = Math.max(start + 2.5, Math.min(end - 1.6, rawGoal));
				const estOut = ((end - start) + (isGoalCandidate ? 7.4 : 0)) / 1.06;
				return {
					id: `sport_${idx + 1}`,
					label: isGoalCandidate ? `⚽ গোল হাইলাইট #${idx + 1}` : `⚡ অ্যাকশন ক্লিপ #${idx + 1}`,
					start: Number(start.toFixed(1)),
					end: Number(end.toFixed(1)),
					hasGoal: isGoalCandidate,
					goalTime: isGoalCandidate ? Number(goalTime.toFixed(1)) : null,
					estimatedTotalWithReplay: Number(estOut.toFixed(1)),
					reason: isGoalCandidate
						? "গোল মুহূর্ত + ০.৫x স্লো-মো রিপ্লে (35-40s)"
						: "বল ট্র্যাকিং অ্যাকশন (35-40s)",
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
