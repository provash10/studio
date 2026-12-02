import path from "path";
import fs from "fs";
import { synthesizeEdgeTTS } from "./edgeTTS.js";
import { synthesizeElevenLabs } from "./elevenLabs.js";
import { synthesizeSystemTTS } from "./systemTTS.js";

const voicesCatalog = JSON.parse(
	fs.readFileSync(new URL("./voices.json", import.meta.url), "utf-8")
);

/**
 * Unified Voice Service Hub
 * Supports Free Edge-TTS (Bangla/English), Premium ElevenLabs, and Offline Fallback.
 */
export async function generateSpeech({
	text,
	provider = "edge", // 'edge', 'elevenlabs', 'system', 'auto'
	voice = "en-US-ChristopherNeural",
	apiKey,
	rate = 1.0,
	pitch = "+0Hz",
	outputDir = path.join(process.cwd(), "public", "temp"),
}) {
	if (!fs.existsSync(outputDir)) {
		fs.mkdirSync(outputDir, { recursive: true });
	}

	const fileName = `voice_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.mp3`;
	const outputPath = path.join(outputDir, fileName);

	// Provider routing:
	// 1. If provider is explicitly elevenlabs and apiKey is provided -> ElevenLabs
	if (provider === "elevenlabs" && apiKey) {
		try {
			await synthesizeElevenLabs({
				text,
				voiceId: voice || "21m00Tcm4TlvDq8ikWAM",
				apiKey,
				outputPath,
			});
			return {
				success: true,
				fileName,
				url: `/temp/${fileName}`,
				provider: "elevenlabs",
				voice,
			};
		} catch (err) {
			console.warn("ElevenLabs failed, falling back to Free Edge-TTS:", err.message);
		}
	}

	// 2. Default to Free Edge-TTS (high-quality Microsoft neural voice, zero cost) with retry on transient rate-limit
	const normalizedText = String(text).normalize("NFC").trim();
	const rawVoice = String(voice || "");
	const effectiveVoice = rawVoice.includes("Neural") ? rawVoice : "en-US-ChristopherNeural";
	let lastEdgeErr = null;
	for (let attempt = 0; attempt < 3; attempt++) {
		try {
			if (attempt > 0) {
				await new Promise((r) => setTimeout(r, attempt * 1500));
			}
			const edgeResult = await synthesizeEdgeTTS({
				text: normalizedText,
				voice: effectiveVoice,
				rate,
				pitch,
				outputPath,
			});
			return {
				success: true,
				fileName,
				url: `/temp/${fileName}`,
				provider: "edge-tts",
				voice: effectiveVoice,
				segments: edgeResult.segments || [],
				srt: edgeResult.srt || "",
				duration: edgeResult.duration || 0,
			};
		} catch (edgeErr) {
			lastEdgeErr = edgeErr;
			console.warn(`Edge-TTS attempt ${attempt + 1} failed:`, edgeErr.message);
		}
	}
	console.warn("Edge-TTS failed after retries, trying System TTS fallback:", lastEdgeErr?.message);

	// 3. Fallback to System TTS (Windows offline)
	const wavFileName = fileName.replace(".mp3", ".wav");
	const wavOutputPath = path.join(outputDir, wavFileName);
	await synthesizeSystemTTS({
		text,
		outputPath: wavOutputPath,
	});

	return {
		success: true,
		fileName: wavFileName,
		url: `/temp/${wavFileName}`,
		provider: "system-tts",
		voice: "system-default",
	};
}

export function getVoiceCatalog() {
	return voicesCatalog;
}
