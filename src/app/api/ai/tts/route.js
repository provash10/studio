import { NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs/promises";
import { generateSpeech, getVoiceCatalog } from "@/services/voice";
import { buildCharacterVoiceMap, resolveVoiceForSpeaker } from "@/services/voice/characterVoices";
import { generateAutoCaptions, convertSegmentsToSRT } from "@/services/ai/captionService";
import { probeVideo, runFFmpeg } from "@/lib/ffmpeg";

export async function GET() {
	return NextResponse.json({
		success: true,
		catalog: getVoiceCatalog(),
	});
}

export async function POST(request) {
	try {
		const contentType = request.headers.get("content-type") || "";
		const voiceDir = path.join(process.cwd(), "public", "voiceovers");
		await fs.mkdir(voiceDir, { recursive: true });

		// 1. Microphone recording / audio file upload
		if (contentType.includes("multipart/form-data")) {
			const formData = await request.formData();
			const audioFile = formData.get("audio");
			if (!audioFile) {
				return NextResponse.json(
					{ error: "No audio file provided" },
					{ status: 400 },
				);
			}

			const bytes = await audioFile.arrayBuffer();
			const buffer = Buffer.from(bytes);
			const fileName = `manual_voice_${Date.now()}.mp3`;
			const filePath = path.join(voiceDir, fileName);
			await fs.writeFile(filePath, buffer);

			return NextResponse.json({
				success: true,
				fileName,
				url: `/voiceovers/${fileName}`,
				filePath,
				source: "Manual Microphone Recording",
			});
		}

		// 2. Text-to-Speech using Modular Voice Service (Edge-TTS / ElevenLabs / System)
		const {
			text,
			lines,
			language = "en",
			provider = "auto", // 'auto', 'edge', 'elevenlabs', 'system'
			voice = "en-US-ChristopherNeural",
			voiceId,
			apiKey,
			rate = 1.0,
			pitch = "+0Hz",
		} = await request.json();

		const chosenVoice = voiceId || voice;
		let effectiveProvider = provider;
		if (provider === "auto") {
			effectiveProvider = apiKey && apiKey.trim().length > 5 ? "elevenlabs" : "edge";
		}

		// 2A. Multi-Character Dialogue Synthesis (Stitches distinct character voices in sequence)
		if (Array.isArray(lines) && lines.length > 0) {
			const cleanLines = lines
				.map((l) => ({
					...l,
					text: String(l?.text || "").trim(),
				}))
				.filter((l) => l.text.length > 0);

			if (cleanLines.length === 0) {
				return NextResponse.json({ error: "Dialogue lines are empty" }, { status: 400 });
			}

			const voiceMap = buildCharacterVoiceMap({
				characters: cleanLines.map((l) => ({
					id: l.speakerId || "char_1",
					name: l.speakerName || l.speakerId || "Speaker",
					gender: l.gender || "male",
					ageTone: l.ageTone || "adult",
					voice: l.voice,
					pitch: l.pitch,
				})),
				language: language || (String(chosenVoice).startsWith("bn-") ? "bn" : "en"),
				narratorVoice: chosenVoice,
			});

			const partResults = [];
			const tempFiles = [];
			try {
				for (let i = 0; i < cleanLines.length; i++) {
					const line = cleanLines[i];
					const resolved = resolveVoiceForSpeaker(voiceMap, line, language, chosenVoice);
					const lineVoice = line.voice || resolved.voice;
					const linePitch = line.pitch || resolved.pitch || "+0Hz";
					const lineRate = Math.max(0.7, Math.min(1.6, (Number(rate) || 1.0) + (Number(line.rateOffset ?? resolved.rateOffset) || 0)));
					const isLineBangla = String(lineVoice).startsWith("bn-");

					const res = await generateSpeech({
						text: line.text,
						provider: effectiveProvider,
						voice: lineVoice,
						apiKey,
						rate: isLineBangla ? 1.0 : lineRate,
						pitch: "+0Hz",
						outputDir: voiceDir,
					});

					const partPath = path.join(voiceDir, res.fileName);
					tempFiles.push(partPath);
					const vttPath = partPath.replace(/\.[^.]+$/, ".vtt");
					tempFiles.push(vttPath);

					let partDur = Number(res.duration) || 0;
					try {
						const probed = await probeVideo(partPath);
						if (probed.duration > 0) partDur = probed.duration;
					} catch {}
					if (partDur <= 0) {
						const wCount = line.text.split(/\s+/).filter(Boolean).length;
						partDur = Math.max(0.8, wCount / (2.3 * lineRate));
					}

					partResults.push({
						line,
						pitch: linePitch,
						tempoAdjust: isLineBangla ? lineRate : 1.0,
						speakerId: resolved.speakerId,
						speakerName: line.speakerName || resolved.speakerName,
						filePath: partPath,
						duration: partDur,
						segments: res.segments || [],
					});
				}

				const parsePitchFactor = (pitchStr) => {
					const m = String(pitchStr || "+0Hz").match(/^([+-]?\d+)/);
					const hz = m ? Number.parseInt(m[1], 10) : 0;
					if (!hz || Math.abs(hz) < 3) return 1.0;
					return Math.max(0.86, Math.min(1.18, 1 + hz / 150));
				};

				const mergedFileName = `voice_dialogue_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.mp3`;
				const mergedPath = path.join(voiceDir, mergedFileName);

				if (partResults.length === 1 && Math.abs(parsePitchFactor(partResults[0].pitch) - 1.0) < 0.005) {
					await fs.copyFile(partResults[0].filePath, mergedPath);
				} else {
					const ffArgs = [];
					const filterParts = [];
					const concatInputs = [];
					const gapDur = 0.12;

					for (let i = 0; i < partResults.length; i++) {
						ffArgs.push("-i", partResults[i].filePath);
						const pf = parsePitchFactor(partResults[i].pitch);
						const tf = Number(partResults[i].tempoAdjust) || 1.0;
						const chain = ["aformat=sample_rates=44100:channel_layouts=stereo"];
						if (Math.abs(pf - 1.0) >= 0.005) {
							const pitchedRate = Math.round(44100 * pf);
							chain.push(`asetrate=${pitchedRate}`, "aresample=44100");
							const netTempo = Math.max(0.6, Math.min(1.8, tf / pf));
							chain.push(`atempo=${netTempo.toFixed(4)}`);
						} else if (Math.abs(tf - 1.0) >= 0.01) {
							chain.push(`atempo=${Math.max(0.6, Math.min(1.8, tf)).toFixed(4)}`);
						}
						chain.push("asetpts=PTS-STARTPTS");
						filterParts.push(`[${i}:a]${chain.join(",")}[p${i}]`);
						concatInputs.push(`[p${i}]`);
						if (i < partResults.length - 1) {
							filterParts.push(
								`aevalsrc=0:d=${gapDur}:s=44100:c=stereo,asetpts=PTS-STARTPTS[g${i}]`
							);
							concatInputs.push(`[g${i}]`);
						}
					}

					filterParts.push(`${concatInputs.join("")}concat=n=${concatInputs.length}:v=0:a=1[aout]`);
					ffArgs.push(
						"-filter_complex", filterParts.join(";"),
						"-map", "[aout]",
						"-c:a", "libmp3lame",
						"-b:a", "192k",
						"-y",
						mergedPath
					);
					await runFFmpeg(ffArgs);
				}

				let totalDur = 0;
				try {
					const finalMeta = await probeVideo(mergedPath);
					totalDur = finalMeta.duration || 0;
				} catch {}

				// Build cumulative synced caption segments across all character turns
				const mergedSegments = [];
				let cursor = 0;
				for (let i = 0; i < partResults.length; i++) {
					const pr = partResults[i];
					let segs = pr.segments;
					if (!Array.isArray(segs) || segs.length === 0) {
						segs = generateAutoCaptions({
							text: pr.line.text,
							duration: pr.duration,
							wordsPerSegment: 3,
						});
					}
					for (const seg of segs) {
						mergedSegments.push({
							...seg,
							speakerId: pr.speakerId,
							speakerName: pr.speakerName,
							start: Number((cursor + (Number(seg.start) || 0)).toFixed(2)),
							end: Number((cursor + (Number(seg.end) || 0.4)).toFixed(2)),
						});
					}
					cursor += pr.duration + (i < partResults.length - 1 ? 0.12 : 0);
				}

				if (totalDur <= 0) totalDur = cursor;
				const srt = convertSegmentsToSRT(mergedSegments);
				const uniqueSpeakers = new Set(partResults.map((p) => p.speakerId)).size;

				return NextResponse.json({
					success: true,
					fileName: mergedFileName,
					url: `/voiceovers/${mergedFileName}`,
					filePath: mergedPath,
					source: `Multi-Character AI Voice (${uniqueSpeakers} voices, Edge-TTS)`,
					speakerCount: uniqueSpeakers,
					segments: mergedSegments,
					srt,
					duration: totalDur,
					text: cleanLines.map((l) => `${l.speakerName || l.speakerId}: ${l.text}`).join("\n"),
				});
			} finally {
				for (const tmp of tempFiles) {
					await fs.unlink(tmp).catch(() => {});
				}
			}
		}

		if (!text) {
			return NextResponse.json({ error: "Text is required" }, { status: 400 });
		}

		const result = await generateSpeech({
			text,
			provider: effectiveProvider,
			voice: chosenVoice,
			apiKey,
			rate,
			pitch,
			outputDir: voiceDir,
		});

		// Build or use exact synchronized caption segments matching the speech duration
		let segments = result.segments || [];
		let srt = result.srt || "";
		let speechDuration = result.duration || 0;

		if (!segments.length) {
			const wordCount = String(text).trim().split(/\s+/).length;
			speechDuration = Math.max(1.5, Number((wordCount / (2.4 * (Number(rate) || 1.0))).toFixed(2)));
			segments = generateAutoCaptions({
				text,
				duration: speechDuration,
				wordsPerSegment: 3,
			});
			srt = convertSegmentsToSRT(segments);
		}

		return NextResponse.json({
			success: true,
			fileName: result.fileName,
			url: `/voiceovers/${result.fileName}`,
			filePath: path.join(voiceDir, result.fileName),
			source: result.provider === "edge-tts"
				? "Free AI Voice (Edge-TTS)"
				: result.provider === "elevenlabs"
					? "ElevenLabs AI Voice"
					: "System Audio (Offline)",
			voice: result.voice,
			segments,
			srt,
			duration: speechDuration,
		});
	} catch (error) {
		console.error("TTS generation error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}
