import { spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { parseVTTToSegments, convertSegmentsToSRT } from "../ai/captionService.js";

async function processGeneratedSubtitles(subPath) {
	try {
		if (fs.existsSync(subPath)) {
			const content = await fs.promises.readFile(subPath, "utf-8");
			const segments = parseVTTToSegments(content, 3);
			const srt = convertSegmentsToSRT(segments);
			const duration = segments.length > 0 ? segments[segments.length - 1].end : 0;
			return { segments, srt, duration };
		}
	} catch (e) {
		console.warn("Error parsing generated subtitles:", e);
	}
	return { segments: [], srt: "", duration: 0 };
}

/**
 * Free Edge-TTS synthesis using Microsoft Neural Voices (Edge-TTS).
 * Zero cost, unlimited, no API key required.
 */
function formatPitchArg(pitch) {
	if (typeof pitch === "number" && Number.isFinite(pitch)) {
		const hz = Math.max(-45, Math.min(45, Math.round(pitch)));
		return hz >= 0 ? `+${hz}Hz` : `${hz}Hz`;
	}
	const m = String(pitch || "+0Hz").trim().match(/^([+-]?\d+)\s*hz$/i);
	if (m) {
		const hz = Math.max(-45, Math.min(45, Number.parseInt(m[1], 10)));
		return hz >= 0 ? `+${hz}Hz` : `${hz}Hz`;
	}
	return "+0Hz";
}

export async function synthesizeEdgeTTS({
	text,
	voice = "en-US-ChristopherNeural",
	rate = 1.0,
	pitch = "+0Hz",
	outputPath,
}) {
	if (!text || !text.trim()) {
		throw new Error("Text is required for Edge-TTS");
	}

	// Rate formatting for edge-tts CLI (e.g. "+0%", "+20%", "-10%")
	const percent = Math.round((rate - 1.0) * 100);
	const rateArg = percent >= 0 ? `+${percent}%` : `${percent}%`;
	const pitchArg = formatPitchArg(pitch);

	// Subtitle file path alongside the audio output
	const subPath = outputPath.replace(/\.[^.]+$/, ".vtt");

	// Write text to a temporary UTF-8 file to avoid Windows command-line quoting/escaping issues
	const tempDir = os.tmpdir();
	const tempTextPath = path.join(
		tempDir,
		`edge_tts_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.txt`
	);

	await fs.promises.writeFile(tempTextPath, text.trim(), "utf-8");

	const cleanupTemp = async () => {
		try {
			await fs.promises.unlink(tempTextPath);
		} catch {}
	};

	// Note: omit --pitch from edge-tts CLI because Bangla Neural voices reject non-zero SSML pitch;
	// character pitch shifting is handled reliably in FFmpeg during dialogue stitching.
	const args = [
		"--voice",
		voice,
		"--file",
		tempTextPath,
		"--rate",
		rateArg,
		"--write-media",
		outputPath,
		"--write-subtitles",
		subPath,
	];

	return new Promise((resolve, reject) => {
		// Try global edge-tts first
		const child = spawn("edge-tts", args, { shell: true });
		let stderr = "";

		child.stderr.on("data", (data) => {
			stderr += data.toString();
		});

		child.on("close", async (code) => {
			if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
				await cleanupTemp();
				const { segments, srt, duration } = await processGeneratedSubtitles(subPath);
				return resolve({
					success: true,
					provider: "edge-tts",
					voice,
					outputPath,
					subtitlePath: subPath,
					segments,
					srt,
					duration,
				});
			}

			// Fallback: try python -m edge_tts
			const pyChild = spawn(
				"python",
				["-m", "edge_tts", ...args],
				{ shell: true }
			);
			let pyStderr = "";
			pyChild.stderr.on("data", (d) => {
				pyStderr += d.toString();
			});
			pyChild.on("close", async (pyCode) => {
				await cleanupTemp();
				if (
					pyCode === 0 &&
					fs.existsSync(outputPath) &&
					fs.statSync(outputPath).size > 0
				) {
					const { segments, srt, duration } = await processGeneratedSubtitles(subPath);
					resolve({
						success: true,
						provider: "edge-tts",
						voice,
						outputPath,
						subtitlePath: subPath,
						segments,
						srt,
						duration,
					});
				} else {
					reject(new Error(`Edge-TTS failed: ${stderr || pyStderr || "Unknown error"}`));
				}
			});
			pyChild.on("error", async (pyErr) => {
				await cleanupTemp();
				reject(pyErr);
			});
		});

		child.on("error", async (err) => {
			// Fallback if edge-tts CLI binary is not in PATH directly
			const pyChild = spawn(
				"python",
				["-m", "edge_tts", ...args],
				{ shell: true }
			);
			let pyStderr = "";
			pyChild.stderr.on("data", (d) => {
				pyStderr += d.toString();
			});
			pyChild.on("close", async (pyCode) => {
				await cleanupTemp();
				if (
					pyCode === 0 &&
					fs.existsSync(outputPath) &&
					fs.statSync(outputPath).size > 0
				) {
					const { segments, srt, duration } = await processGeneratedSubtitles(subPath);
					resolve({
						success: true,
						provider: "edge-tts",
						voice,
						outputPath,
						subtitlePath: subPath,
						segments,
						srt,
						duration,
					});
				} else {
					reject(new Error(`Edge-TTS failed: ${pyStderr || err.message}`));
				}
			});
			pyChild.on("error", async () => {
				await cleanupTemp();
				reject(err);
			});
		});
	});
}
