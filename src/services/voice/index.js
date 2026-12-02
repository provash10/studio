import path from "path";
import fs from "fs";
import { synthesizeEdgeTTS } from "./edgeTTS.js";
import { synthesizeElevenLabs } from "./elevenLabs.js";
import { synthesizeSystemTTS } from "./systemTTS.js";
import { probeVideo, runFFmpeg } from "../../lib/ffmpeg.js";
import { generateAutoCaptions, convertSegmentsToSRT } from "../ai/captionService.js";

function splitLongTextForEdge(text, maxChars = 1100) {
	const raw = String(text || "").trim();
	if (raw.length <= maxChars) return [raw];
	const sentences = raw.match(/[^।.!?\n]+[।.!?\n]*/g) || [raw];
	const chunks = [];
	let current = "";
	for (const sent of sentences) {
		const piece = sent.trim();
		if (!piece) continue;
		if (current && (current.length + 1 + piece.length) > maxChars) {
			chunks.push(current.trim());
			current = piece;
		} else {
			current = current ? `${current} ${piece}` : piece;
		}
	}
	if (current.trim()) chunks.push(current.trim());
	// Hard-split any single oversized sentence without punctuation
	const finalChunks = [];
	for (const ch of chunks) {
		if (ch.length <= maxChars) {
			finalChunks.push(ch);
		} else {
			const words = ch.split(/\s+/);
			let buf = "";
			for (const w of words) {
				if (buf && (buf.length + 1 + w.length) > maxChars) {
					finalChunks.push(buf);
					buf = w;
				} else {
					buf = buf ? `${buf} ${w}` : w;
				}
			}
			if (buf) finalChunks.push(buf);
		}
	}
	return finalChunks.length > 0 ? finalChunks : [raw];
}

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

