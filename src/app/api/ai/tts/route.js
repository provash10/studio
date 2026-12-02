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
			scenes,
			videoSpeed = 1.06,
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

		const parsePitchFactor = (pitchStr) => {
			const m = String(pitchStr || "+0Hz").match(/^([+-]?\d+)/);
			const hz = m ? Number.parseInt(m[1], 10) : 0;
			if (!hz || Math.abs(hz) < 3) return 1.0;
			return Math.max(0.86, Math.min(1.18, 1 + hz / 150));
		};

		// 2S. Scene-by-Scene Synced Dialogue Synthesis
		// Places dialogue strictly inside scenes with speech, leaves silent scenes voiceless,
		// and locks voice tempo to videoSpeed (> 1.0x) without rushing across scene boundaries.
		if (Array.isArray(scenes) && scenes.length > 0) {
			const effVideoSpeed = Math.max(1.02, Math.min(2.0, Number(videoSpeed) || 1.06));
			const allSceneLines = scenes.flatMap((sc) =>
				sc?.hasVoice !== false && Array.isArray(sc?.lines) ? sc.lines : []
			);

			if (allSceneLines.length === 0) {
				const totalSilenceDur = scenes.reduce(
					(acc, sc) => acc + Math.max(0.5, Number(sc.playDuration) || ((Number(sc.end) - Number(sc.start)) / effVideoSpeed)),
					0
				);
				return NextResponse.json({
					success: true,
					fileName: null,
					noVoiceNeeded: true,
					duration: Number(totalSilenceDur.toFixed(2)),
					speakerCount: 0,
					segments: [],
					srt: "",
					text: "",
					source: "Scene Analyzer (No voice needed on silent scenes)",
				});
			}

			const voiceMap = buildCharacterVoiceMap({
				characters: allSceneLines.map((l) => ({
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

			const tempFiles = [];
			const sceneAudios = [];
			try {
				for (let sIdx = 0; sIdx < scenes.length; sIdx++) {
					const sc = scenes[sIdx];
					const scPlayDur = Math.max(
						0.5,
						Number(sc.playDuration) || ((Number(sc.end) - Number(sc.start)) / effVideoSpeed)
					);
					const cleanScLines =
						sc?.hasVoice !== false && Array.isArray(sc?.lines)
							? sc.lines
								.map((l) => ({ ...l, text: String(l?.text || "").trim() }))
								.filter((l) => l.text.length > 0)
							: [];

					if (cleanScLines.length === 0) {
						sceneAudios.push({ playDuration: scPlayDur, hasVoice: false, parts: [] });
						continue;
					}

					const parts = [];
					for (const line of cleanScLines) {
						const resolved = resolveVoiceForSpeaker(voiceMap, line, language, chosenVoice);
						const lineVoice = line.voice || resolved.voice;
						const linePitch = line.pitch || resolved.pitch || "+0Hz";
						const isLineBangla = String(lineVoice).startsWith("bn-");

						const res = await generateSpeech({
							text: line.text,
							provider: effectiveProvider,
							voice: lineVoice,
							apiKey,
							rate: isLineBangla ? 1.0 : 1.0,
							pitch: "+0Hz",
							outputDir: voiceDir,
						});

						const partPath = path.join(voiceDir, res.fileName);
						tempFiles.push(partPath, partPath.replace(/\.[^.]+$/, ".vtt"));

						let partDur = Number(res.duration) || 0;
						try {
							const probed = await probeVideo(partPath);
							if (probed.duration > 0) partDur = probed.duration;
						} catch {}
						if (partDur <= 0) {
							partDur = Math.max(0.8, line.text.split(/\s+/).filter(Boolean).length / 2.2);
						}

						parts.push({
							line,
							pitch: linePitch,
							rateOffset: Number(line.rateOffset ?? resolved.rateOffset) || 0,
							speakerId: resolved.speakerId,
							speakerName: line.speakerName || resolved.speakerName,
							filePath: partPath,
							rawDuration: partDur,
							segments: res.segments || [],
						});
					}

					const gapDur = 0.14;
					const gapsTotal = Math.max(0, parts.length - 1) * gapDur;
					const sumRaw = parts.reduce((s, p) => s + p.rawDuration, 0);
					const atTargetSpeedDur = sumRaw / effVideoSpeed + gapsTotal;
					let sceneTempo = effVideoSpeed;
					if (atTargetSpeedDur > scPlayDur * 0.97) {
						const fitRatio = sumRaw / Math.max(0.4, scPlayDur * 0.97 - gapsTotal);
						sceneTempo = Math.max(effVideoSpeed, Math.min(1.52, fitRatio));
					}

					sceneAudios.push({
						playDuration: scPlayDur,
						hasVoice: true,
						sceneTempo,
						gapDur,
						parts,
					});
				}

				const mergedFileName = `voice_dialogue_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.mp3`;
				const mergedPath = path.join(voiceDir, mergedFileName);

				const ffArgs = [];
				const filterParts = [];
				const sceneLabels = [];
				let inputIdx = 0;

				for (let sIdx = 0; sIdx < sceneAudios.length; sIdx++) {
					const sa = sceneAudios[sIdx];
					if (!sa.hasVoice || sa.parts.length === 0) {
						filterParts.push(
							`aevalsrc=0:d=${sa.playDuration.toFixed(3)}:s=44100:c=stereo,asetpts=PTS-STARTPTS[sc${sIdx}]`
						);
						sceneLabels.push(`[sc${sIdx}]`);
						continue;
					}

					const turnLabels = [];
					for (let tIdx = 0; tIdx < sa.parts.length; tIdx++) {
						const p = sa.parts[tIdx];
						ffArgs.push("-i", p.filePath);
						const pf = parsePitchFactor(p.pitch);
						const turnTempo = Math.max(1.02, Math.min(1.60, sa.sceneTempo + p.rateOffset));
						const chain = ["aformat=sample_rates=44100:channel_layouts=stereo"];
						if (Math.abs(pf - 1.0) >= 0.005) {
							chain.push(`asetrate=${Math.round(44100 * pf)}`, "aresample=44100");
							chain.push(`atempo=${Math.max(0.6, Math.min(1.85, turnTempo / pf)).toFixed(4)}`);
						} else {
							chain.push(`atempo=${turnTempo.toFixed(4)}`);
						}
						chain.push("asetpts=PTS-STARTPTS");
						filterParts.push(`[${inputIdx}:a]${chain.join(",")}[s${sIdx}_t${tIdx}]`);
						turnLabels.push(`[s${sIdx}_t${tIdx}]`);
						if (tIdx < sa.parts.length - 1) {
							filterParts.push(
								`aevalsrc=0:d=${sa.gapDur}:s=44100:c=stereo,asetpts=PTS-STARTPTS[s${sIdx}_g${tIdx}]`
							);
							turnLabels.push(`[s${sIdx}_g${tIdx}]`);
						}
						inputIdx++;
					}

					if (turnLabels.length > 1) {
						filterParts.push(`${turnLabels.join("")}concat=n=${turnLabels.length}:v=0:a=1[scraw${sIdx}]`);
					} else {
						filterParts.push(`${turnLabels[0]}acopy[scraw${sIdx}]`);
					}
					filterParts.push(
						`[scraw${sIdx}]apad=whole_dur=${sa.playDuration.toFixed(3)},atrim=0:${sa.playDuration.toFixed(3)},asetpts=PTS-STARTPTS[sc${sIdx}]`
					);
					sceneLabels.push(`[sc${sIdx}]`);
				}

				if (sceneLabels.length > 1) {
					filterParts.push(`${sceneLabels.join("")}concat=n=${sceneLabels.length}:v=0:a=1[aout]`);
				} else {
					filterParts.push(`${sceneLabels[0]}acopy[aout]`);
				}

				ffArgs.push(
					"-filter_complex", filterParts.join(";"),
					"-map", "[aout]",
					"-c:a", "libmp3lame",
					"-b:a", "192k",
					"-y",
					mergedPath
				);
				await runFFmpeg(ffArgs);

				let totalDur = 0;
				try {
					const finalMeta = await probeVideo(mergedPath);
					totalDur = finalMeta.duration || 0;
				} catch {}

				// Build scene-exact caption segments (only for scenes that actually have voice!)
				const mergedSegments = [];
				let sceneCursor = 0;
				const spokenSpeakerIds = new Set();
				for (const sa of sceneAudios) {
					if (sa.hasVoice && sa.parts.length > 0) {
						let lineCursor = sceneCursor;
						for (let tIdx = 0; tIdx < sa.parts.length; tIdx++) {
							const p = sa.parts[tIdx];
							spokenSpeakerIds.add(p.speakerId);
							const turnTempo = Math.max(1.02, Math.min(1.60, sa.sceneTempo + p.rateOffset));
							const scaledTurnDur = p.rawDuration / turnTempo;
							let segs = p.segments;
							if (!Array.isArray(segs) || segs.length === 0) {
								segs = generateAutoCaptions({
									text: p.line.text,
									duration: p.rawDuration,
									wordsPerSegment: 3,
								});
							}
							const maxEnd = sceneCursor + sa.playDuration;
							for (const seg of segs) {
								const sTime = Math.min(maxEnd - 0.15, lineCursor + (Number(seg.start) || 0) / turnTempo);
								const eTime = Math.min(maxEnd, Math.max(sTime + 0.15, lineCursor + (Number(seg.end) || 0.4) / turnTempo));
								mergedSegments.push({
									...seg,
									speakerId: p.speakerId,
									speakerName: p.speakerName,
									start: Number(sTime.toFixed(2)),
									end: Number(eTime.toFixed(2)),
								});
							}
							lineCursor += scaledTurnDur + (tIdx < sa.parts.length - 1 ? sa.gapDur : 0);
						}
					}
					sceneCursor += sa.playDuration;
				}

				if (totalDur <= 0) totalDur = sceneCursor;
				const srt = convertSegmentsToSRT(mergedSegments);

				return NextResponse.json({
					success: true,
					fileName: mergedFileName,
					url: `/voiceovers/${mergedFileName}`,
					filePath: mergedPath,
					sceneSynced: true,
					source: `Scene-Synced Character Voice (${spokenSpeakerIds.size} voices at ${effVideoSpeed.toFixed(2)}x)`,
					speakerCount: spokenSpeakerIds.size,
					segments: mergedSegments,
					srt,
					duration: totalDur,
					text: allSceneLines.map((l) => `${l.speakerName || l.speakerId}: ${l.text}`).join("\n"),
				});
			} finally {
				for (const tmp of tempFiles) {
					await fs.unlink(tmp).catch(() => {});
				}
			}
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
