import { NextResponse } from "next/server";
import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import { runFFmpeg, probeVideo } from "@/lib/ffmpeg";
import { convertSegmentsToSRT, convertSegmentsToTypewriterSRT, getASSForceStyle } from "@/services/ai/captionService";

export async function POST(request) {
	const tempFilesToClean = [];
	try {
		const data = await request.json();
		const {
			filename,
			aspectRatio = "16:9", // '16:9' (Long) or '9:16' (Shorts)
			resolution = "1080p", // '1080p' or '4K' or '720p'
			trim = { enabled: false, start: 0, end: 0 },
			cliffhangerHook = { enabled: false, start: 40.5, end: 43.0, text: "WAIT FOR IT... 🔥" },
			highlightClips = [],
			canvasComposeMode = "sequence",
			timelineClips = [],
			// Anti-copyright visual techniques
			mirror = true,
			blackBgLayer = true, // The Arman Raj red-mark technique: solid black layer underneath + centered overlay
			videoScale = 100,
			videoPosition = { x: 0, y: 0 },
			applyZoom = true, // 2% safe zoom with headroom protection enabled by default
			applyWavyMotion = false, // 3% soft motion
			seamlessCut25s = true, // Cut every 2.50s with imperceptible micro-dissolve transition
			colorFilter = "cinematic",
			brightness = 0.03,
			contrast = 1.05,
			saturation = 1.08,
			speedShift = true, // 1% speed shift to break audio-visual hash
			videoSpeed = 1.10, // Default 1.10x speed boost for video and audio sync
			// Audio & Voiceover
			muteOriginalAudio = true, // Default to true: 100% mute original audio for zero copyright match!
			originalAudioVolume = 1.0,
			applyAudioEqualizer = true,
			stereoDelay = 20,
			channelSwap = false,
			bgmEnabled = true,
			bgmTrackName = "bg3.mp4",
			bgmVolume = 0.25,
			voiceoverEnabled = false,
			voiceoverFileName = null,
			voiceoverVolume = 1.2,
			// Text Overlay Props
			textOverlay = "",
			showTextOverlay = false,
			textPosition = { x: 50, y: 12 },
			textScale = 1.0,
			// Sticker Overlay Props
			stickerOverlay = "",
			showStickerOverlay = false,
			stickerPosition = { x: 85, y: 85 },
			stickerScale = 1.0,
			// Auto Captions (Subtitles)
			fps = 30, // 30fps or 60fps
			autoCaption = { enabled: false, style: "viral_yellow", segments: [], position: "bottom", scale: 1.0 },
			// Magic Outro & Engagement CTA
			magicOutro = { enabled: false, clipFilename: "default_magic_outro.mp4" },
			ctaOverlays = { enabled: false, showSubscribe: true, showLike: true, showShare: true, startBeforeEnd: 7 },
			outputSubfolder = "",
			customTitle = "",
			bottomMedia = { enabled: false, filename: null, type: "image", mute: true },
		} = data;

		if (!filename) {
			return NextResponse.json(
				{ error: "No video filename specified" },
				{ status: 400 },
			);
		}

		const safeSubfolder = String(outputSubfolder || "").replace(/[^a-zA-Z0-9_-]/g, "");
		const uploadDir = path.join(process.cwd(), "public", "uploads");
		const processedDir = safeSubfolder
			? path.join(process.cwd(), "public", "processed", safeSubfolder)
			: path.join(process.cwd(), "public", "processed");
		const bgmDir = path.join(process.cwd(), "public", "bgm");
		const voiceDir = path.join(process.cwd(), "public", "voiceovers");
		await fs.mkdir(processedDir, { recursive: true });

		const inputVideoPath = path.join(uploadDir, filename);

		// Verify input exists
		try {
			await fs.access(inputVideoPath);
		} catch {
			return NextResponse.json(
				{ error: "Input video not found" },
				{ status: 404 },
			);
		}

		const metadata = await probeVideo(inputVideoPath);

		// Resolve user's Documents/Studio (or subfolder e.g. Documents/Studio/Sports) directory
		const studioDocsDir = safeSubfolder
			? path.join(os.homedir(), "Documents", "Studio", safeSubfolder)
			: path.join(os.homedir(), "Documents", "Studio");
		await fs.mkdir(studioDocsDir, { recursive: true });

		// Calculate next sequential number: 1., 2., 3., etc.
		const existingFiles = await fs.readdir(studioDocsDir).catch(() => []);
		let nextNumber = 1;
		for (const f of existingFiles) {
			const match = f.match(/^(\d+)\./);
			if (match) {
				const num = Number.parseInt(match[1], 10);
				if (num >= nextNumber) nextNumber = num + 1;
			}
		}

		const titleBase = customTitle && String(customTitle).trim() ? String(customTitle) : filename;
		const rawTitle = titleBase.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, " ");
		const cleanTitle = rawTitle.trim() || "Studio_Video";
		const outFileName = `${nextNumber}. ${cleanTitle}.mp4`;
		const outputVideoPath = path.join(processedDir, outFileName);
		const localDocPath = path.join(studioDocsDir, outFileName);

		// Determine target resolution
		let tW = 1920;
		let tH = 1080;
		if (resolution === "4K") {
			tW = 3840;
			tH = 2160;
		} else if (resolution === "720p") {
			tW = 1280;
			tH = 720;
		}

		// Aspect ratio canvas calculations: 9:16 (Shorts), 16:9 (Long), 1:1 (Square), 4:3, 3:4, 21:9
		if (aspectRatio === "9:16") {
			tW = 1080;
			tH = 1920;
		} else if (aspectRatio === "1:1") {
			tW = 1080;
			tH = 1080;
		} else if (aspectRatio === "4:3") {
			tW = 1440;
			tH = 1080;
		} else if (aspectRatio === "3:4") {
			tW = 1080;
			tH = 1440;
		} else if (aspectRatio === "21:9") {
			tW = 2560;
			tH = 1080;
		}
		// For 16:9 (Long Video), keep tW/tH from resolution (default 1920x1080, or 1280x720 / 3840x2160)

		const validHighlights = Array.isArray(highlightClips)
			? highlightClips
					.map((c) => {
						const s = Math.max(0, Number(c.start) || 0);
						const maxDur = metadata.duration > 0 ? metadata.duration : 99999;
						const e = Math.min(maxDur, Number(c.end) || 0);
						return {
							start: s,
							end: e,
							voiceoverFileName: c.voiceoverFileName || null,
						};
					})
					.filter((c) => c.end > c.start + 0.5)
			: [];

		// Avoid pointless multi-hundred-megapixel upscaling on >3min 720p/SD long videos
		const estRawSpan = validHighlights.length > 0
			? validHighlights.reduce((sum, c) => sum + (c.end - c.start), 0)
			: (trim.enabled && trim.end > trim.start)
				? (trim.end - trim.start)
				: (metadata.duration || 36);
		if (
			aspectRatio === "16:9" &&
			resolution !== "4K" &&
			estRawSpan > 180 &&
			metadata.width <= 1280 &&
			metadata.height <= 720
		) {
			tW = 1280;
			tH = 720;
		}

		// Pre-resolve Bottom 20% Media Slot & Multi-Clip Sequence (Videos + Images)
		const outFps = Number(fps) === 60 ? 60 : 30;
		let botResolvedPath = null;
		let botResolvedIsVideo = false;
		let bottomHasAudio = false;
		if (bottomMedia && bottomMedia.enabled && bottomMedia.filename) {
			const botName = path.basename(bottomMedia.filename);
			const botCand = path.join(uploadDir, botName);
			if (fsSync.existsSync(botCand)) {
				botResolvedPath = botCand;
				botResolvedIsVideo = bottomMedia.type === "video" || /\.(mp4|mov|webm|mkv|avi)$/i.test(botName);
				if (botResolvedIsVideo) {
					const botMeta = await probeVideo(botCand);
					bottomHasAudio = Boolean(botMeta?.hasAudio && bottomMedia.mute === false);
				}
			}
		}
		const stageH = botResolvedPath ? 2 * Math.round((tH * 0.80) / 2) : tH;
		const bottomSlotH = tH - stageH;

		const isLayerCanvasMode =
			canvasComposeMode === "layers" &&
			validHighlights.length === 0 &&
			Array.isArray(timelineClips) &&
			timelineClips.length > 0;
		const resolvedTimelineEntries = [];
		if (validHighlights.length === 0 && Array.isArray(timelineClips) && timelineClips.length > 0) {
			for (const tc of timelineClips) {
				if (!tc?.filename) continue;
				const tcPath = path.join(uploadDir, path.basename(tc.filename));
				if (!fsSync.existsSync(tcPath)) continue;
				const isImg = tc.type === "image" || /\.(png|jpe?g|webp|gif|bmp)$/i.test(tcPath);
				const baseProps = {
					x: tc.x ?? 50,
					y: tc.y ?? 50,
					scale: tc.scale ?? 100,
					heightPct: tc.heightPct ?? null,
					fit: tc.fit || "contain",
					opacity: tc.opacity ?? 100,
					mute: tc.mute === true,
				};
				if (isImg) {
					const dur = Math.max(0.5, Math.min(60, Number(tc.duration) || 4.0));
					resolvedTimelineEntries.push({ path: tcPath, type: "image", duration: dur, hasAudio: false, ...baseProps });
				} else {
					const m = await probeVideo(tcPath);
					const dur = Math.max(0.2, Number(m?.duration) || Number(tc.duration) || 5.0);
					resolvedTimelineEntries.push({ path: tcPath, type: "video", duration: dur, hasAudio: Boolean(m?.hasAudio), ...baseProps });
				}
			}
		}
		const layerRawDuration = isLayerCanvasMode && resolvedTimelineEntries.length > 0
			? (() => {
					const vids = resolvedTimelineEntries.filter((e) => e.type === "video");
					const pool = vids.length > 0 ? vids : resolvedTimelineEntries;
					return Math.max(1, pool.reduce((mx, e) => Math.max(mx, e.duration || 4), 0));
				})()
			: 0;

		const ffmpegArgs = [];
		let currentInputIndex = 0;
		const isHookActive = Boolean(cliffhangerHook && cliffhangerHook.enabled);
		let hookInputIdx = -1;
		let mainInputIdx = -1;
		let videoInputIdx = 0;
		const highlightInputIndices = [];

		// Input Handling: Multi-Clip Highlight Stitching OR Unified Canvas Layers OR Sequence Timeline OR Hook + Main OR Single Trim
		if (validHighlights.length > 0) {
			if (isHookActive) {
				const hookStart = Math.max(0, Number(cliffhangerHook.start) || 40.5);
				const hookEnd = Math.max(hookStart + 0.5, Number(cliffhangerHook.end) || 43.0);
				ffmpegArgs.push("-ss", hookStart.toFixed(2), "-to", hookEnd.toFixed(2), "-i", inputVideoPath);
				hookInputIdx = currentInputIndex++;
			}
			for (const clip of validHighlights) {
				ffmpegArgs.push("-ss", clip.start.toFixed(2), "-to", clip.end.toFixed(2), "-i", inputVideoPath);
				highlightInputIndices.push(currentInputIndex++);
			}
			videoInputIdx = highlightInputIndices[0];
		} else if (isLayerCanvasMode && resolvedTimelineEntries.length > 0) {
			for (const entry of resolvedTimelineEntries) {
				if (entry.type === "image") {
					ffmpegArgs.push("-loop", "1", "-framerate", String(outFps), "-t", layerRawDuration.toFixed(3), "-i", entry.path);
				} else if (entry.duration < layerRawDuration - 0.1) {
					ffmpegArgs.push("-stream_loop", "-1", "-i", entry.path);
				} else {
					ffmpegArgs.push("-i", entry.path);
				}
				entry.inputIdx = currentInputIndex++;
			}
			videoInputIdx = resolvedTimelineEntries[0].inputIdx;
		} else if (resolvedTimelineEntries.length > 0) {
			for (const entry of resolvedTimelineEntries) {
				if (entry.type === "image") {
					ffmpegArgs.push("-loop", "1", "-framerate", String(outFps), "-t", entry.duration.toFixed(3), "-i", entry.path);
				} else {
					ffmpegArgs.push("-i", entry.path);
				}
				entry.inputIdx = currentInputIndex++;
			}
			videoInputIdx = resolvedTimelineEntries[0].inputIdx;
		} else if (isHookActive) {
			const hookStart = Math.max(0, Number(cliffhangerHook.start) || 40.5);
			const hookEnd = Math.max(hookStart + 0.5, Number(cliffhangerHook.end) || 43.0);
			const mainStart = trim.enabled ? Math.max(0, Number(trim.start) || 0) : 0;
			const mainEnd = (trim.enabled && trim.end > mainStart) ? Number(trim.end) : (metadata.duration || 45.58);

			// Input 0: Teaser Hook clip
			ffmpegArgs.push("-ss", hookStart.toFixed(2), "-to", hookEnd.toFixed(2), "-i", inputVideoPath);
			hookInputIdx = currentInputIndex++;

			// Input 1: Main Action clip
			ffmpegArgs.push("-ss", mainStart.toFixed(2), "-to", mainEnd.toFixed(2), "-i", inputVideoPath);
			mainInputIdx = currentInputIndex++;
			videoInputIdx = mainInputIdx;
		} else {
			if (trim.enabled && trim.start > 0) {
				ffmpegArgs.push("-ss", trim.start.toString());
			}
			if (trim.enabled && trim.end > trim.start) {
				ffmpegArgs.push("-to", trim.end.toString());
			}
			ffmpegArgs.push("-i", inputVideoPath);
			videoInputIdx = currentInputIndex++;
		}
		const anyOrigAudio = resolvedTimelineEntries.length > 0
			? resolvedTimelineEntries.some((e) => e.hasAudio)
			: Boolean(metadata.hasAudio);

		// Input 1 (Optional): BGM Track (looped)
		let bgmInputIdx = -1;
		if (bgmEnabled && bgmTrackName) {
			let bgmPath = path.join(bgmDir, bgmTrackName);
			let foundBgm = false;
			try {
				await fs.access(bgmPath);
				foundBgm = true;
			} catch {
				// Check uploadDir for custom uploaded audio
				const customUploadPath = path.join(uploadDir, bgmTrackName);
				try {
					await fs.access(customUploadPath);
					bgmPath = customUploadPath;
					foundBgm = true;
				} catch {}
			}

			if (foundBgm) {
				ffmpegArgs.push("-stream_loop", "-1", "-i", bgmPath);
				bgmInputIdx = currentInputIndex++;
			} else {
				console.warn("BGM track not found, skipping BGM input:", bgmPath);
			}
		}

		// Input 2 (Optional): Single Global Voiceover OR Per-Clip Connected Voiceovers
		let voiceInputIdx = -1;
		let voiceDuration = 0;
		const perClipVoiceInputs = [];

		async function resolveVoiceFile(vName) {
			if (!vName) return null;
			const cleanName = path.basename(vName);
			const candidatePaths = [
				path.join(voiceDir, cleanName),
				path.join(process.cwd(), "public", "temp", cleanName),
				path.join(process.cwd(), "public", cleanName),
				path.isAbsolute(vName) ? vName : null,
			].filter(Boolean);
			for (const cand of candidatePaths) {
				try {
					await fs.access(cand);
					return cand;
				} catch {}
			}
			return null;
		}

		const hasPerClipVoices = voiceoverEnabled && validHighlights.some((c) => Boolean(c.voiceoverFileName));
		if (hasPerClipVoices) {
			for (let k = 0; k < validHighlights.length; k++) {
				const vPath = await resolveVoiceFile(validHighlights[k].voiceoverFileName);
				if (vPath) {
					try {
						const vMeta = await probeVideo(vPath);
						ffmpegArgs.push("-i", vPath);
						perClipVoiceInputs.push({
							inputIdx: currentInputIndex++,
							voiceDur: vMeta.duration || 0,
						});
					} catch {
						perClipVoiceInputs.push(null);
					}
				} else {
					perClipVoiceInputs.push(null);
				}
			}
		} else if (voiceoverEnabled && voiceoverFileName) {
			const foundVoicePath = await resolveVoiceFile(voiceoverFileName);
			if (foundVoicePath) {
				try {
					const voiceMeta = await probeVideo(foundVoicePath);
					voiceDuration = voiceMeta.duration || 0;
					ffmpegArgs.push("-i", foundVoicePath);
					voiceInputIdx = currentInputIndex++;
					console.log("Attached voiceover track successfully:", foundVoicePath, `duration: ${voiceDuration}s`);
				} catch (e) {
					console.warn("Error probing voiceover track:", foundVoicePath, e.message);
				}
			} else {
				console.warn("Voiceover track not found:", voiceoverFileName);
			}
		}

		// Input (Optional): Bottom 20% Media Slot (80% Main + 20% Video/Image Split)
		let bottomInputIdx = -1;
		if (botResolvedPath) {
			if (botResolvedIsVideo) {
				ffmpegArgs.push("-stream_loop", "-1", "-i", botResolvedPath);
			} else {
				ffmpegArgs.push("-loop", "1", "-framerate", String(outFps), "-i", botResolvedPath);
			}
			bottomInputIdx = currentInputIndex++;
		}

		// Input (Optional): Magic Outro Clip
		let magicInputIdx = -1;
		let magicClipPath = null;
		let magicDuration = 0;
		if (magicOutro && magicOutro.enabled) {
			const mName = path.basename(magicOutro.clipFilename || "default_magic_outro.mp4");
			const magicCandidates = [
				path.join(process.cwd(), "public", "magic", mName),
				path.join(uploadDir, mName),
				path.join(process.cwd(), "public", "magic", "default_magic_outro.mp4"),
			];
			for (const mCand of magicCandidates) {
				if (fsSync.existsSync(mCand)) {
					magicClipPath = mCand;
					break;
				}
			}
			if (magicClipPath) {
				try {
					const mMeta = await probeVideo(magicClipPath);
					magicDuration = mMeta.duration || 4.1;
					ffmpegArgs.push("-i", magicClipPath);
					magicInputIdx = currentInputIndex++;
					console.log("Attached magic outro clip:", magicClipPath, `duration: ${magicDuration}s`);
				} catch (e) {
					console.warn("Error probing magic clip:", e.message);
				}
			}
		}

		// Filter complex chain
		const keepOriginalAudio = !muteOriginalAudio && Number.parseFloat(originalAudioVolume) > 0 && anyOrigAudio;
		const filters = [];
		let baseV = `[${videoInputIdx}:v]`;
		let baseA = `[${videoInputIdx}:a]`;

		// 0. Multi-Clip Highlight Stitching OR Unified CapCut Canvas Layers OR Sequence Concat OR Hook
		if (highlightInputIndices.length > 0) {
			const vLabels = [];
			const aLabels = [];

			if (isHookActive) {
				const hookText = cliffhangerHook.text || "WAIT FOR IT... 🔥";
				const safeHookText = String(hookText)
					.replace(/\\/g, "\\\\")
					.replace(/'/g, "'\\''")
					.replace(/:/g, "\\:")
					.replace(/%/g, "\\%");
				const hookFontSize = Math.max(24, Math.round(tH * 0.048));
				filters.push(`[${hookInputIdx}:v]setpts=PTS-STARTPTS,drawtext=text='${safeHookText}':fontcolor=yellow:fontsize=${hookFontSize}:box=1:boxcolor=black@0.85:boxborderw=12:x='(w-text_w)/2':y='(h-text_h)*0.15'[vhook]`);
				vLabels.push("[vhook]");
				if (keepOriginalAudio) {
					filters.push(`[${hookInputIdx}:a]asetpts=PTS-STARTPTS[ahook]`);
					aLabels.push("[ahook]");
				}
			}

			highlightInputIndices.forEach((inIdx, k) => {
				filters.push(`[${inIdx}:v]setpts=PTS-STARTPTS[hv${k}]`);
				vLabels.push(`[hv${k}]`);
				if (keepOriginalAudio) {
					filters.push(`[${inIdx}:a]asetpts=PTS-STARTPTS[ha${k}]`);
					aLabels.push(`[ha${k}]`);
				}
			});

			if (vLabels.length > 1) {
				filters.push(`${vLabels.join("")}concat=n=${vLabels.length}:v=1:a=0[vhconcat]`);
				baseV = "[vhconcat]";
			} else {
				baseV = vLabels[0];
			}

			if (keepOriginalAudio) {
				if (aLabels.length > 1) {
					filters.push(`${aLabels.join("")}concat=n=${aLabels.length}:v=0:a=1[ahconcat]`);
					baseA = "[ahconcat]";
				} else {
					baseA = aLabels[0];
				}
			}
		} else if (isLayerCanvasMode && resolvedTimelineEntries.length > 0) {
			// Composite all equal canvas layers onto tW x stageH black canvas in exact stack order (0 = bottom -> n-1 = top)
			filters.push(
				`color=c=black:s=${tW}x${stageH}:r=${outFps}:d=${layerRawDuration.toFixed(3)},setsar=1,format=yuv420p[vcanvas_base]`,
			);
			baseV = "[vcanvas_base]";
			resolvedTimelineEntries.forEach((layer, lIdx) => {
				const scalePct = Math.max(10, Math.min(150, Number(layer.scale) || 100));
				const ovW = 2 * Math.max(16, Math.round((tW * scalePct) / 200));
				const hPct = layer.heightPct ? Math.max(10, Math.min(100, Number(layer.heightPct))) : null;
				const ovH = hPct ? 2 * Math.max(16, Math.round((stageH * hPct) / 200)) : null;
				const opacity = Math.max(0.1, Math.min(1.0, Number(layer.opacity ?? 100) / 100));
				const pxX = Math.max(0, Math.min(100, Number(layer.x ?? 50))) / 100;
				const pxY = Math.max(0, Math.min(100, Number(layer.y ?? 50))) / 100;
				const scaleFilter = ovH && layer.fit === "cover"
					? `scale=${ovW}:${ovH}:force_original_aspect_ratio=increase,crop=${ovW}:${ovH}`
					: ovH
						? `scale=${ovW}:${ovH}:force_original_aspect_ratio=decrease`
						: `scale=${ovW}:-2`;
				let prep = `[${layer.inputIdx}:v]${scaleFilter},fps=${outFps},setsar=1,trim=0:${layerRawDuration.toFixed(3)},setpts=PTS-STARTPTS`;
				if (opacity < 0.99) {
					prep += `,format=yuva420p,colorchannelmixer=aa=${opacity.toFixed(2)}`;
				} else {
					prep += `,format=yuv420p`;
				}
				const srcLabel = `[vlc_src_${lIdx}]`;
				const outLabel = `[vlc_out_${lIdx}]`;
				filters.push(`${prep}${srcLabel}`);
				filters.push(
					`${baseV}${srcLabel}overlay=x='(W*${pxX.toFixed(3)})-(w/2)':y='(H*${pxY.toFixed(3)})-(h/2)':eof_action=pass,format=yuv420p${outLabel}`,
				);
				baseV = outLabel;
			});
		} else if (resolvedTimelineEntries.length > 0) {
			const tlVLabels = [];
			const tlALabels = [];
			resolvedTimelineEntries.forEach((entry, k) => {
				filters.push(
					`[${entry.inputIdx}:v]scale=${tW}:${stageH}:force_original_aspect_ratio=decrease,pad=${tW}:${stageH}:(ow-iw)/2:(oh-ih)/2:color=black,fps=${outFps},setsar=1,format=yuv420p,setpts=PTS-STARTPTS[tlv${k}]`,
				);
				tlVLabels.push(`[tlv${k}]`);
				if (keepOriginalAudio) {
					if (entry.hasAudio) {
						filters.push(
							`[${entry.inputIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,apad=whole_dur=${entry.duration.toFixed(3)},atrim=0:${entry.duration.toFixed(3)},asetpts=PTS-STARTPTS[tla${k}]`,
						);
					} else {
						filters.push(
							`aevalsrc=0:d=${entry.duration.toFixed(3)}:s=44100:c=stereo,asetpts=PTS-STARTPTS[tla${k}]`,
						);
					}
					tlALabels.push(`[tla${k}]`);
				}
			});

			if (tlVLabels.length > 1) {
				filters.push(`${tlVLabels.join("")}concat=n=${tlVLabels.length}:v=1:a=0[tlconcat]`);
				baseV = "[tlconcat]";
			} else {
				baseV = tlVLabels[0];
			}

			if (keepOriginalAudio && tlALabels.length > 0) {
				if (tlALabels.length > 1) {
					filters.push(`${tlALabels.join("")}concat=n=${tlALabels.length}:v=0:a=1[tlaconcat]`);
					baseA = "[tlaconcat]";
				} else {
					baseA = tlALabels[0];
				}
			}
		} else if (isHookActive) {
			const hookText = cliffhangerHook.text || "WAIT FOR IT... 🔥";
			const safeHookText = String(hookText)
				.replace(/\\/g, "\\\\")
				.replace(/'/g, "'\\''")
				.replace(/:/g, "\\:")
				.replace(/%/g, "\\%");
			const hookFontSize = Math.max(24, Math.round(tH * 0.048));

			filters.push(`[${hookInputIdx}:v]drawtext=text='${safeHookText}':fontcolor=yellow:fontsize=${hookFontSize}:box=1:boxcolor=black@0.85:boxborderw=12:x='(w-text_w)/2':y='(h-text_h)*0.15'[vhook]`);
			filters.push(`[vhook][${mainInputIdx}:v]concat=n=2:v=1:a=0[vstitched]`);
			baseV = "[vstitched]";

			if (keepOriginalAudio) {
				filters.push(`[${hookInputIdx}:a][${mainInputIdx}:a]concat=n=2:v=0:a=1[astitched]`);
				baseA = "[astitched]";
			}
		}

		// 1. Horizontal Flip (Mirror)
		if (mirror) {
			filters.push(`${baseV}hflip[vflip]`);
			baseV = "[vflip]";
		}

		// 2. Safe Zoom & Headroom Protection (Docs formula: 1.02x with top headroom anchor)
		if (applyZoom) {
			filters.push(
				`${baseV}crop=w='2*trunc(iw/1.02/2)':h='2*trunc(ih/1.02/2)':x='(in_w-out_w)/2':y='(in_h-out_h)*0.05',scale=w='2*trunc(iw*1.02/2)':h='2*trunc(ih*1.02/2)'[vzoom]`,
			);
			baseV = "[vzoom]";
		}

		// 3. Gentle Motion (Docs formula: 1.03x gentle motion)
		if (applyWavyMotion) {
			filters.push(
				`${baseV}crop=w='2*trunc(iw/1.03/2)':h='2*trunc(ih/1.03/2)':x='(in_w-out_w)/2+((in_w-out_w)/4)*sin(t*0.5)':y='(in_h-out_h)*0.05+((in_h-out_h)*0.03)*sin(t*0.2)',scale=w='2*trunc(iw*1.03*0.96/2)':h='2*trunc(ih*1.03*0.96/2)',pad=w='2*trunc(iw/0.96/2)':h='2*trunc(ih/0.96/2)':x='2*trunc(iw/0.96*0.02/2)':y='2*trunc(ih/0.96*0.02/2)':color=black[vmotion]`,
			);
			baseV = "[vmotion]";
		}

		// 4. Color Grading & Equalization (Brightness, Contrast, Saturation)
		const b = Number(brightness) || 0;
		const c = Number(contrast) ?? 1;
		const s = Number(saturation) ?? 1;
		const hasColorChange = Math.abs(b) > 0.001 || Math.abs(c - 1.0) > 0.001 || Math.abs(s - 1.0) > 0.001 || (colorFilter && colorFilter !== "none" && colorFilter !== "normal");

		if (hasColorChange) {
			let colorGrade = `eq=brightness=${b.toFixed(2)}:contrast=${c.toFixed(2)}:saturation=${s.toFixed(2)}`;
			if (colorFilter === "cinematic") {
				colorGrade += ",curves=all='0/0 0.5/0.46 1/0.95'";
			} else if (colorFilter === "vivid") {
				colorGrade += ",curves=all='0/0 0.5/0.55 1/1'";
			} else if (colorFilter === "warm") {
				colorGrade += ",colorbalance=rs=0.08:gs=0.02:bs=-0.06";
			}
			filters.push(`${baseV}${colorGrade}[vcolor]`);
			baseV = "[vcolor]";
		}

		// 5. Black Background Layer, Custom Canvas Zoom & Pan Framing (80% stage height when bottom media enabled)
		const parsedScale = Number(videoScale);
		const effectiveFrameScale = Number.isFinite(parsedScale)
			? Math.max(0.3, Math.min(5.0, parsedScale / 100))
			: (blackBgLayer ? 0.94 : 1.0);
		const panX = Math.max(-150, Math.min(150, Number(videoPosition?.x) || 0));
		const panY = Math.max(-150, Math.min(150, Number(videoPosition?.y) || 0));
		const hasCustomPan = Math.abs(panX) >= 0.1 || Math.abs(panY) >= 0.1;

		if (isLayerCanvasMode) {
			// Ensure exact canvas dimensions tW x stageH cleanly after anti-copyright zoom step
			filters.push(`${baseV}scale=${tW}:${stageH},setsar=1[vbgframe]`);
			baseV = "[vbgframe]";
		} else if (!hasCustomPan && Math.abs(effectiveFrameScale - 1.0) < 0.002) {
			// Direct format scaling with black padding (100% centered)
			filters.push(
				`${baseV}scale=${tW}:${stageH}:force_original_aspect_ratio=decrease,pad=${tW}:${stageH}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1[vbgframe]`,
			);
			baseV = "[vbgframe]";
		} else if (!hasCustomPan && effectiveFrameScale < 1.0) {
			// Centered zoom-out (<100%) nested cleanly inside black canvas layer
			const boxW = 2 * Math.max(16, Math.round((tW * effectiveFrameScale) / 2));
			const boxH = 2 * Math.max(16, Math.round((stageH * effectiveFrameScale) / 2));
			filters.push(
				`${baseV}scale=${boxW}:${boxH}:force_original_aspect_ratio=decrease[vscaled]`,
			);
			filters.push(
				`[vscaled]pad=${tW}:${stageH}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1[vbgframe]`,
			);
			baseV = "[vbgframe]";
		} else {
			// Zoom-in (>100%) and/or custom X/Y pan offset: composite scaled frame over exact tW x stageH black canvas
			const boxW = 2 * Math.max(16, Math.round((tW * effectiveFrameScale) / 2));
			const boxH = 2 * Math.max(16, Math.round((stageH * effectiveFrameScale) / 2));
			const shiftPxX = Math.round((tW * panX) / 100);
			const shiftPxY = Math.round((stageH * panY) / 100);
			filters.push(`${baseV}split=2[vfr_bgsrc][vfr_fgsrc]`);
			filters.push(
				`[vfr_bgsrc]scale=${tW}:${stageH},drawbox=x=0:y=0:w=iw:h=ih:color=black@1:t=fill,setsar=1[vfr_bg]`,
			);
			filters.push(
				`[vfr_fgsrc]scale=${boxW}:${boxH}:force_original_aspect_ratio=decrease,setsar=1[vfr_fg]`,
			);
			filters.push(
				`[vfr_bg][vfr_fg]overlay=x='(W-w)/2+(${shiftPxX})':y='(H-h)/2+(${shiftPxY})':eof_action=pass[vbgframe]`,
			);
			baseV = "[vbgframe]";
		}

		// 6. Video Speed Shift (1.10x by default for fast viral pacing and breaking video fingerprint)
		const effectiveSpeed = Math.max(0.5, Math.min(2.0, Number(videoSpeed) || 1.10));
		if (effectiveSpeed !== 1.0) {
			filters.push(`${baseV}setpts=PTS/${effectiveSpeed.toFixed(3)}[vpts]`);
			baseV = "[vpts]";
		}

		// Calculate target duration adjusted for video speed so FFmpeg never loops indefinitely
		let rawDuration = validHighlights.length > 0
			? validHighlights.reduce((sum, c) => sum + (c.end - c.start), 0)
			: isLayerCanvasMode && layerRawDuration > 0
				? layerRawDuration
				: resolvedTimelineEntries.length > 0
					? resolvedTimelineEntries.reduce((sum, c) => sum + c.duration, 0)
					: (trim.enabled && trim.end > trim.start)
						? (trim.end - trim.start)
						: (metadata.duration || 36.2);
		if (isHookActive) {
			const hookDur = Math.max(0.5, (Number(cliffhangerHook.end) || 43.0) - (Number(cliffhangerHook.start) || 40.5));
			rawDuration = hookDur + rawDuration;
		}
		const targetDuration = rawDuration / effectiveSpeed;

		// 6.1 Stack Bottom 20% Video / Image Media below 80% Main Stage (exact tW x tH output)
		if (bottomInputIdx !== -1 && bottomSlotH >= 16) {
			const outFps = Number(fps) === 60 ? 60 : 30;
			filters.push(`${baseV}fps=${outFps},setsar=1,format=yuv420p[vtop80]`);
			filters.push(
				`[${bottomInputIdx}:v]scale=${tW}:${bottomSlotH}:force_original_aspect_ratio=increase,crop=${tW}:${bottomSlotH},fps=${outFps},setsar=1,format=yuv420p,trim=0:${targetDuration.toFixed(3)},setpts=PTS-STARTPTS[vbot20]`,
			);
			filters.push(`[vtop80][vbot20]vstack=inputs=2[vsplit8020]`);
			baseV = "[vsplit8020]";
		}

		// 6.2 Seamless 2.50s Anti-Copyright Cuts & Invisible Micro-Dissolve Transition
		// Breaks >2.50s continuous Content ID matching with a 2-frame imperceptible transition & GOP keyframe reset,
		// while preserving exact timeline duration (zero voice/caption drift).
		const applySeamless250 = Boolean(seamlessCut25s) && targetDuration >= 2.6;
		if (applySeamless250) {
			const cutSec = 2.50;
			const cycleSec = (cutSec * 2).toFixed(2);
			const cutStr = cutSec.toFixed(2);
			const subW = Math.round((tW * 1.005) / 2) * 2;
			const subH = Math.round((tH * 1.005) / 2) * 2;
			filters.push(`${baseV}fps=${fps},setsar=1,split=2[vsc_a][vsc_b0]`);
			filters.push(
				`[vsc_b0]scale=${subW}:${subH},crop=${tW}:${tH}:x='(iw-ow)/2':y='(ih-oh)/2',eq=brightness=0.004:contrast=1.006:saturation=1.008,setsar=1[vsc_b]`
			);
			filters.push(
				`[vsc_a][vsc_b]overlay=x=0:y=0:enable='gte(mod(t\\,${cycleSec})\\,${cutStr})'[vsc_alt]`
			);
			filters.push(
				`[vsc_alt]tblend=all_mode=average:all_opacity=0.60:enable='lt(mod(t+0.03\\,${cutStr})\\,0.07)*gt(t\\,1.0)'[vsc_smooth]`
			);
			baseV = "[vsc_smooth]";
		}

		// 6.5 Draw Text Overlay (Draggable Hook with Black Box & Yellow Text)
		if (showTextOverlay && textOverlay) {
			const posX = Math.max(5, Math.min(95, Number(textPosition?.x ?? 50)));
			const posY = Math.max(5, Math.min(95, Number(textPosition?.y ?? 12)));
			const tScale = Math.max(0.5, Math.min(3.0, Number(textScale) || 1.0));
			const fontSize = Math.max(16, Math.round(tH * 0.04 * tScale));

			// Clean special characters for FFmpeg drawtext
			const safeText = String(textOverlay)
				.replace(/\\/g, "\\\\")
				.replace(/'/g, "'\\''")
				.replace(/:/g, "\\:")
				.replace(/%/g, "\\%");

			filters.push(
				`${baseV}drawtext=text='${safeText}':fontcolor=yellow:fontsize=${fontSize}:box=1:boxcolor=black@0.85:boxborderw=${Math.round(12 * tScale)}:x='(w-text_w)*(${posX}/100)':y='(h-text_h)*(${posY}/100)'[vtext]`,
			);
			baseV = "[vtext]";
		}

		// 6.6 Draw Sticker Overlay (Draggable Emoji / Reaction Meme)
		if (showStickerOverlay && stickerOverlay) {
			const sPosX = Math.max(5, Math.min(95, Number(stickerPosition?.x ?? 85)));
			const sPosY = Math.max(5, Math.min(95, Number(stickerPosition?.y ?? 85)));
			const stScale = Math.max(0.5, Math.min(3.0, Number(stickerScale) || 1.0));
			const sSize = Math.max(20, Math.round(tH * 0.055 * stScale));

			const safeSticker = String(stickerOverlay)
				.replace(/\\/g, "\\\\")
				.replace(/'/g, "'\\''")
				.replace(/:/g, "\\:")
				.replace(/%/g, "\\%");

			filters.push(
				`${baseV}drawtext=text='${safeSticker}':fontsize=${sSize}:x='(w-text_w)*(${sPosX}/100)':y='(h-text_h)*(${sPosY}/100)'[vstick]`,
			);
			baseV = "[vstick]";
		}

		// 6.7 Auto Captions (Timed Subtitles Overlay with Typewriter Animation, Font 9, Bold Italic, No Border, No BG)
		if (autoCaption && autoCaption.enabled && (autoCaption.segments?.length || autoCaption.srt)) {
			// Generate progressive typewriter SRT when segments are present
			const srtContent = autoCaption.segments?.length
				? convertSegmentsToTypewriterSRT(autoCaption.segments)
				: (autoCaption.srt || convertSegmentsToSRT(autoCaption.segments));

			if (srtContent && srtContent.trim()) {
				const uploadDir = path.join(process.cwd(), "public", "uploads");
				const tempCaptionPath = path.join(uploadDir, `caption_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.srt`);
				await fs.writeFile(tempCaptionPath, srtContent, "utf-8");
				tempFilesToClean.push(tempCaptionPath);

				// User requested: Font 8, Bold, Italic, Typewriter, No border, No bg color, safely above play button/seekbar
				const forceStyle = getASSForceStyle({
					style: autoCaption.style || "typewriter_clean",
					fontSize: 16,
					position: autoCaption.position || "bottom",
					marginV: 65,
					bold: true,
					italic: true,
				});

				// Normalize path for FFmpeg subtitles filter on Windows: replace \ with / and escape colon
				const safeSrtPath = tempCaptionPath.replace(/\\/g, "/").replace(/:/g, "\\:");
				filters.push(`${baseV}subtitles='${safeSrtPath}':force_style='${forceStyle}'[vcaption]`);
				baseV = "[vcaption]";
			}
		}

		// 6.8 Engagement CTA Overlays (Love, Subscribe, Share) in the final seconds of main video
		if (ctaOverlays && ctaOverlays.enabled) {
			const ctaDuration = Number(ctaOverlays.startBeforeEnd) || 7;
			const ctaStart = Math.max(0, targetDuration - ctaDuration);
			const subFontSize = Math.max(22, Math.round(tH * 0.024));

			filters.push(
				`${baseV}drawtext=text='⬇ SUBSCRIBE':fontcolor=white:fontsize=${subFontSize}:box=1:boxcolor=red@0.9:boxborderw=8:x='(w-text_w)/2':y='(h-text_h)*0.82':enable='between(t,${ctaStart.toFixed(2)},${targetDuration.toFixed(2)})'[vcta1]`
			);
			filters.push(
				`[vcta1]drawtext=text='❤ LIKE':fontcolor=white:fontsize=${subFontSize}:box=1:boxcolor=0xE11D48@0.9:boxborderw=6:x='(w-text_w)*0.88':y='(h-text_h)*0.55':enable='between(t,${(ctaStart + 1.2).toFixed(2)},${targetDuration.toFixed(2)})'[vcta2]`
			);
			filters.push(
				`[vcta2]drawtext=text='↗ SHARE':fontcolor=white:fontsize=${subFontSize}:box=1:boxcolor=0x0284C7@0.9:boxborderw=6:x='(w-text_w)*0.88':y='(h-text_h)*0.70':enable='between(t,${(ctaStart + 2.5).toFixed(2)},${targetDuration.toFixed(2)})'[vcta]`
			);
			baseV = "[vcta]";
		}

		// 6.9 Magic Outro Video Clip (Appended seamlessly to the end of video)
		if (magicInputIdx !== -1) {
			filters.push(
				`[${magicInputIdx}:v]scale=${tW}:${tH}:force_original_aspect_ratio=decrease,pad=${tW}:${tH}:(ow-iw)/2:(oh-ih)/2:color=black,fps=${fps},setsar=1[vmagic_scaled]`
			);
			filters.push(`${baseV}[vmagic_scaled]concat=n=2:v=1:a=0[vfinal_magic]`);
			baseV = "[vfinal_magic]";
		}

		const totalOutputDuration = magicInputIdx !== -1 ? (targetDuration + magicDuration) : targetDuration;

		// 7. Audio Processing & Mixing
		const audioMixLabels = [];

		// (a) Original Audio (Per-layer unmuted tracks in Layer mode, OR main baseA track otherwise)
		if (isLayerCanvasMode && keepOriginalAudio) {
			const vol = Number.parseFloat(originalAudioVolume) || 1.0;
			resolvedTimelineEntries.forEach((layer, lIdx) => {
				if (!layer.hasAudio || layer.mute === true) return;
				const lChain = ["aformat=sample_rates=44100:channel_layouts=stereo"];
				if (applyAudioEqualizer) {
					lChain.push("bass=g=5:f=110:w=20,firequalizer=gain_entry='entry(0,-23);entry(250,-11.5);entry(6000,0);entry(12000,8);entry(16000,16)',aecho=1:0.6:2:0.4");
				}
				if (effectiveSpeed !== 1.0) lChain.push(`atempo=${effectiveSpeed.toFixed(3)}`);
				lChain.push(`atrim=0:${targetDuration.toFixed(3)}`, "asetpts=PTS-STARTPTS", `volume=${vol.toFixed(2)}`);
				filters.push(`[${layer.inputIdx}:a]${lChain.join(",")}[alayer_${lIdx}]`);
				audioMixLabels.push(`[alayer_${lIdx}]`);
			});
		} else if (!isLayerCanvasMode && keepOriginalAudio) {
			const origAudioFilters = [];
			origAudioFilters.push("aformat=channel_layouts=stereo");

			if (applyAudioEqualizer) {
				origAudioFilters.push(
					"bass=g=5:f=110:w=20,firequalizer=gain_entry='entry(0,-23);entry(250,-11.5);entry(6000,0);entry(12000,8);entry(16000,16)',aecho=1:0.6:2:0.4",
				);
			}

			if (effectiveSpeed !== 1.0) {
				origAudioFilters.push(`atempo=${effectiveSpeed.toFixed(3)}`);
			}

			if (stereoDelay > 0) {
				origAudioFilters.push(`adelay=0|${stereoDelay}`);
			}

			if (channelSwap) {
				origAudioFilters.push("pan=stereo|c0=c1|c1=c0");
			}

			const vol = Number.parseFloat(originalAudioVolume) || 0.35;
			origAudioFilters.push(`volume=${vol.toFixed(2)}`);

			filters.push(`${baseA}${origAudioFilters.join(",")}[aorig]`);
			audioMixLabels.push("[aorig]");
		}

		const hasAnyVoiceover = voiceInputIdx !== -1 || perClipVoiceInputs.some(Boolean);

		// (b) BGM Track (ducked when voiceover is present so narration is crystal clear)
		if (bgmInputIdx !== -1) {
			let bVol = Number.parseFloat(bgmVolume);
			if (Number.isNaN(bVol) || bVol <= 0) {
				bVol = hasAnyVoiceover ? 0.12 : 0.25;
			} else if (hasAnyVoiceover && bVol > 0.15) {
				bVol = 0.12; // Lower BGM volume when voiceover is present
			}
			filters.push(`[${bgmInputIdx}:a]volume=${bVol.toFixed(2)}[abgm]`);
			audioMixLabels.push("[abgm]");
		}

		if (bottomInputIdx !== -1 && bottomHasAudio) {
			filters.push(
				`[${bottomInputIdx}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:${targetDuration.toFixed(3)},asetpts=PTS-STARTPTS,volume=0.80[abottom]`,
			);
			audioMixLabels.push("[abottom]");
		}

		// (c) Voiceover Track: Per-Clip Synced Concat OR Single Full-Length Track
		// Matches voice speed to videoSpeed (> 1.0x when effectiveSpeed > 1.0) without rushing ahead or dragging slow.
		const buildVoiceSyncFilters = (vDur, spanDur, vVol) => {
			const chain = [
				"aformat=sample_rates=44100:channel_layouts=stereo",
				`volume=${vVol.toFixed(2)}`,
			];
			const desiredSpan = Math.max(0.5, spanDur * 0.98);
			// If already tightly scene-synced within 0.40s, preserve native cadence without re-tempoing
			if (Math.abs(vDur - spanDur) > 0.40) {
				if (vDur > desiredSpan) {
					const tempo = Math.min(1.52, vDur / desiredSpan);
					chain.push(`atempo=${tempo.toFixed(3)}`);
				} else if (vDur > 0 && vDur < spanDur * 0.90) {
					// Never slow voice below 1.0x when video speed is > 1.0x; pad cleanly to keep scene rhythm
					if (effectiveSpeed <= 1.0) {
						const tempo = Math.max(0.92, vDur / desiredSpan);
						chain.push(`atempo=${tempo.toFixed(3)}`);
					}
				}
			}
			chain.push(
				`apad=whole_dur=${spanDur.toFixed(3)}`,
				`atrim=0:${spanDur.toFixed(3)}`,
				"asetpts=PTS-STARTPTS"
			);
			return chain.join(",");
		};

		if (perClipVoiceInputs.some(Boolean)) {
			const vVol = Number.parseFloat(voiceoverVolume) || 1.4;
			const cvLabels = [];

			if (isHookActive) {
				const hookPlayDur = Math.max(
					0.4,
					((Number(cliffhangerHook.end) || 43.0) - (Number(cliffhangerHook.start) || 40.5)) / effectiveSpeed
				);
				filters.push(
					`aevalsrc=0:d=${hookPlayDur.toFixed(3)},aformat=sample_rates=44100:channel_layouts=stereo,asetpts=PTS-STARTPTS[cvhook]`
				);
				cvLabels.push("[cvhook]");
			}

			for (let k = 0; k < validHighlights.length; k++) {
				const clipPlayDur = Math.max(
					0.5,
					(validHighlights[k].end - validHighlights[k].start) / effectiveSpeed
				);
				const vEntry = perClipVoiceInputs[k];
				if (vEntry) {
					const vDur = vEntry.voiceDur || clipPlayDur;
					filters.push(`[${vEntry.inputIdx}:a]${buildVoiceSyncFilters(vDur, clipPlayDur, vVol)}[cv${k}]`);
				} else {
					filters.push(
						`aevalsrc=0:d=${clipPlayDur.toFixed(3)},aformat=sample_rates=44100:channel_layouts=stereo,asetpts=PTS-STARTPTS[cv${k}]`
					);
				}
				cvLabels.push(`[cv${k}]`);
			}

			if (cvLabels.length > 1) {
				filters.push(`${cvLabels.join("")}concat=n=${cvLabels.length}:v=0:a=1[avoice]`);
			} else {
				filters.push(`${cvLabels[0]}acopy[avoice]`);
			}
			audioMixLabels.unshift("[avoice]");
		} else if (voiceInputIdx !== -1) {
			const vVol = Number.parseFloat(voiceoverVolume) || 1.4;
			const vDur = voiceDuration || targetDuration;
			filters.push(`[${voiceInputIdx}:a]${buildVoiceSyncFilters(vDur, targetDuration, vVol)}[avoice]`);
			// Voice track is placed at the top of audio mix for primary clarity
			audioMixLabels.unshift("[avoice]");
		}

		// Audio Mix Combine
		let finalAudioLabel = "";
		if (audioMixLabels.length > 1) {
			filters.push(
				`${audioMixLabels.join("")}amix=inputs=${audioMixLabels.length}:duration=first:dropout_transition=0[aout]`,
			);
			finalAudioLabel = "[aout]";
		} else if (audioMixLabels.length === 1) {
			finalAudioLabel = audioMixLabels[0];
		} else {
			// If everything is muted and no audio tracks exist, create silent audio track
			filters.push(`aevalsrc=0:d=${Math.ceil(totalOutputDuration)}[asilence]`);
			finalAudioLabel = "[asilence]";
		}

		// Assemble FFmpeg execution args
		ffmpegArgs.push("-filter_complex", filters.join(";"));
		ffmpegArgs.push("-map", baseV);
		if (finalAudioLabel) {
			ffmpegArgs.push("-map", finalAudioLabel);
			ffmpegArgs.push("-c:a", "aac", "-b:a", "192k");
		}
		ffmpegArgs.push(
			"-c:v",
			"libx264",
			"-preset",
			totalOutputDuration > 120 ? "superfast" : "veryfast",
			"-crf",
			"23",
			"-pix_fmt",
			"yuv420p",
			"-r",
			Number(fps) === 60 ? "60" : "30",
			...(applySeamless250 ? ["-force_key_frames", "expr:gte(t,n_forced*2.50)"] : []),
			"-shortest", // Stop encoding as soon as the shortest stream ends
			"-t",
			Math.ceil(totalOutputDuration).toString(), // Absolute duration limit
			"-map_metadata",
			"-1", // Clear metadata for 100% clean identity
			"-movflags",
			"+faststart",
			"-y",
			outputVideoPath,
		);

		console.log("processing video with selected filters and audio mix");
		await runFFmpeg(ffmpegArgs);

		// Copy directly to user's Documents/Studio folder as "1. <title>.mp4"
		try {
			await fs.copyFile(outputVideoPath, localDocPath);
			console.log("video saved to documents studio folder");
		} catch (copyErr) {
			console.warn("could not copy to documents studio folder");
		}

		const publicUrlPath = safeSubfolder
			? `/processed/${safeSubfolder}/${outFileName}`
			: `/processed/${outFileName}`;

		return NextResponse.json({
			success: true,
			filename: outFileName,
			url: publicUrlPath,
			localDocPath,
			message: `Exported successfully! Saved to ${safeSubfolder ? `Documents/Studio/${safeSubfolder}` : "Documents/Studio"} as "${outFileName}"`,
		});
	} catch (error) {
		console.error("Video processing error:", error);
		return NextResponse.json(
			{ error: error.message || "Failed to process video" },
			{ status: 500 },
		);
	} finally {
		// Clean up any temporary subtitle files
		for (const tmp of tempFilesToClean) {
			try {
				await fs.unlink(tmp);
			} catch {}
		}
	}
}