function sanitizeTextForEdgeTTS(text, voice = "") {
	let s = String(text || "").normalize("NFC");
	// Strip markdown symbols, quotes, brackets and zero-width chars that upset SSML
	s = s
		.replace(/[\u200B-\u200D\uFEFF]/g, "")
		.replace(/[—–]/g, ", ")
		.replace(/[\*\_\#\`\"\'\[\]\(\)\{\}]/g, "")
		.replace(/[?!]{2,}/g, "?")
		.replace(/\.\.{2,}/g, "। ");
	if (String(voice).startsWith("bn-")) {
		// Bangla Edge-TTS neural voices (especially Nabanita) reject '!' in SSML
		s = s.replace(/!/g, "।").replace(/\.+/g, "।");
	}
	return s.replace(/\s+/g, " ").trim();
}

function getSiblingVoice(voice) {
	switch (voice) {
		case "bn-BD-NabanitaNeural": return "bn-IN-TanishaaNeural";
		case "bn-IN-TanishaaNeural": return "bn-BD-NabanitaNeural";
		case "bn-BD-PradeepNeural": return "bn-IN-BashkarNeural";
		case "bn-IN-BashkarNeural": return "bn-BD-PradeepNeural";
		case "en-US-JennyNeural": return "en-US-AriaNeural";
		case "en-US-AriaNeural": return "en-US-JennyNeural";
		case "en-US-ChristopherNeural": return "en-US-BrianNeural";
		case "en-US-BrianNeural": return "en-US-ChristopherNeural";
		default: return voice;
	}
}

	// 2. Default to Free Edge-TTS (high-quality Microsoft neural voice, zero cost) with chunking & retry
	const rawVoice = String(voice || "");
	const effectiveVoice = rawVoice.includes("Neural") ? rawVoice : "en-US-ChristopherNeural";
	const normalizedText = sanitizeTextForEdgeTTS(text, effectiveVoice);
	const isBanglaVoice = effectiveVoice.startsWith("bn-");
	const safeEdgeRate = isBanglaVoice ? 1.0 : rate;
	const textChunks = splitLongTextForEdge(normalizedText || String(text).trim(), 1100);

	const synthesizeEdgeWithRetry = async (chunkText, chunkOutPath) => {
		let lastErr = null;
		const tryVoices = [effectiveVoice, getSiblingVoice(effectiveVoice), effectiveVoice];
		for (let attempt = 0; attempt < 3; attempt++) {
			try {
				if (attempt > 0) {
					await new Promise((r) => setTimeout(r, 800 + attempt * 600));
				}
				const attemptVoice = tryVoices[attempt] || effectiveVoice;
				const cleanChunk = sanitizeTextForEdgeTTS(chunkText, attemptVoice);
				return await synthesizeEdgeTTS({
					text: cleanChunk,
					voice: attemptVoice,
					rate: attemptVoice.startsWith("bn-") ? 1.0 : safeEdgeRate,
					pitch,
					outputPath: chunkOutPath,
				});
			} catch (err) {
				lastErr = err;
				console.warn(`Edge-TTS attempt ${attempt + 1} failed:`, err.message);
			}
		}
		throw lastErr || new Error("Edge-TTS failed");
	};

	try {
		if (textChunks.length === 1) {
			const edgeResult = await synthesizeEdgeWithRetry(textChunks[0], outputPath);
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
		}

		// Long-script mode (>1100 chars): synthesize chunk-by-chunk cleanly and concat with FFmpeg
		const chunkFiles = [];
		const chunkInfos = [];
		try {
			for (let cIdx = 0; cIdx < textChunks.length; cIdx++) {
				if (cIdx > 0) await new Promise((r) => setTimeout(r, 250));
				const cFile = path.join(
					outputDir,
					`part_${Date.now()}_${cIdx}_${Math.random().toString(36).substring(2, 6)}.mp3`
				);
				const cRes = await synthesizeEdgeWithRetry(textChunks[cIdx], cFile);
				chunkFiles.push(cFile, cFile.replace(/\.[^.]+$/, ".vtt"));
				let cDur = Number(cRes.duration) || 0;
				try {
					const probed = await probeVideo(cFile);
					if (probed.duration > 0) cDur = probed.duration;
				} catch {}
				chunkInfos.push({
					filePath: cFile,
					text: textChunks[cIdx],
					duration: cDur || Math.max(1.5, textChunks[cIdx].split(/\s+/).length / 2.3),
					segments: cRes.segments || [],
				});
			}

			const ffArgs = [];
			const filterParts = [];
			const concatLabels = [];
			for (let i = 0; i < chunkInfos.length; i++) {
				ffArgs.push("-i", chunkInfos[i].filePath);
				filterParts.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo,asetpts=PTS-STARTPTS[ca${i}]`);
				concatLabels.push(`[ca${i}]`);
			}
			filterParts.push(`${concatLabels.join("")}concat=n=${concatLabels.length}:v=0:a=1[cout]`);
			ffArgs.push("-filter_complex", filterParts.join(";"), "-map", "[cout]", "-c:a", "libmp3lame", "-b:a", "192k", "-y", outputPath);
			await runFFmpeg(ffArgs);

			let mergedDuration = 0;
			try {
				const finalMeta = await probeVideo(outputPath);
				mergedDuration = finalMeta.duration || 0;
			} catch {}

			const mergedSegments = [];
			let cursor = 0;
			for (const info of chunkInfos) {
				const segs = info.segments.length > 0
					? info.segments
					: generateAutoCaptions({ text: info.text, duration: info.duration, wordsPerSegment: 3 });
				for (const seg of segs) {
					mergedSegments.push({
						...seg,
						start: Number((cursor + (Number(seg.start) || 0)).toFixed(2)),
						end: Number((cursor + (Number(seg.end) || 0.4)).toFixed(2)),
					});
				}
				cursor += info.duration;
			}
			if (mergedDuration <= 0) mergedDuration = cursor;

			return {
				success: true,
				fileName,
				url: `/temp/${fileName}`,
				provider: "edge-tts",
				voice: effectiveVoice,
				segments: mergedSegments,
				srt: convertSegmentsToSRT(mergedSegments),
				duration: mergedDuration,
			};
		} finally {
			for (const tmp of chunkFiles) {
				await fs.promises.unlink(tmp).catch(() => {});
			}
		}
	} catch (edgeErr) {
		console.warn("Edge-TTS failed after retries, trying System TTS fallback:", edgeErr?.message);
	}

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
