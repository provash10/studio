"use client";

import React, { useState, useEffect, useRef } from "react";
import CapCutTopNav from "@/components/CapCutTopNav";
import CapCutMediaLibrary from "@/components/CapCutMediaLibrary";
import CapCutPlayer from "@/components/CapCutPlayer";
import CapCutInspector from "@/components/CapCutInspector";
import { CheckCircle2, Download, X, FolderOpen } from "lucide-react";
import { uploadMultipleAssets, uploadSingleAsset, sumTimelineDuration, maxLayerDuration, createCanvasLayerItem } from "@/lib/mediaUtils";

export default function CapCutStudioApp({ category = "main" }) {
	// Multi-Media Bin & Unified Canvas Layers / Sequence Clips
	const [mediaItems, setMediaItems] = useState([]);
	const [timelineClips, setTimelineClips] = useState([]);
	const [canvasComposeMode, setCanvasComposeMode] = useState("layers"); // "layers" | "sequence"
	const [selectedLayerId, setSelectedLayerId] = useState(null);
	// Project State
	const [videoFilename, setVideoFilename] = useState(null);
	const [videoUrl, setVideoUrl] = useState(null);
	const [videoTitle, setVideoTitle] = useState("");
	const [duration, setDuration] = useState(0);
	const [currentTime, setCurrentTime] = useState(0);
	const [seekTime, setSeekTime] = useState(null);
	const [isUploading, setIsUploading] = useState(false);

	const syncPrimaryFromClips = (clips, modeOverride) => {
		const activeMode = modeOverride || canvasComposeMode;
		if (!clips || clips.length === 0) {
			setVideoFilename(null);
			setVideoUrl(null);
			setVideoTitle("");
			setDuration(0);
			return;
		}
		const primary =
			activeMode !== "sequence"
				? clips.find((c) => c.type === "video") || clips[0]
				: clips[0];
		setVideoFilename(primary.filename);
		setVideoUrl(primary.url);
		setVideoTitle(clips.length > 1 ? `${primary.title} (+${clips.length - 1})` : primary.title);
		setDuration(
			Number(
				(activeMode !== "sequence" ? maxLayerDuration(clips) : sumTimelineDuration(clips)).toFixed(2),
			),
		);
	};

	const handleChangeComposeMode = (mode) => {
		setCanvasComposeMode(mode);
		syncPrimaryFromClips(timelineClips, mode);
	};

	const handleAddClipToTimeline = (mediaItem) => {
		if (!mediaItem) return;
		const wasEmpty = timelineClips.length === 0;
		const newClip = createCanvasLayerItem(mediaItem, timelineClips.length);
		const nextClips = [...timelineClips, newClip];
		setTimelineClips(nextClips);
		syncPrimaryFromClips(nextClips);
		setSelectedLayerId(newClip.clipId);
		setProcessedVideoUrl(null);
		setPreviewMode("raw");
		if (wasEmpty) {
			setVideoScale(100);
			setVideoPosition({ x: 0, y: 0 });
			setAutoTrim40s(false);
			setTrimStart(0);
			setTrimEnd(sumTimelineDuration(nextClips));
			if ((category === "long" || category === "sports") && mediaItem.type === "video") {
				setHighlightClips([]);
				setHighlightDetectSource("");
				setDetectedCharacters([]);
				handleDetectHighlights(mediaItem.filename, aspectRatio === "9:16" ? "short" : "long", mediaItem.title);
			} else if (category !== "magic" && autoCaption.enabled && autoCaption.mode !== "manual") {
				handleGenerateAutoCaptions(mediaItem.filename, mediaItem.duration);
			}
		}
	};

	const handleUpdateTimelineClip = (clipId, patch) => {
		setTimelineClips((prev) => prev.map((c) => (c.clipId === clipId ? { ...c, ...patch } : c)));
	};

	const handleRemoveTimelineClip = (clipId) => {
		const nextClips = timelineClips.filter((c) => c.clipId !== clipId);
		setTimelineClips(nextClips);
		syncPrimaryFromClips(nextClips);
		setSelectedLayerId((prev) => (prev === clipId ? null : prev));
		setCurrentTime(0);
		setSeekTime(null);
	};

	const handleMoveTimelineClip = (clipId, delta) => {
		const idx = timelineClips.findIndex((c) => c.clipId === clipId);
		const target = idx + delta;
		if (idx < 0 || target < 0 || target >= timelineClips.length) return;
		const copy = [...timelineClips];
		const [moved] = copy.splice(idx, 1);
		copy.splice(target, 0, moved);
		setTimelineClips(copy);
		syncPrimaryFromClips(copy);
	};

	const handleUpdateTimelineClipDuration = (clipId, newDur) => {
		const clamped = Math.max(0.5, Math.min(60, Number(newDur) || 4));
		const nextClips = timelineClips.map((c) => (c.clipId === clipId ? { ...c, duration: clamped } : c));
		setTimelineClips(nextClips);
		syncPrimaryFromClips(nextClips);
	};

	const handleDeleteMediaItem = async (mediaId) => {
		const victim = mediaItems.find((m) => m.id === mediaId);
		const nextMedia = mediaItems.filter((m) => m.id !== mediaId);
		const nextClips = timelineClips.filter((c) => c.mediaId !== mediaId && c.id !== mediaId);
		setMediaItems(nextMedia);
		setTimelineClips(nextClips);
		syncPrimaryFromClips(nextClips);
		if (victim?.filename && !victim.filename.startsWith("sample_")) {
			fetch(`/api/upload?filename=${encodeURIComponent(victim.filename)}`, { method: "DELETE" }).catch(() => {});
		}
	};

	const handleUseAsBottomMedia = (mediaItem) => {
		if (!mediaItem) return;
		setBottomMedia((prev) => ({
			...(prev || {}),
			enabled: true,
			filename: mediaItem.filename,
			url: mediaItem.url,
			type: mediaItem.type,
			title: mediaItem.title,
		}));
	};

	// Video Format Type & Aspect Ratio
	const [videoType, setVideoType] = useState(category === "long" ? "long" : "shorts"); // 'shorts' or 'long'
	const [aspectRatio, setAspectRatio] = useState(category === "long" ? "16:9" : "9:16");
	const [resolution, setResolution] = useState("1080p");

	// Unified Aspect Ratio change handler - preserves ANY selected ratio (9:16, 16:9, 1:1, 4:3, 3:4, 21:9)
	const handleAspectRatioChange = (ratio) => {
		setAspectRatio(ratio);
		if (ratio === "9:16" || ratio === "3:4") {
			setVideoType("shorts");
		} else {
			setVideoType("long");
		}
	};

	const handleVideoTypeChange = (type) => {
		setVideoType(type);
		if (type === "shorts") {
			setAspectRatio("9:16");
		} else {
			if (aspectRatio === "9:16" || aspectRatio === "3:4") {
				setAspectRatio("16:9");
			}
		}
	};

	// Left Editing Checklist States
	const [blackBgLayer, setBlackBgLayer] = useState(category === "magic" ? false : true); // black.jpg solid layer (disabled in magic mode)
	const [videoScale, setVideoScale] = useState(100);
	const [videoPosition, setVideoPosition] = useState({ x: 0, y: 0 }); // Canvas pan offset (% of frame width/height)
	// Optional 80% Main + 20% Bottom Video/Image Split (Default OFF across all modes)
	const [bottomMedia, setBottomMedia] = useState({
		enabled: false,
		filename: null,
		url: null,
		type: "image",
		mute: true,
		title: "",
	});
	const [isUploadingBottomMedia, setIsUploadingBottomMedia] = useState(false);
	const handleUploadBottomMedia = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setIsUploadingBottomMedia(true);
		try {
			const uploaded = await uploadSingleAsset(file);
			setBottomMedia((prev) => ({
				...(prev || {}),
				enabled: true,
				filename: uploaded.filename,
				url: uploaded.url,
				type: uploaded.type,
				title: uploaded.title,
			}));
		} catch (err) {
			alert(err.message || "Bottom media upload failed");
		} finally {
			setIsUploadingBottomMedia(false);
		}
	};
	const [overlayChroma, setOverlayChroma] = useState(category === "magic" ? false : true);
	const [autoTrim40s, setAutoTrim40s] = useState(false);
	const [trimStart, setTrimStart] = useState(0);
	const [trimEnd, setTrimEnd] = useState(0);
	const [cliffhangerHook, setCliffhangerHook] = useState({
		enabled: false,
		start: 0,
		end: 0,
		text: "WAIT FOR IT... 🔥",
	});

	// Auto Clipper & Sports Highlight Segments
	const [shortsCount, setShortsCount] = useState(5); // Default 5 best moments (selectable 1..8)
	const [highlightClips, setHighlightClips] = useState([]);
	const [isDetectingHighlights, setIsDetectingHighlights] = useState(false);
	const [highlightDetectSource, setHighlightDetectSource] = useState("");
	const [shortResults, setShortResults] = useState([]);

	// Right Editing Checklist States
	const [mirror, setMirror] = useState(category === "magic" || category === "sports" ? false : true);
	const [applyZoom, setApplyZoom] = useState(category === "magic" ? false : true);
	const [seamlessCut25s, setSeamlessCut25s] = useState(category === "magic" ? false : true);
	const [colorFilter, setColorFilter] = useState(category === "magic" ? "none" : "cinematic");
	const [brightness, setBrightness] = useState(category === "magic" ? 0.0 : 0.03);
	const [contrast, setContrast] = useState(category === "magic" ? 1.0 : 1.05);
	const [saturation, setSaturation] = useState(category === "magic" ? 1.0 : 1.08);
	const [muteOriginalAudio, setMuteOriginalAudio] = useState(category !== "magic"); // Original Voice OFF by default (except Magic mode)
	const [originalAudioVolume, setOriginalAudioVolume] = useState(1.0); // 1.0 = 100% original sound volume
	const [bgmEnabled, setBgmEnabled] = useState(true);
	const [bgmTrackName, setBgmTrackName] = useState(category === "magic" ? "bg2.mp4" : "bg3.mp4");
	const [bgmVolume, setBgmVolume] = useState(category === "magic" ? 0.08 : 0.12);
	const [metadataClean, setMetadataClean] = useState(category === "magic" ? false : true);

	// Text & Sticker Overlays
	const [textOverlay, setTextOverlay] = useState("WAIT FOR IT... 🔥");
	const [showTextOverlay, setShowTextOverlay] = useState(false);
	const [textPosition, setTextPosition] = useState({ x: 50, y: 12 }); // {x: %, y: %}
	const [textScale, setTextScale] = useState(1.0); // 0.6x to 2.2x
	const [stickerOverlay, setStickerOverlay] = useState("🧸");
	const [showStickerOverlay, setShowStickerOverlay] = useState(false);
	const [stickerPosition, setStickerPosition] = useState({ x: 85, y: 85 }); // {x: %, y: %}
	const [stickerScale, setStickerScale] = useState(1.0); // 0.6x to 2.5x
	const [activeTransition, setActiveTransition] = useState("crossfade");
	const [activeTopTab, setActiveTopTab] = useState("media");

	// Auto Captions (Subtitles) State
	const [currentScript, setCurrentScript] = useState("");
	const [autoCaption, setAutoCaption] = useState({
		enabled: false, // Caption OFF by default across all modes
		mode: "auto", // 'auto' (synced from voice/AI) | 'manual' (user-custom captions)
		style: "typewriter_clean", // 'typewriter_clean' (Font 9 Bold Italic, no border/bg), 'viral_yellow', 'classic_white', 'neon_cyan', 'green_meme'
		position: "bottom", // 'bottom', 'center', 'top'
		scale: 1.0,
		wordsPerSegment: 3,
		segments: [],
		isGenerating: false,
	});

	// Voiceover States
	const [voiceoverEnabled, setVoiceoverEnabled] = useState(false); // AI Voice OFF by default across all modes
	const [voiceoverFileName, setVoiceoverFileName] = useState(null);
	const [voiceoverVolume, setVoiceoverVolume] = useState(1.4);
	const [voiceProvider, setVoiceProvider] = useState("edge"); // 'edge' (free), 'elevenlabs' (paid), 'system'
	const [selectedVoice, setSelectedVoice] = useState("en-US-ChristopherNeural");
	const [voiceRate, setVoiceRate] = useState(1.0);
	// Keep default speed > 1.0x (1.06x) across non-magic modes so video & voice move together briskly
	const [videoSpeed, setVideoSpeed] = useState(category === "magic" ? 1.0 : 1.06);
	const [syncVoiceSpeed, setSyncVoiceSpeed] = useState(true);
	const [creatingStatus, setCreatingStatus] = useState("");
	const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
	const previewVoiceAudioRef = useRef(null);
	const stopSampleVoiceAudio = () => {
		try {
			if (previewVoiceAudioRef.current) {
				previewVoiceAudioRef.current.pause();
				previewVoiceAudioRef.current.currentTime = 0;
				previewVoiceAudioRef.current = null;
			}
		} catch {}
	};
	// Auto Clipper Narration Mode: 'dialogue' (Multi-Character) | 'narrator' (Single Storyteller)
	const [autoClipVoiceMode, setAutoClipVoiceMode] = useState("dialogue");
	const [detectedCharacters, setDetectedCharacters] = useState([]);
	const handleSetAutoClipVoiceMode = (mode) => {
		setAutoClipVoiceMode(mode);
		setVoiceoverFileName(null);
		setCurrentScript("");
		setDetectedCharacters([]);
	};

	// Mode Switcher: 'auto' (1-click all safeguards) vs 'manual' (show all sliders & controls)
	const [editMode, setEditMode] = useState("auto");

	useEffect(() => {
		try {
			const savedMode = localStorage.getItem("studio_edit_mode");
			if (savedMode === "manual" || savedMode === "auto") {
				setEditMode(savedMode);
			}
		} catch {}
	}, []);

	const handleSetEditMode = (mode) => {
		setEditMode(mode);
		try {
			localStorage.setItem("studio_edit_mode", mode);
		} catch {}
		if (mode === "auto") {
			// Auto mode enables visual/audio safeguards while keeping Original Voice, AI Voice & Caption independent
			setBlackBgLayer(true);
			setVideoScale(100);
			setOverlayChroma(true);
			setMirror(category !== "sports");
			setApplyZoom(category !== "sports");
			setSeamlessCut25s(true);
			setColorFilter("cinematic");
			setBrightness(0.03);
			setContrast(1.05);
			setSaturation(1.08);
			setBgmEnabled(true);
			setMetadataClean(true);
			setVideoSpeed((prev) => (category !== "magic" && Number(prev) <= 1.0 ? 1.06 : prev));
		}
	};

	// Export / Process State
	const [isExporting, setIsExporting] = useState(false);
	const [isCreatingVideo, setIsCreatingVideo] = useState(false);
	const [processedVideoUrl, setProcessedVideoUrl] = useState(null);
	const [processedFilename, setProcessedFilename] = useState(null);
	const [previewMode, setPreviewMode] = useState("raw"); // 'raw' or 'copyright_free'
	const [exportResult, setExportResult] = useState(null);
	const [errorMessage, setErrorMessage] = useState("");
	const [exportFps, setExportFps] = useState(30); // 30 or 60
	const [isGeneratingScript, setIsGeneratingScript] = useState(false);
	const [batchQueue, setBatchQueue] = useState([]);
	const [isBatchProcessing, setIsBatchProcessing] = useState(false);
	const [createToast, setCreateToast] = useState(null); // { filename, localDocPath, category }

	// Magic Outro & CTA States
	const [magicOutroEnabled, setMagicOutroEnabled] = useState(category === "magic");
	const [ctaOverlaysEnabled, setCtaOverlaysEnabled] = useState(category === "magic");
	const [magicClipFilename, setMagicClipFilename] = useState("default_magic_outro.mp4");

	// Open Documents/Studio (or Documents/Studio/Sports) Folder in Windows Explorer
	const handleOpenFolder = async () => {
		try {
			await fetch("/api/open-folder", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ subfolder: category === "sports" ? "Sports" : "" }),
			});
		} catch (err) {
			console.error("Open folder error:", err);
		}
	};

	// Re-generate AI Script on demand
	const handleRegenerateScript = async () => {
		if (!videoFilename) return;
		setIsGeneratingScript(true);
		const isClipperCat = category === "long" || category === "sports";
		const activeHighlights =
			isClipperCat
				? highlightClips.filter((c) => c.enabled && Number(c.end) > Number(c.start) + 0.5)
				: null;
		const isPerClipAuto = isClipperCat && activeHighlights && activeHighlights.length > 0;
		try {
			const sRes = await fetch("/api/ai/script", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					perClip: isPerClipAuto,
					voiceMode: category === "magic" ? "narrator" : autoClipVoiceMode,
					narratorVoice: selectedVoice,
					prompt: videoTitle || "Dramatic viral commentary of this scene",
					language: selectedVoice.startsWith("bn-") ? "bn" : "en",
					provider: "auto",
					videoTitle,
					videoFilename,
					videoType: category === "long" ? (aspectRatio === "9:16" ? "shorts" : "long") : videoType,
					duration: duration || 36,
					videoSpeed,
					trimStart: autoTrim40s ? trimStart : 0,
					trimEnd: autoTrim40s ? trimEnd : 0,
					cliffhangerHook: cliffhangerHook.enabled ? cliffhangerHook : null,
					highlightClips: activeHighlights?.length ? activeHighlights : null,
				}),
			});
			const sData = await sRes.json();
			if (sData.success && sData.script) {
				setCurrentScript(sData.script);
				if (Array.isArray(sData.characters)) {
					setDetectedCharacters(sData.characters);
				}
				if (Array.isArray(sData.scripts)) {
					setHighlightClips((prev) =>
						prev.map((c) => {
							const matched = sData.scripts.find((sc) => sc.id === c.id) || null;
							return matched ? { ...c, lines: matched.lines || [], script: matched.script } : c;
						})
					);
				}
			}
		} catch (e) {
			console.warn("Regenerate script error:", e);
		} finally {
			setIsGeneratingScript(false);
		}
	};

	// Generate Auto Captions (From Script or Video Commentary)
	const handleGenerateAutoCaptions = async (optFile, optDur) => {
		setAutoCaption(prev => ({ ...prev, isGenerating: true }));
		try {
			let textToUse = currentScript;
			const targetFile = optFile || videoFilename;
			const targetDur = optDur || duration || 36;

			if (!textToUse) {
				const sRes = await fetch("/api/ai/script", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						videoFilename: targetFile,
						duration: targetDur,
						videoSpeed,
						trimStart: autoTrim40s ? trimStart : 0,
						trimEnd: autoTrim40s ? trimEnd : 0,
					}),
				});
				const sData = await sRes.json();
				textToUse = sData.script || (selectedVoice.startsWith("bn-") ? "ভিডিওটির ক্লাইম্যাক্স মুহূর্ত লক্ষ্য করুন!" : "Wait for it! Watch this incredible video right now!");
				setCurrentScript(textToUse);
			}

			const cRes = await fetch("/api/ai/captions", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					text: textToUse,
					duration: targetDur,
					style: autoCaption.style,
					wordsPerSegment: autoCaption.wordsPerSegment || 3,
				}),
			});
			const cData = await cRes.json();
			if (cData.success && cData.segments) {
				setAutoCaption(prev => ({
					...prev,
					enabled: true,
					segments: cData.segments,
					srt: cData.srt,
					isGenerating: false,
				}));
			}
		} catch (err) {
			console.error("Auto caption generation error:", err);
		} finally {
			setAutoCaption(prev => ({ ...prev, isGenerating: false }));
		}
	};

	// Detect Important Highlight Clips via AI Vision (for Auto Clipper) OR YOLOv8+OpenCV (for Sports)
	const handleDetectHighlights = async (optFile, optMode, optTitle, optShortsCount) => {
		const targetFile = optFile || videoFilename;
		if (!targetFile) return;
		const targetMode = optMode || (aspectRatio === "9:16" ? "short" : "long");
		const targetCount = Math.max(1, Math.min(8, Number(optShortsCount ?? shortsCount) || 5));

		setIsDetectingHighlights(true);
		setErrorMessage("");
		try {
			const endpoint = category === "sports" ? "/api/sports/analyze" : "/api/ai/highlights";
			const payload = category === "sports"
				? {
						filename: targetFile,
						targetMode,
						shortsCount: targetCount,
						clipDuration: targetMode === "short" ? 32 : 40,
					}
				: {
						filename: targetFile,
						targetMode,
						shortsCount: targetCount,
						videoTitle: optTitle || videoTitle,
					};
			const res = await fetch(endpoint, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = await res.json();
			if (data.success && Array.isArray(data.clips)) {
				setHighlightClips(data.clips);
				setHighlightDetectSource(data.source || "");
				setDetectedCharacters([]);
				// Clear previous generated voice/script so next Create Video matches new highlights
				setCurrentScript("");
				setVoiceoverFileName(null);
			} else if (data.error) {
				setErrorMessage(data.error);
			}
		} catch (err) {
			console.error("Highlight detection error:", err);
			setErrorMessage(err.message || "Failed to detect highlights");
		} finally {
			setIsDetectingHighlights(false);
		}
	};

	// Auto-populate captions whenever Caption is ON in Auto mode and segments are empty (disabled for magic, long, and sports initial load)
	useEffect(() => {
		if (category !== "magic" && category !== "long" && category !== "sports" && videoFilename && autoCaption.enabled && autoCaption.mode !== "manual" && autoCaption.segments.length === 0) {
			handleGenerateAutoCaptions();
		}
	}, [videoFilename, category, autoCaption.enabled, autoCaption.mode]);

	// Batch / Bulk Video Upload Handler
	const handleBatchUpload = (files) => {
		if (!files || files.length === 0) return;
		const newItems = Array.from(files).map((f) => ({
			id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
			file: f,
			name: f.name,
			status: "waiting", // 'waiting', 'uploading', 'processing', 'done', 'error'
			error: null,
			url: null,
		}));
		setBatchQueue((prev) => [...prev, ...newItems]);
	};

	const handleRemoveBatchItem = (id) => {
		setBatchQueue((prev) => prev.filter((item) => item.id !== id));
	};

	const handleClearBatchQueue = () => {
		setBatchQueue([]);
	};

	// Helper: Shift & clamp TTS segments into play window [offsetSec, offsetSec + clipPlayDur] matching FFmpeg tempo
	const alignClipCaptionSegments = (rawSegs, clipPlayDur, voiceDur, offsetSec = 0) => {
		if (!Array.isArray(rawSegs) || rawSegs.length === 0) return [];
		const desiredSpan = Math.max(0.5, clipPlayDur * 0.97);
		let playedSpeechDur = voiceDur || clipPlayDur;
		if (voiceDur > desiredSpan) {
			const tempo = Math.min(1.42, voiceDur / desiredSpan);
			playedSpeechDur = voiceDur / tempo;
		} else if (voiceDur > 0 && voiceDur < clipPlayDur * 0.90) {
			const tempo = Math.max(0.84, voiceDur / desiredSpan);
			playedSpeechDur = voiceDur / tempo;
		}
		const timeScale = voiceDur > 0 ? playedSpeechDur / voiceDur : 1;
		return rawSegs.map((seg) => {
			const s = offsetSec + Math.max(0, (Number(seg.start) || 0) * timeScale);
			const e = Math.min(
				offsetSec + clipPlayDur - 0.05,
				Math.max(s + 0.15, offsetSec + (Number(seg.end) || 0.5) * timeScale)
			);
			return {
				...seg,
				start: Number(s.toFixed(2)),
				end: Number(e.toFixed(2)),
			};
		});
	};

	// Helper: Synthesize TTS (scene-synced timeline, multi-character lines, OR single narrator)
	const ensureFullSpanVoice = async ({ text, lines = null, scenes = null, targetPlayDur, savedElevenKey, rate }) => {
		const isBn = selectedVoice.startsWith("bn-");
		const effSpeed = Math.max(1.02, Math.min(2.0, Number(videoSpeed) || 1.06));

		// Scene-by-scene locked synthesis: keeps silent scenes voiceless and syncs active scenes cleanly to videoSpeed > 1.0x
		if (Array.isArray(scenes) && scenes.length > 0) {
			const r = await fetch("/api/ai/tts", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					scenes,
					videoSpeed: effSpeed,
					language: isBn ? "bn" : "en",
					provider: voiceProvider,
					voice: selectedVoice,
					voiceId: selectedVoice,
					apiKey: savedElevenKey || undefined,
					rate: rate ?? voiceRate,
				}),
			});
			const sData = await r.json();
			if (!sData?.success) {
				return { success: false, text };
			}
			return {
				success: true,
				fileName: sData.fileName || null,
				noVoiceNeeded: Boolean(sData.noVoiceNeeded),
				duration: Number(sData.duration) || targetPlayDur,
				segments: sData.segments || [],
				srt: sData.srt || "",
				text: sData.text ?? text,
			};
		}

		const isDialogue = Array.isArray(lines) && lines.length > 0;
		const synthOnce = async ({ txt, dialogueLines }) => {
			const payload =
				Array.isArray(dialogueLines) && dialogueLines.length > 0
					? {
						lines: dialogueLines,
						language: isBn ? "bn" : "en",
						provider: voiceProvider,
						voice: selectedVoice,
						voiceId: selectedVoice,
						apiKey: savedElevenKey || undefined,
						rate: rate ?? voiceRate,
					}
					: {
						text: txt,
						provider: voiceProvider,
						voice: selectedVoice,
						voiceId: selectedVoice,
						apiKey: savedElevenKey || undefined,
						rate: rate ?? voiceRate,
					};
			const r = await fetch("/api/ai/tts", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			return r.json();
		};

		let workingLines = isDialogue ? lines.map((l) => ({ ...l })) : null;
		let finalText = text;
		let ttsData = await synthOnce({ txt: finalText, dialogueLines: workingLines });
		if (!ttsData?.success || !ttsData.fileName) {
			return { success: false, text: finalText };
		}

		const actualDur = Number(ttsData.duration) || 0;
		if (!isDialogue && actualDur > 0 && targetPlayDur >= 5 && actualDur < targetPlayDur * 0.72) {
			const missingSec = Math.max(2, targetPlayDur * 0.90 - actualDur);
			const wps = isBn ? 1.85 : 2.3;
			const neededWords = Math.round(missingSec * wps);
			const fillers = isBn
				? [
					"দৃশ্যটির প্রতিটি মুহূর্তেই যেন বাড়তে থাকে চরম উত্তেজনা ও কৌতূহল।",
					"দেখুন কীভাবে পুরো ঘটনাটি এক নতুন নাটকীয় মোড়ের দিকে এগিয়ে যাচ্ছে।",
					"ক্যামেরার প্রতিটি ফ্রেম ধরে এগোলে এই পরিবর্তনের আসল ছন্দ বোঝা যায়।",
					"শেষ সেকেন্ড পর্যন্ত নজর রাখুন, কারণ সামনেই অপেক্ষা করছে আসল সমাপ্তি!",
				]
				: [
					"Every single moment keeps building up clear visual momentum toward the finish.",
					"Watch closely as the transition reveals the most striking detail of the scene.",
					"Notice how every camera shift guides your attention cleanly through the action.",
					"Stay tuned right until the final frame to experience the complete sequence.",
				];
			let added = 0;
			for (const line of fillers) {
				if (added >= neededWords) break;
				if (finalText.includes(line)) continue;
				finalText = `${finalText} ${line}`.trim();
				added += line.split(/\s+/).filter(Boolean).length;
			}
			if (added > 0) {
				const retryData = await synthOnce({ txt: finalText, dialogueLines: null });
				if (retryData?.success && retryData.fileName) {
					ttsData = retryData;
				}
			}
		}

		return {
			success: true,
			fileName: ttsData.fileName,
			duration: Number(ttsData.duration) || targetPlayDur,
			segments: ttsData.segments || [],
			srt: ttsData.srt || "",
			text: finalText,
		};
	};

	// Process all videos in the batch queue sequentially
	const handleProcessBatch = async () => {
		if (batchQueue.length === 0 || isBatchProcessing) return;
		setIsBatchProcessing(true);

		for (let i = 0; i < batchQueue.length; i++) {
			const item = batchQueue[i];
			if (item.status === "done") continue;

			// Update item status to uploading
			setBatchQueue((prev) =>
				prev.map((it) => (it.id === item.id ? { ...it, status: "uploading" } : it))
			);

			try {
				// 1. Upload video
				const formData = new FormData();
				formData.append("file", item.file);
				const upRes = await fetch("/api/upload", { method: "POST", body: formData });
				const upData = await upRes.json();
				if (!upData.success) throw new Error(upData.error || "Upload failed");

				const bFilename = upData.filename;
				const bDuration = upData.metadata?.duration || 30;

				// Update item status to processing
				setBatchQueue((prev) =>
					prev.map((it) => (it.id === item.id ? { ...it, status: "processing" } : it))
				);

				// 2. Generate Vision script & 3. Synthesize voice (Skipped in Magic mode)
				let bScript = "";
				let bVoiceFile = null;
				let bCaptions = null;

				if (category !== "magic" && voiceoverEnabled) {
					let bLines = null;
					let bScenes = null;
					const batchSpeed = Math.max(1.02, Number(videoSpeed) || 1.06);
					try {
						const sRes = await fetch("/api/ai/script", {
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify({
								voiceMode: autoClipVoiceMode,
								narratorVoice: selectedVoice,
								prompt: item.name,
								language: selectedVoice.startsWith("bn-") ? "bn" : "en",
								provider: "auto",
								videoTitle: item.name,
								videoFilename: bFilename,
								videoType,
								duration: bDuration,
								videoSpeed: batchSpeed,
								trimStart: 0,
								trimEnd: bDuration,
							}),
						});
						const sData = await sRes.json();
						bScript = sData.script || "";
						if (autoClipVoiceMode === "dialogue" && Array.isArray(sData.scripts) && sData.scripts.length > 0) {
							bScenes = sData.scripts;
						}
						if (autoClipVoiceMode === "dialogue" && Array.isArray(sData.lines) && sData.lines.length > 0) {
							bLines = sData.lines;
						}
					} catch {}

					if (!bScript && !bScenes) {
						bScript = selectedVoice.startsWith("bn-")
							? "ভিডিওটির ক্লাইম্যাক্স মুহূর্ত লক্ষ্য করুন, যা ঘটবে তা সত্যিই অবিশ্বাস্য!"
							: "Watch closely right now! You won't believe what happens next in this scene!";
					}

					try {
						const savedKey = typeof window !== "undefined" ? localStorage.getItem("studio_elevenlabs_key") : "";
						const ttsOut = await ensureFullSpanVoice({
							text: bScript,
							lines: bLines,
							scenes: bScenes,
							targetPlayDur: bDuration / batchSpeed,
							savedElevenKey: savedKey || undefined,
							rate: voiceRate,
						});
						if (ttsOut.success && ttsOut.fileName) {
							bVoiceFile = ttsOut.fileName;
							if (autoCaption.enabled && autoCaption.mode !== "manual") {
								const synced = bScenes
									? (ttsOut.segments || [])
									: alignClipCaptionSegments(ttsOut.segments, bDuration / batchSpeed, ttsOut.duration, 0);
								if (synced.length > 0) {
									bCaptions = {
										enabled: true,
										segments: synced,
										style: autoCaption.style || "viral_yellow",
									};
								}
							}
						}
					} catch {}
				} else if (category !== "magic" && autoCaption.enabled && autoCaption.mode === "manual") {
					bCaptions = {
						enabled: true,
						segments: autoCaption.segments || [],
						style: autoCaption.style || "viral_yellow",
					};
				}

				// 4. Render with FFmpeg
				const isMagic = category === "magic";
				const batchEffSpeed = isMagic ? 1.0 : Math.max(1.02, Number(videoSpeed) || 1.06);
				const procRes = await fetch("/api/process", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						filename: bFilename,
						videoType,
						aspectRatio,
						resolution,
						trim: { enabled: false, start: 0, end: bDuration },
						autoCaption: bCaptions || { enabled: false, segments: [] },
						mirror: isMagic ? false : mirror,
						blackBgLayer: isMagic ? false : blackBgLayer,
						videoScale: Number(videoScale) || 100,
						videoPosition: videoPosition || { x: 0, y: 0 },
						bottomMedia,
						applyZoom: isMagic ? false : applyZoom,
						seamlessCut25s: isMagic ? false : (editMode === "auto" ? true : Boolean(seamlessCut25s)),
						colorFilter: isMagic ? "none" : colorFilter,
						brightness: isMagic ? 0.0 : brightness,
						contrast: isMagic ? 1.0 : contrast,
						saturation: isMagic ? 1.0 : saturation,
						speedShift: !isMagic,
						videoSpeed: batchEffSpeed,
						muteOriginalAudio: Boolean(muteOriginalAudio),
						originalAudioVolume: muteOriginalAudio ? 0.0 : (Number(originalAudioVolume) || 1.0),
						applyAudioEqualizer: isMagic ? false : true,
						stereoDelay: isMagic ? 0 : 20,
						bgmEnabled: Boolean(bgmEnabled),
						bgmTrackName: bgmTrackName || (isMagic ? "bg2.mp4" : "bg3.mp4"),
						bgmVolume: isMagic ? (Number(bgmVolume) || 0.08) : 0.12,
						metadataClean: isMagic ? false : true,
						voiceoverEnabled: Boolean(bVoiceFile),
						voiceoverFileName: bVoiceFile,
						voiceoverVolume: 1.4,
						fps: exportFps,
						magicOutro: {
							enabled: isMagic && magicOutroEnabled,
							clipFilename: magicClipFilename || "default_magic_outro.mp4",
						},
						ctaOverlays: {
							enabled: isMagic && ctaOverlaysEnabled,
							showSubscribe: true,
							showLike: true,
							showShare: true,
							startBeforeEnd: 7,
						},
					}),
				});
				const procData = await procRes.json();
				if (!procData.success) throw new Error(procData.error || "Rendering failed");

				setBatchQueue((prev) =>
					prev.map((it) =>
						it.id === item.id ? { ...it, status: "done", url: procData.url, filename: procData.filename } : it
					)
				);
			} catch (err) {
				setBatchQueue((prev) =>
					prev.map((it) => (it.id === item.id ? { ...it, status: "error", error: err.message } : it))
				);
			}
		}

		setIsBatchProcessing(false);
		setCreateToast({
			filename: `Batch finished (${batchQueue.length} videos)`,
			category,
		});
		setTimeout(() => {
			setCreateToast(null);
		}, 6000);
	};

	// Upload Videos / Images into Left Import Bin (Sports auto-selects 1st video & extracts best moments immediately)
	const handleFileUpload = async (fileOrFiles) => {
		if (!fileOrFiles) return;
		const files = fileOrFiles instanceof File ? [fileOrFiles] : Array.from(fileOrFiles);
		if (files.length === 0) return;

		setIsUploading(true);
		setErrorMessage("");

		try {
			const uploaded = await uploadMultipleAssets(files);
			if (uploaded.length === 0) return;
			setMediaItems((prev) => [...prev, ...uploaded]);
			if (category === "sports" && timelineClips.length === 0 && uploaded[0]?.type === "video") {
				handleAddClipToTimeline(uploaded[0]);
			}
		} catch (err) {
			setErrorMessage(err.message);
		} finally {
			setIsUploading(false);
		}
	};

	// Delete / Clear All Videos & Media Bin Handler
	const handleDeleteVideo = async () => {
		for (const item of mediaItems) {
			if (item.filename && !item.filename.startsWith("sample_")) {
				fetch(`/api/upload?filename=${encodeURIComponent(item.filename)}`, { method: "DELETE" }).catch(() => {});
			}
		}
		if (mediaItems.length === 0 && videoFilename && !videoFilename.startsWith("sample_")) {
			fetch(`/api/upload?filename=${encodeURIComponent(videoFilename)}`, { method: "DELETE" }).catch(() => {});
		}
		setMediaItems([]);
		setTimelineClips([]);
		setVideoFilename(null);
		setVideoUrl(null);
		setVideoTitle("");
		setDuration(0);
		setProcessedVideoUrl(null);
		setProcessedFilename(null);
		setExportResult(null);
		setShortResults([]);
		setPreviewMode("raw");
		setVoiceoverFileName(null);
		setVoiceoverEnabled(false);
		setAutoTrim40s(false);
		setTrimStart(0);
		setTrimEnd(0);
		setCliffhangerHook({ enabled: false, start: 0, end: 0, text: "WAIT FOR IT... 🔥" });
		setHighlightClips([]);
		setHighlightDetectSource("");
		setDetectedCharacters([]);
		setShortResults([]);
		setCurrentTime(0);
		setSeekTime(null);
		setVideoScale(100);
		setVideoPosition({ x: 0, y: 0 });
	};

	// Clear Rendered Output Handler
	const handleDeleteRendered = () => {
		setProcessedVideoUrl(null);
		setProcessedFilename(null);
		setExportResult(null);
		setShortResults([]);
		setPreviewMode("raw");
		setVoiceoverFileName(null);
	};

	// Quick Load Sample Video
	const handleLoadSample = () => {
		const sampleItem = {
			id: `sample_${Date.now()}`,
			filename: "sample_crash.mp4",
			url: "/uploads/sample_crash.mp4",
			title: "Rustic wooden... (Sample)",
			type: "video",
			duration: 36.22,
			hasAudio: true,
		};
		const clipItem = createCanvasLayerItem(sampleItem, 0);
		setMediaItems((prev) => [sampleItem, ...prev.filter((m) => m.filename !== "sample_crash.mp4")]);
		setTimelineClips([clipItem]);
		syncPrimaryFromClips([clipItem]);
		setSelectedLayerId(clipItem.clipId);
		setExportResult(null);
		setProcessedVideoUrl(null);
		setProcessedFilename(null);
		setPreviewMode("raw");
		setVideoScale(100);
		setVideoPosition({ x: 0, y: 0 });
		if (category === "long" || category === "sports") {
			setHighlightClips([]);
			setHighlightDetectSource("");
			setDetectedCharacters([]);
			setShortResults([]);
			handleDetectHighlights("sample_crash.mp4", aspectRatio === "9:16" ? "short" : "long", "Rustic wooden... (Sample)");
		}
	};

	// 1. Dedicated Direct AI Voice & Captions Generator
	const handleGenerateVoice = async () => {
		if (!videoFilename) {
			alert("Please import or select a video first!");
			return;
		}

		setIsGeneratingVoice(true);
		setErrorMessage("");
		const activeHighlights =
			category === "long"
				? highlightClips.filter((c) => c.enabled && Number(c.end) > Number(c.start) + 0.5)
				: null;

		try {
			const isPerClipAuto = category === "long" && activeHighlights && activeHighlights.length > 0;
			let script = "";
			let dialogueLines = null;
			let dialogueScenes = null;
			const scriptRes = await fetch("/api/ai/script", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					perClip: isPerClipAuto,
					voiceMode: category === "magic" ? "narrator" : autoClipVoiceMode,
					narratorVoice: selectedVoice,
					prompt: videoTitle || (selectedVoice.startsWith("bn-") ? "ভিডিওটির ড্রামাটিক ক্লাইম্যাক্স ও ধারাভাষ্য" : "Dramatic viral commentary of this scene"),
					language: selectedVoice.startsWith("bn-") ? "bn" : "en",
					provider: "auto",
					videoTitle,
					videoFilename,
					videoType: category === "long" ? (aspectRatio === "9:16" ? "shorts" : "long") : videoType,
					duration: duration || 36,
					videoSpeed,
					trimStart: autoTrim40s ? trimStart : 0,
					trimEnd: autoTrim40s ? trimEnd : 0,
					cliffhangerHook: cliffhangerHook.enabled ? cliffhangerHook : null,
					highlightClips: activeHighlights?.length ? activeHighlights : null,
				}),
			});
			const scriptData = await scriptRes.json();
			script = scriptData.script || "";
			if (Array.isArray(scriptData.characters)) {
				setDetectedCharacters(scriptData.characters);
			}
			if (autoClipVoiceMode === "dialogue" && Array.isArray(scriptData.scripts) && scriptData.scripts.length > 0) {
				dialogueScenes = scriptData.scripts;
			}
			if (autoClipVoiceMode === "dialogue" && Array.isArray(scriptData.lines) && scriptData.lines.length > 0) {
				dialogueLines = scriptData.lines;
			}
			if (Array.isArray(scriptData.scripts)) {
				setHighlightClips((prev) =>
					prev.map((c) => {
						const matched = scriptData.scripts.find((sc) => sc.id === c.id) || null;
						return matched ? { ...c, hasVoice: matched.hasVoice !== false, lines: matched.lines || [], script: matched.script } : c;
					})
				);
				if (autoClipVoiceMode === "dialogue" && !dialogueLines) {
					const merged = scriptData.scripts.flatMap((sc) => (Array.isArray(sc.lines) ? sc.lines : []));
					if (merged.length > 0) dialogueLines = merged;
				}
			}

			if (!script && !dialogueScenes) {
				script = selectedVoice.startsWith("bn-")
					? "এই ভিডিওটির শেষ পর্যন্ত দেখুন, যা ঘটবে তা কল্পনার বাইরে!"
					: "Wait until you see what happens next in this incredible video! Watch closely right now!";
			}

			setCurrentScript(script);

			const savedElevenKey = typeof window !== "undefined" ? localStorage.getItem("studio_elevenlabs_key") : "";
			const activeDurSpan =
				category === "long" && activeHighlights?.length
					? activeHighlights.reduce((s, c) => s + Math.max(0, Number(c.end) - Number(c.start)), 0)
					: (autoTrim40s && trimEnd > trimStart ? trimEnd - trimStart : duration || 36);
			const targetPlayDur = Math.max(2, activeDurSpan / Math.max(0.5, Number(videoSpeed) || 1.06));
			const ttsData = await ensureFullSpanVoice({
				text: script,
				lines: dialogueLines,
				scenes: dialogueScenes,
				targetPlayDur,
				savedElevenKey: savedElevenKey || undefined,
				rate: voiceRate,
			});
			if (ttsData.success && (ttsData.fileName || ttsData.noVoiceNeeded)) {
				setCurrentScript(ttsData.text || "");
				setVoiceoverFileName(ttsData.fileName || null);
				if (ttsData.fileName) setVoiceoverEnabled(true);

				if (autoCaption.enabled && autoCaption.mode !== "manual" && ttsData.fileName) {
					const syncedSegs = ttsData.sceneSynced
						? (ttsData.segments || [])
						: alignClipCaptionSegments(ttsData.segments, targetPlayDur, ttsData.duration, 0);
					if (syncedSegs.length > 0) {
						setAutoCaption(prev => ({
							...prev,
							enabled: true,
							segments: syncedSegs,
							srt: ttsData.srt,
						}));
					}
				}

				// Play a single tracked voice sample (stops any old sample so audio never doubles/repeats)
				stopSampleVoiceAudio();
				try {
					const audio = new Audio(`/voiceovers/${ttsData.fileName}`);
					audio.volume = 1.0;
					previewVoiceAudioRef.current = audio;
					audio.onended = () => {
						if (previewVoiceAudioRef.current === audio) previewVoiceAudioRef.current = null;
					};
					audio.play().catch(() => {});
				} catch {}
			} else {
				alert(ttsData.error || "Failed to synthesize voiceover");
			}
		} catch (err) {
			console.error("Generate voice error:", err);
			alert(err.message || "Voice generation error");
		} finally {
			setIsGeneratingVoice(false);
		}
	};

	// Helper: Build base FFmpeg /api/process payload
	const buildProcessRequestBody = ({
		isMagic,
		clips,
		singleVoiceFile,
		captionObj,
		targetAspect,
		targetType,
	}) => ({
		filename: videoFilename,
		outputSubfolder: category === "sports" ? "Sports" : "",
		videoType: targetType || videoType,
		aspectRatio: targetAspect || aspectRatio,
		resolution,
		trim: {
			enabled: autoTrim40s,
			start: trimStart,
			end: trimEnd,
		},
		cliffhangerHook,
		highlightClips: clips || [],
		canvasComposeMode,
		timelineClips: timelineClips.length > 0 ? timelineClips : [],
		autoCaption: isMagic ? { enabled: false, segments: [] } : captionObj,
		mirror: isMagic ? false : mirror,
		blackBgLayer: isMagic ? false : blackBgLayer,
		videoScale: Number(videoScale) || 100,
		videoPosition: videoPosition || { x: 0, y: 0 },
		bottomMedia,
		applyZoom: isMagic ? false : applyZoom,
		seamlessCut25s: isMagic ? false : editMode === "auto" ? true : Boolean(seamlessCut25s),
		colorFilter: isMagic ? "none" : colorFilter,
		brightness: isMagic ? 0.0 : brightness,
		contrast: isMagic ? 1.0 : contrast,
		saturation: isMagic ? 1.0 : saturation,
		speedShift: isMagic ? false : true,
		videoSpeed: isMagic ? 1.0 : videoSpeed,
		muteOriginalAudio: Boolean(muteOriginalAudio),
		originalAudioVolume: muteOriginalAudio ? 0.0 : Number(originalAudioVolume) || 1.0,
		applyAudioEqualizer: isMagic ? false : true,
		stereoDelay: isMagic ? 0 : 20,
		bgmEnabled: Boolean(bgmEnabled),
		bgmTrackName: bgmTrackName || (isMagic ? "bg2.mp4" : "bg3.mp4"),
		bgmVolume: isMagic ? Number(bgmVolume) || 0.08 : 0.12,
		metadataClean: isMagic ? false : true,
		voiceoverEnabled: Boolean(singleVoiceFile || clips?.some((c) => c.voiceoverFileName)),
		voiceoverFileName: singleVoiceFile || null,
		voiceoverVolume: voiceoverVolume || 1.4,
		fps: exportFps,
		magicOutro: {
			enabled: isMagic && magicOutroEnabled,
			clipFilename: magicClipFilename || "default_magic_outro.mp4",
		},
		ctaOverlays: {
			enabled: isMagic && ctaOverlaysEnabled,
			showSubscribe: true,
			showLike: true,
			showShare: true,
			startBeforeEnd: 7,
		},
		textOverlay,
		showTextOverlay,
		textPosition,
		textScale,
		stickerOverlay,
		showStickerOverlay,
		stickerPosition,
		stickerScale,
	});

	// 2. Create Anti-Copyright Video via FFmpeg
	const handleCreateVideo = async (options = {}) => {
		if (!videoFilename) {
			alert("Please import or select a video first!");
			return;
		}
		stopSampleVoiceAudio();

		setIsCreatingVideo(true);
		setErrorMessage("");
		setShortResults([]);

		try {
			const isMagic = category === "magic";
			const isSports = category === "sports";

			// === SPORTS YOLOv8 + OpenCV TRACKER PIPELINE (when single match video without multi-layer/image composition) ===
			if (isSports && !(timelineClips.length > 1 || timelineClips[0]?.type === "image")) {
				const enabledSports = highlightClips.filter((c) => c.enabled && Number(c.end) > Number(c.start) + 1);
				const targetSportsClips =
					enabledSports.length > 0
						? enabledSports
						: [
								{
									id: "sport_1",
									label: "⚽ গোল ও হাইলাইট",
									start: 0,
									end: Math.min(duration || 32, 32),
									hasGoal: false,
								},
							];
				const createdSports = [];
				for (let i = 0; i < targetSportsClips.length; i++) {
					const clip = targetSportsClips[i];
					setCreatingStatus(
						`(${i + 1}/${targetSportsClips.length}) YOLOv8 + OpenCV বল ট্র্যাকিং${clip.hasGoal ? " ও গোল স্লো-মো রিপ্লে" : ""} তৈরি হচ্ছে...`,
					);
					let clipVoiceFile = null;
					let captionObj = { enabled: false, segments: [] };
					if (voiceoverEnabled) {
						try {
							const playDur = Math.max(1, (Number(clip.end) - Number(clip.start)) / Math.max(1.0, Number(videoSpeed) || 1.06));
							const sRes = await fetch("/api/ai/script", {
								method: "POST",
								headers: { "Content-Type": "application/json" },
								body: JSON.stringify({
									perClip: false,
									voiceMode: "narrator",
									narratorVoice: selectedVoice,
									language: selectedVoice.startsWith("bn-") ? "bn" : "en",
									prompt: clip.hasGoal
										? `Thrilling football commentary celebrating a GOAL! (${clip.label})`
										: `Exciting live football match commentary (${clip.label})`,
									videoTitle: clip.label || videoTitle,
									videoFilename,
									duration: playDur,
									videoSpeed: Math.max(1.0, Number(videoSpeed) || 1.06),
								}),
							});
							const sData = await sRes.json();
							const scriptTxt = sData?.script || (clip.hasGoal ? "GOOOAAAL!! What an unbelievable finish into the net!" : "Incredible pace down the pitch right now!");
							const ttsRes = await fetch("/api/ai/tts", {
								method: "POST",
								headers: { "Content-Type": "application/json" },
								body: JSON.stringify({
									text: scriptTxt,
									voiceId: selectedVoice,
									language: selectedVoice.startsWith("bn-") ? "bn" : "en",
									provider: voiceProvider,
									rate: voiceRate,
								}),
							});
							const ttsData = await ttsRes.json();
							if (ttsData?.success && ttsData.fileName) {
								clipVoiceFile = ttsData.fileName;
								if (autoCaption.enabled && autoCaption.mode !== "manual") {
									const syncedSegs = alignClipCaptionSegments(ttsData.segments, playDur, ttsData.duration, 0);
									captionObj = { ...autoCaption, enabled: Boolean(syncedSegs.length > 0), segments: syncedSegs };
								}
							}
						} catch (spVErr) {
							console.warn("Sports clip voice warning:", spVErr);
						}
					} else if (autoCaption.enabled && autoCaption.mode === "manual") {
						captionObj = { ...autoCaption, enabled: Boolean(autoCaption.segments?.length > 0) };
					}

					const spRes = await fetch("/api/sports/process", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							filename: videoFilename,
							clip,
							aspectRatio,
							resolution,
							goalReplayEnabled: Boolean(clip.hasGoal),
							trackStride: 3,
							videoScale: Number(videoScale) || 100,
							videoPosition: videoPosition || { x: 0, y: 0 },
							bottomMedia,
							blackBgLayer,
							seamlessCut25s: editMode === "auto" ? true : Boolean(seamlessCut25s),
							colorFilter,
							brightness,
							contrast,
							saturation,
							videoSpeed: Math.max(1.0, Number(videoSpeed) || 1.06),
							muteOriginalAudio: Boolean(muteOriginalAudio),
							originalAudioVolume: muteOriginalAudio ? 0.0 : (Number(originalAudioVolume) || 1.0),
							bgmEnabled: Boolean(bgmEnabled),
							bgmTrackName: bgmTrackName || "bg3.mp4",
							bgmVolume: clipVoiceFile ? 0.12 : (Number(bgmVolume) || 0.15),
							metadataClean: true,
							voiceoverEnabled: Boolean(clipVoiceFile),
							voiceoverFileName: clipVoiceFile,
							voiceoverVolume: voiceoverVolume || 1.4,
							autoCaption: captionObj,
							fps: exportFps,
							textOverlay,
							showTextOverlay,
							textPosition,
							textScale,
							stickerOverlay,
							showStickerOverlay,
							stickerPosition,
							stickerScale,
						}),
					});
					const spData = await spRes.json();
					if (spData.success) {
						createdSports.push({
							id: clip.id || `sp_${i}`,
							label: clip.label || `Highlight #${i + 1}`,
							hasGoal: Boolean(clip.hasGoal),
							duration: Number(spData.duration || (Number(clip.end) - Number(clip.start)) || 32),
							filename: spData.filename,
							url: spData.url,
							localDocPath: spData.localDocPath,
						});
					} else {
						setErrorMessage(spData.error || "Sports processing failed");
					}
				}
				if (createdSports.length > 0) {
					setShortResults(createdSports);
					setProcessedVideoUrl(createdSports[0].url);
					setProcessedFilename(createdSports[0].filename);
					setPreviewMode("copyright_free");
					setExportResult(null);
					// Automatically trigger browser downloads alongside saving into Documents/Studio/Sports
					createdSports.forEach((spItem, dIdx) => {
						setTimeout(() => {
							try {
								const link = document.createElement("a");
								link.href = spItem.url;
								link.download = spItem.filename || `Sports_${dIdx + 1}.mp4`;
								document.body.appendChild(link);
								link.click();
								document.body.removeChild(link);
							} catch {}
						}, dIdx * 320);
					});
					setCreatingStatus(`✓ ${createdSports.length}টি Sports ভিডিও Documents/Studio/Sports-এ সেভ ও অটো-ডাউনলোড হয়েছে!`);
					setCreateToast({
						filename: createdSports.length > 1 ? `${createdSports.length} Sports Videos Ready` : createdSports[0].filename,
						localDocPath: createdSports[0].localDocPath,
						category,
					});
					setTimeout(() => {
						setCreateToast((prev) => (prev?.category === category ? null : prev));
					}, 6000);
					return { ...createdSports[0], shortResults: createdSports };
				}
				return null;
			}

			const activeHighlights =
				category === "long"
					? highlightClips.filter((c) => c.enabled && Number(c.end) > Number(c.start) + 0.5)
					: [];

			// === AUTO CLIPPER ('long' category) WITH PER-CLIP (CLIP + VOICE) PIPELINE ===
			if (category === "long" && activeHighlights.length > 0) {
				const isShortBatchMode = aspectRatio === "9:16";
				const speedFactor = Math.max(1.02, Math.min(2.0, Number(videoSpeed) || 1.06));
				const savedElevenKey = typeof window !== "undefined" ? localStorage.getItem("studio_elevenlabs_key") : "";

				const clipsWithVoices = [];
				let cumulativeOffset = 0;
				const combinedCaptions = [];

				if (voiceoverEnabled) {
					setCreatingStatus(
						isShortBatchMode
							? `1/3 ${autoClipVoiceMode === "dialogue" ? "Detecting speaking characters & writing Short dialogues" : "Writing standalone Short scripts"} for ${activeHighlights.length} clips...`
							: `1/3 ${autoClipVoiceMode === "dialogue" ? "Detecting speaking characters & writing connected dialogues" : "Writing connected per-clip scripts"} for ${activeHighlights.length} parts...`
					);

					let perClipScripts = [];
					try {
						const scriptRes = await fetch("/api/ai/script", {
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify({
								perClip: true,
								voiceMode: autoClipVoiceMode,
								narratorVoice: selectedVoice,
								prompt: videoTitle || "Dramatic scene",
								language: selectedVoice.startsWith("bn-") ? "bn" : "en",
								provider: "auto",
								videoTitle,
								videoFilename,
								videoType: isShortBatchMode ? "shorts" : "long",
								videoSpeed: speedFactor,
								highlightClips: activeHighlights,
							}),
						});
						const scriptData = await scriptRes.json();
						if (scriptData.success && Array.isArray(scriptData.scripts)) {
							perClipScripts = scriptData.scripts;
							if (Array.isArray(scriptData.characters)) {
								setDetectedCharacters(scriptData.characters);
							}
							setHighlightClips((prev) =>
								prev.map((c) => {
									const matched = scriptData.scripts.find((sc) => sc.id === c.id) || null;
									return matched ? { ...c, hasVoice: matched.hasVoice !== false, lines: matched.lines || [], script: matched.script } : c;
								})
							);
						}
					} catch (sErr) {
						console.warn("Per-clip script error:", sErr);
					}

					const fullCombinedScript = perClipScripts
						.map((s) => (s.script || "").trim())
						.filter(Boolean)
						.join(autoClipVoiceMode === "dialogue" ? "\n\n" : " ");
					if (fullCombinedScript) setCurrentScript(fullCombinedScript);

					for (let i = 0; i < activeHighlights.length; i++) {
						const clip = activeHighlights[i];
						const clipPlayDur = Math.max(1.0, (Number(clip.end) - Number(clip.start)) / speedFactor);
						const scObj = perClipScripts[i];
						const clipIsSilent = scObj && (scObj.hasVoice === false || (autoClipVoiceMode === "dialogue" && (!Array.isArray(scObj.lines) || scObj.lines.length === 0)));

						if (clipIsSilent) {
							setCreatingStatus(`2/3 Clip ${i + 1}/${activeHighlights.length} is silent (skipping voice)...`);
							if (!isShortBatchMode) cumulativeOffset += clipPlayDur;
							clipsWithVoices.push({
								...clip,
								playDuration: clipPlayDur,
								voiceoverFileName: null,
								script: "",
								segments: [],
							});
							continue;
						}

						const clipLines =
							autoClipVoiceMode === "dialogue" && Array.isArray(scObj?.lines) && scObj.lines.length > 0
								? scObj.lines
								: null;
						const clipText =
							scObj?.script ||
							(selectedVoice.startsWith("bn-")
								? "দেখুন এই মুহূর্তে কী অসাধারণ এক দৃশ্য ঘটে যাচ্ছে!"
								: "Watch closely what happens right here in this incredible moment!");

						setCreatingStatus(
							clipLines
								? `2/3 Scene-syncing character voice ${i + 1}/${activeHighlights.length}...`
								: `2/3 Creating voiceover ${i + 1}/${activeHighlights.length}...`
						);

						let ttsFile = null;
						let ttsDur = clipPlayDur;
						let rawSegs = [];
						try {
							const ttsData = clipLines
								? await ensureFullSpanVoice({
									text: clipText,
									scenes: [{
										start: clip.start,
										end: clip.end,
										playDuration: clipPlayDur,
										hasVoice: true,
										lines: clipLines,
									}],
									targetPlayDur: clipPlayDur,
									savedElevenKey: savedElevenKey || undefined,
									rate: voiceRate,
								})
								: await ensureFullSpanVoice({
									text: clipText,
									targetPlayDur: clipPlayDur,
									savedElevenKey: savedElevenKey || undefined,
									rate: voiceRate,
								});
							if (ttsData.success && ttsData.fileName) {
								ttsFile = ttsData.fileName;
								ttsDur = Number(ttsData.duration) || clipPlayDur;
								rawSegs = ttsData.segments || [];
							}
						} catch (ttsErr) {
							console.warn(`Clip ${i + 1} TTS error:`, ttsErr);
						}

						const syncedSegsForClip = alignClipCaptionSegments(
							rawSegs,
							clipPlayDur,
							ttsDur,
							isShortBatchMode ? 0 : cumulativeOffset
						);
						if (!isShortBatchMode) {
							combinedCaptions.push(...syncedSegsForClip);
							cumulativeOffset += clipPlayDur;
						}

						clipsWithVoices.push({
							...clip,
							playDuration: clipPlayDur,
							voiceoverFileName: ttsFile,
							script: clipText,
							segments: syncedSegsForClip,
						});
					}
				} else {
					// AI Voice is turned OFF by user: render clips cleanly without AI voiceover
					for (let i = 0; i < activeHighlights.length; i++) {
						const clip = activeHighlights[i];
						const clipPlayDur = Math.max(1.0, (Number(clip.end) - Number(clip.start)) / speedFactor);
						clipsWithVoices.push({
							...clip,
							playDuration: clipPlayDur,
							voiceoverFileName: null,
							script: "",
							segments: [],
						});
					}
				}

				// Branch 1: SHORT MODE -> Render 3-5 separate 9:16 Short videos!
				if (isShortBatchMode) {
					const createdShorts = [];
					let lastData = null;

					for (let i = 0; i < clipsWithVoices.length; i++) {
						const item = clipsWithVoices[i];
						setCreatingStatus(`3/3 Rendering Short ${i + 1}/${clipsWithVoices.length} (${item.label || "Clip"})...`);

						const capForShort = autoCaption.enabled
							? autoCaption.mode === "manual"
								? { ...autoCaption, enabled: Boolean(autoCaption.segments?.length > 0), segments: autoCaption.segments || [] }
								: { ...autoCaption, enabled: Boolean(item.segments.length > 0), segments: item.segments }
							: { ...autoCaption, enabled: false, segments: [] };

						const procRes = await fetch("/api/process", {
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify(
								buildProcessRequestBody({
									isMagic: false,
									clips: [
										{
											start: item.start,
											end: item.end,
											voiceoverFileName: item.voiceoverFileName,
										},
									],
									singleVoiceFile: item.voiceoverFileName,
									captionObj: capForShort,
									targetAspect: "9:16",
									targetType: "shorts",
								})
							),
						});
						const procData = await procRes.json();
						if (procData.success) {
							lastData = procData;
							createdShorts.push({
								id: item.id || `short_${i}`,
								label: item.label || `Short #${i + 1}`,
								duration: Number(item.playDuration.toFixed(1)),
								filename: procData.filename,
								url: procData.url,
								localDocPath: procData.localDocPath,
							});
						}
					}

					if (createdShorts.length > 0 && lastData) {
						setShortResults(createdShorts);
						setProcessedVideoUrl(createdShorts[0].url);
						setProcessedFilename(createdShorts[0].filename);
						setPreviewMode("copyright_free");
						setExportResult(null);
						setCreatingStatus(`✓ ${createdShorts.length}টি Short ভিডিও তৈরি সম্পন্ন!`);
						setCreateToast({
							filename: `${createdShorts.length} Short Videos Ready`,
							localDocPath: createdShorts[0].localDocPath,
							category,
						});
						setTimeout(() => {
							setCreateToast((prev) => (prev?.category === category ? null : prev));
						}, 6000);
						return { ...lastData, shortResults: createdShorts };
					}
					setErrorMessage("Short video rendering failed");
					setCreatingStatus("");
					return null;
				}

				// Branch 2: LONG MODE -> Render 1 compiled 16:9 Long video with per-clip synced (Clip + Voice)
				setCreatingStatus("3/3 Stitching (Clip + Voice) parts into 1 Long Video...");
				const capForLong = autoCaption.enabled
					? autoCaption.mode === "manual"
						? { ...autoCaption, enabled: Boolean(autoCaption.segments?.length > 0), segments: autoCaption.segments || [] }
						: { ...autoCaption, enabled: Boolean(combinedCaptions.length > 0), segments: combinedCaptions }
					: { ...autoCaption, enabled: false, segments: [] };
				if (autoCaption.enabled && autoCaption.mode !== "manual" && combinedCaptions.length > 0) {
					setAutoCaption(capForLong);
				}

				const longRes = await fetch("/api/process", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(
						buildProcessRequestBody({
							isMagic: false,
							clips: clipsWithVoices.map((c) => ({
								start: c.start,
								end: c.end,
								voiceoverFileName: c.voiceoverFileName,
							})),
							singleVoiceFile: null,
							captionObj: capForLong,
							targetAspect: aspectRatio,
							targetType: "long",
						})
					),
				});
				const longData = await longRes.json();
				if (longData.success) {
					setProcessedVideoUrl(longData.url);
					setProcessedFilename(longData.filename);
					setPreviewMode("copyright_free");
					setExportResult(null);
					setCreatingStatus("✓ Long Video তৈরি সম্পন্ন!");
					setCreateToast({
						filename: longData.filename,
						localDocPath: longData.localDocPath,
						category,
					});
					setTimeout(() => {
						setCreateToast((prev) => (prev?.filename === longData.filename ? null : prev));
					}, 6000);
					return longData;
				} else {
					setErrorMessage(longData.error || "Long video processing failed");
					setCreatingStatus("");
					return null;
				}
			}

			// === STANDARD / MAIN / ASMR / MAGIC FLOW ===
			// Respect user's independent AI Voice (voiceoverEnabled) toggle in BOTH Auto & Manual modes
			const shouldSynthesizeVoice = !isMagic && voiceoverEnabled && (Boolean(options?.forceNewVoice) || !voiceoverFileName || Boolean(processedVideoUrl));
			let currentVoice = !voiceoverEnabled || isMagic ? null : (shouldSynthesizeVoice ? null : voiceoverFileName);
			let voiceActive = !isMagic && Boolean(voiceoverEnabled);
			let currentGeneratedScript = isMagic || !voiceoverEnabled ? "" : currentScript;
			let captionPayload = isMagic || !autoCaption.enabled ? { enabled: false, segments: [] } : { ...autoCaption };

			// Automatically generate scene-by-scene AI script & synthesize voiceover when AI Voice is ON
			if (!isMagic && voiceoverEnabled && (shouldSynthesizeVoice || !currentVoice)) {
				setCreatingStatus(
					autoClipVoiceMode === "dialogue"
						? "1/3 Scene-by-scene character detection & synced dialogues..."
						: "1/3 Watching video scenes with AI Vision & writing commentary..."
				);
				let script = "";
				let dialogueLines = null;
				let dialogueScenes = null;
				const effSpeed = Math.max(1.02, Number(videoSpeed) || 1.06);
				try {
					const scriptRes = await fetch("/api/ai/script", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							voiceMode: autoClipVoiceMode,
							narratorVoice: selectedVoice,
							prompt: videoTitle || (selectedVoice.startsWith("bn-") ? "ভিডিওটির ড্রামাটিক ক্লাইম্যাক্স ও আকর্ষণীয় ধারাভাষ্য" : "Dramatic viral commentary of this scene"),
							language: selectedVoice.startsWith("bn-") ? "bn" : "en",
							provider: "auto",
							videoTitle,
							videoFilename,
							videoType,
							duration: duration || 36,
							videoSpeed: effSpeed,
							trimStart: autoTrim40s ? trimStart : 0,
							trimEnd: autoTrim40s ? trimEnd : 0,
							cliffhangerHook: cliffhangerHook.enabled ? cliffhangerHook : null,
							highlightClips: activeHighlights.length ? activeHighlights : null,
						}),
					});
					const scriptData = await scriptRes.json();
					script = scriptData.script || "";
					if (Array.isArray(scriptData.characters)) {
						setDetectedCharacters(scriptData.characters);
					}
					if (autoClipVoiceMode === "dialogue" && Array.isArray(scriptData.scripts) && scriptData.scripts.length > 0) {
						dialogueScenes = scriptData.scripts;
					}
					if (autoClipVoiceMode === "dialogue" && Array.isArray(scriptData.lines) && scriptData.lines.length > 0) {
						dialogueLines = scriptData.lines;
					}
				} catch (sErr) {
					console.warn("Script generation note:", sErr);
				}

				if (!script && !dialogueScenes) {
					script = selectedVoice.startsWith("bn-")
						? "এই ভিডিওটির শেষ পর্যন্ত দেখুন, যা ঘটবে তা আপনার কল্পনার বাইরে!"
						: "Wait until you see what happens next in this incredible video! Watch closely right now!";
				}

				currentGeneratedScript = script;
				setCurrentScript(script);

				setCreatingStatus(
					dialogueScenes || dialogueLines
						? "2/3 Scene-locking character dialogue voices..."
						: "2/3 Synthesizing AI voiceover..."
				);
				try {
					const savedElevenKey = typeof window !== "undefined" ? localStorage.getItem("studio_elevenlabs_key") : "";
					const rawSpan = autoTrim40s && trimEnd > trimStart ? trimEnd - trimStart : duration || 36;
					const hookSpan = cliffhangerHook.enabled
						? Math.max(0.5, (Number(cliffhangerHook.end) || 0) - (Number(cliffhangerHook.start) || 0))
						: 0;
					const targetPlayDur = Math.max(2, (rawSpan + hookSpan) / effSpeed);

					const ttsData = await ensureFullSpanVoice({
						text: script,
						lines: dialogueLines,
						scenes: dialogueScenes,
						targetPlayDur,
						savedElevenKey: savedElevenKey || undefined,
						rate: voiceRate,
					});
					if (ttsData.success && (ttsData.fileName || ttsData.noVoiceNeeded)) {
						currentVoice = ttsData.fileName || null;
						voiceActive = Boolean(ttsData.fileName);
						currentGeneratedScript = ttsData.text || "";
						setCurrentScript(ttsData.text || "");
						setVoiceoverFileName(ttsData.fileName || null);

						if (autoCaption.enabled && autoCaption.mode !== "manual" && ttsData.fileName) {
							const syncedSegs = ttsData.sceneSynced
								? (ttsData.segments || [])
								: alignClipCaptionSegments(ttsData.segments, targetPlayDur, ttsData.duration, 0);
							if (syncedSegs.length > 0) {
								captionPayload = {
									...autoCaption,
									enabled: true,
									segments: syncedSegs,
									srt: ttsData.srt,
								};
								setAutoCaption(captionPayload);
							}
						}
					} else {
						console.error("TTS synthesis returned error");
					}
				} catch (vErr) {
					console.error("TTS synthesis note:", vErr);
				}
			}

			// If captions are enabled in Auto mode and still empty, populate cleanly (NEVER overwrite Manual captions!)
			if (!isMagic && autoCaption.enabled && autoCaption.mode !== "manual" && (!captionPayload.segments || captionPayload.segments.length === 0)) {
				try {
					const textForCaptions = currentGeneratedScript || currentScript || (selectedVoice.startsWith("bn-") ? "ভিডিওটির ক্লাইম্যাক্স মুহূর্ত লক্ষ্য করুন!" : "Wait for it! Watch this incredible video right now!");
					const approxSpeechDur = Math.max(3, textForCaptions.split(/\s+/).length / 2.4);
					const capRes = await fetch("/api/ai/captions", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							text: textForCaptions,
							duration: approxSpeechDur,
							style: autoCaption.style || "typewriter_clean",
							wordsPerSegment: autoCaption.wordsPerSegment || 3,
						}),
					});
					const capData = await capRes.json();
					if (capData.success && capData.segments) {
						captionPayload = {
							...autoCaption,
							segments: capData.segments,
							srt: capData.srt,
						};
						setAutoCaption(captionPayload);
					}
				} catch (capErr) {
					console.warn("Auto caption generation note:", capErr);
				}
			}

			setCreatingStatus(isMagic ? "Rendering Magic Video (Safeguards + CTA + Outro)..." : "3/3 Rendering anti-copyright video with FFmpeg...");
			console.log("create video request initiated with anti-copyright filters and voiceover");
			const res = await fetch("/api/process", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					filename: videoFilename,
					outputSubfolder: isSports ? "Sports" : "",
					videoType,
					aspectRatio,
					resolution,
					trim: {
						enabled: autoTrim40s,
						start: trimStart,
						end: trimEnd,
					},
					cliffhangerHook,
					highlightClips: activeHighlights,
					canvasComposeMode,
					timelineClips: timelineClips.length > 0 ? timelineClips : [],
					autoCaption: isMagic ? { enabled: false, segments: [] } : captionPayload,
					mirror: isMagic ? false : mirror,
					blackBgLayer: isMagic ? false : blackBgLayer,
					videoScale: Number(videoScale) || 100,
					videoPosition: videoPosition || { x: 0, y: 0 },
					bottomMedia,
					applyZoom: isMagic ? false : applyZoom,
		seamlessCut25s: isMagic ? false : editMode === "auto" ? true : Boolean(seamlessCut25s),
					colorFilter: isMagic ? "none" : colorFilter,
					brightness: isMagic ? 0.0 : brightness,
					contrast: isMagic ? 1.0 : contrast,
					saturation: isMagic ? 1.0 : saturation,
					speedShift: isMagic ? false : true,
					videoSpeed: isMagic ? 1.0 : videoSpeed,
					muteOriginalAudio: Boolean(muteOriginalAudio),
					originalAudioVolume: muteOriginalAudio ? 0.0 : (Number(originalAudioVolume) || 1.0),
					applyAudioEqualizer: isMagic ? false : true,
					stereoDelay: isMagic ? 0 : 20,
					bgmEnabled: Boolean(bgmEnabled),
					bgmTrackName: bgmTrackName || (isMagic ? "bg2.mp4" : "bg3.mp4"),
					bgmVolume: isMagic ? (Number(bgmVolume) || 0.08) : (currentVoice ? 0.12 : (bgmVolume || 0.25)),
					metadataClean: isMagic ? false : true,
					voiceoverEnabled: Boolean(currentVoice),
					voiceoverFileName: currentVoice,
					voiceoverVolume: voiceoverVolume || 1.4,
					fps: exportFps,
					magicOutro: {
						enabled: isMagic && magicOutroEnabled,
						clipFilename: magicClipFilename || "default_magic_outro.mp4",
					},
					ctaOverlays: {
						enabled: isMagic && ctaOverlaysEnabled,
						showSubscribe: true,
						showLike: true,
						showShare: true,
						startBeforeEnd: 7,
					},
					// Text Overlay
					textOverlay,
					showTextOverlay,
					textPosition,
					textScale,
					// Sticker Overlay
					stickerOverlay,
					showStickerOverlay,
					stickerPosition,
					stickerScale,
				}),
			});

			const data = await res.json();
			if (data.success) {
				console.log("video created successfully and ready for preview");
				setProcessedVideoUrl(data.url);
				setProcessedFilename(data.filename);
				setPreviewMode("copyright_free");
				setExportResult(null);
				setCreatingStatus("✓ Complete / Done");
				setCreateToast({
					filename: data.filename,
					localDocPath: data.localDocPath,
					category,
				});
				setTimeout(() => {
					setCreateToast((prev) => (prev?.filename === data.filename ? null : prev));
				}, 6000);
				return data;
			} else {
				console.log("video creation returned an error");
				setErrorMessage(data.error || "Processing failed");
				setCreatingStatus("");
				return null;
			}
		} catch (err) {
			setErrorMessage(err.message);
			setCreatingStatus("");
			return null;
		} finally {
			setIsCreatingVideo(false);
		}
	};

	// 2. Execute CapCut Export & Browser Download to Local Documents/Studio
	const handleExport = async () => {
		if (!videoFilename) {
			alert("Please import a video first!");
			return;
		}

		setIsExporting(true);
		setErrorMessage("");

		try {
			let currentResult = exportResult;
			let downloadUrl = processedVideoUrl;
			let downloadName = processedFilename;

			// If video was not created yet, create it now
			if (!downloadUrl) {
				currentResult = await handleCreateVideo();
				if (currentResult && currentResult.success) {
					downloadUrl = currentResult.url;
					downloadName = currentResult.filename;
				}
			}

			if (downloadUrl) {
				const matchedShort = Array.isArray(shortResults)
					? shortResults.find((s) => s.url === downloadUrl)
					: null;
				if (!currentResult) {
					currentResult = {
						url: downloadUrl,
						filename: downloadName || matchedShort?.filename || "Studio_Video.mp4",
						localDocPath: matchedShort?.localDocPath || null,
					};
				}
				// Trigger automatic browser download
				const link = document.createElement("a");
				link.href = downloadUrl;
				link.download = downloadName || "Studio_Video.mp4";
				document.body.appendChild(link);
				link.click();
				document.body.removeChild(link);

				if (currentResult) {
					setExportResult(currentResult);
				}
			}
		} catch (err) {
			setErrorMessage(err.message);
		} finally {
			setIsExporting(false);
		}
	};

	return (
		<div className="h-screen w-screen overflow-hidden bg-[#0e0f12] text-slate-100 flex flex-col font-sans select-none">
			{/* 1. CapCut Top Navigation Bar */}
			<CapCutTopNav
				projectTitle={
					category === "sports"
						? "Sports (1)"
						: category === "asmr"
							? "ASMR (1)"
							: category === "magic"
								? "Magic (1)"
								: category === "long"
									? "Auto Clipper (1)"
									: "1124 (2)"
				}
				onExport={handleExport}
				isExporting={isExporting}
				hasVideo={Boolean(videoFilename)}
				editMode={editMode}
				setEditMode={handleSetEditMode}
				aspectRatio={aspectRatio}
				setAspectRatio={handleAspectRatioChange}
				videoType={videoType}
				setVideoType={handleVideoTypeChange}
				onOpenFolder={handleOpenFolder}
			/>

			{/* 2. CapCut Middle Workspace (3 Columns: Left Panel Expanded, Center Player, Right Panel Expanded) */}
			<div className="flex-1 flex overflow-hidden">
				{/* Column 1: Left Media Shelf & Left Editing Checklist (Expanded to 410px to perfectly fit CapCut top tools and media shelf) */}
				<div className="w-[410px] h-full shrink-0">
					<CapCutMediaLibrary
						category={category}
						onFileUpload={handleFileUpload}
						batchQueue={batchQueue}
						onBatchUpload={handleBatchUpload}
						onRemoveBatchItem={handleRemoveBatchItem}
						onClearBatchQueue={handleClearBatchQueue}
						onProcessBatch={handleProcessBatch}
						isBatchProcessing={isBatchProcessing}
						onLoadSample={handleLoadSample}
						onDeleteVideo={handleDeleteVideo}
						onDeleteRendered={handleDeleteRendered}
						mediaItems={mediaItems}
						timelineClips={timelineClips}
						onAddClipToTimeline={handleAddClipToTimeline}
						onRemoveTimelineClip={handleRemoveTimelineClip}
						onMoveTimelineClip={handleMoveTimelineClip}
						onUpdateTimelineClipDuration={handleUpdateTimelineClipDuration}
						onDeleteMediaItem={handleDeleteMediaItem}
						onUseAsBottomMedia={handleUseAsBottomMedia}
						canvasComposeMode={canvasComposeMode}
						setCanvasComposeMode={handleChangeComposeMode}
						selectedLayerId={selectedLayerId}
						onSelectLayer={setSelectedLayerId}
						uploadedVideo={videoUrl}
						videoTitle={videoTitle}
						duration={duration}
						isUploading={isUploading}
						editMode={editMode}
						setEditMode={handleSetEditMode}
						blackBgLayer={blackBgLayer}
						setBlackBgLayer={setBlackBgLayer}
						videoScale={videoScale}
						setVideoScale={setVideoScale}
						videoPosition={videoPosition}
						setVideoPosition={setVideoPosition}
						overlayChroma={overlayChroma}
						setOverlayChroma={setOverlayChroma}
						autoTrim40s={autoTrim40s}
						setAutoTrim40s={setAutoTrim40s}
						trimStart={trimStart}
						setTrimStart={setTrimStart}
						trimEnd={trimEnd}
						setTrimEnd={setTrimEnd}
						cliffhangerHook={cliffhangerHook}
						setCliffhangerHook={setCliffhangerHook}
						activeTopTab={activeTopTab}
						setActiveTopTab={setActiveTopTab}
						// Auto Captions
						autoCaption={autoCaption}
						setAutoCaption={setAutoCaption}
						onGenerateAutoCaptions={handleGenerateAutoCaptions}
						// Voice Generator Direct Action
						onGenerateVoice={handleGenerateVoice}
						isGeneratingVoice={isGeneratingVoice}
						voiceoverFileName={voiceoverFileName}
						// Audio tools
						onCreateVideo={handleCreateVideo}
						isCreatingVideo={isCreatingVideo}
						processedVideoUrl={processedVideoUrl}
						bgmEnabled={bgmEnabled}
						setBgmEnabled={setBgmEnabled}
						bgmTrackName={bgmTrackName}
						setBgmTrackName={setBgmTrackName}
						bgmVolume={bgmVolume}
						setBgmVolume={setBgmVolume}
						muteOriginalAudio={muteOriginalAudio}
						setMuteOriginalAudio={setMuteOriginalAudio}
						// Text & Sticker overlays
						textOverlay={textOverlay}
						setTextOverlay={setTextOverlay}
						showTextOverlay={showTextOverlay}
						setShowTextOverlay={setShowTextOverlay}
						textPosition={textPosition}
						setTextPosition={setTextPosition}
						textScale={textScale}
						setTextScale={setTextScale}
						stickerOverlay={stickerOverlay}
						setStickerOverlay={setStickerOverlay}
						showStickerOverlay={showStickerOverlay}
						setShowStickerOverlay={setShowStickerOverlay}
						stickerPosition={stickerPosition}
						setStickerPosition={setStickerPosition}
						stickerScale={stickerScale}
						setStickerScale={setStickerScale}
						// Effects & Transitions
						applyZoom={applyZoom}
						setApplyZoom={setApplyZoom}
						seamlessCut25s={seamlessCut25s}
						setSeamlessCut25s={setSeamlessCut25s}
						mirror={mirror}
						setMirror={setMirror}
						activeTransition={activeTransition}
						setActiveTransition={setActiveTransition}
						// Filters & Adjustments
						colorFilter={colorFilter}
						setColorFilter={setColorFilter}
						brightness={brightness}
						setBrightness={setBrightness}
						contrast={contrast}
						setContrast={setContrast}
						saturation={saturation}
						setSaturation={setSaturation}
					/>
				</div>

				{/* Column 2: Center Player Viewport (Cleanly filling the center without empty gaps) */}
				<div className="flex-1 h-full min-w-0">
					<CapCutPlayer
						videoUrl={videoUrl}
						isUploading={isUploading}
						videoSpeed={videoSpeed}
						aspectRatio={aspectRatio}
						setAspectRatio={handleAspectRatioChange}
						mirror={mirror}
						blackBgLayer={blackBgLayer}
						applyZoom={applyZoom}
						colorFilter={colorFilter}
						brightness={brightness}
						contrast={contrast}
						saturation={saturation}
						muteOriginalAudio={muteOriginalAudio}
						videoScale={videoScale}
						setVideoScale={setVideoScale}
						videoPosition={videoPosition}
						setVideoPosition={setVideoPosition}
						defaultVideoScale={100}
						textOverlay={textOverlay}
						showTextOverlay={showTextOverlay}
						textPosition={textPosition}
						setTextPosition={setTextPosition}
						textScale={textScale}
						setTextScale={setTextScale}
						stickerOverlay={stickerOverlay}
						showStickerOverlay={showStickerOverlay}
						stickerPosition={stickerPosition}
						setStickerPosition={setStickerPosition}
						stickerScale={stickerScale}
						setStickerScale={setStickerScale}
						autoCaption={autoCaption}
						currentTime={currentTime}
						duration={duration}
						onTimeUpdate={(t) => setCurrentTime(t)}
						onDurationChange={(d) => setDuration(d)}
						seekTime={seekTime}
						autoTrim40s={autoTrim40s}
						trimStart={trimStart}
						trimEnd={trimEnd}
						onStopSampleAudio={stopSampleVoiceAudio}
						// Voice & Audio Multi-Track Controls
						voiceoverFileName={voiceoverFileName}
						voiceoverEnabled={voiceoverEnabled}
						voiceoverVolume={voiceoverVolume}
						bgmTrackName={bgmTrackName}
						bgmEnabled={bgmEnabled}
						bgmVolume={bgmVolume}
						onGenerateVoice={handleGenerateVoice}
						isGeneratingVoice={isGeneratingVoice}
						// Video Creation & Preview Controls
						onCreateVideo={handleCreateVideo}
						isCreatingVideo={isCreatingVideo}
						creatingStatus={creatingStatus}
						processedVideoUrl={processedVideoUrl}
						previewMode={previewMode}
						setPreviewMode={setPreviewMode}
						onExport={handleExport}
						category={category}
						bottomMedia={bottomMedia}
						timelineClips={timelineClips}
						canvasComposeMode={canvasComposeMode}
						selectedLayerId={selectedLayerId}
						onSelectLayer={setSelectedLayerId}
						onUpdateTimelineClip={handleUpdateTimelineClip}
						onMoveTimelineClip={handleMoveTimelineClip}
						onRemoveTimelineClip={handleRemoveTimelineClip}
						shortResults={shortResults}
						shortsCount={shortsCount}
						setShortsCount={setShortsCount}
						onSelectShort={(item) => {
							setProcessedVideoUrl(item.url);
							setProcessedFilename(item.filename);
							setPreviewMode("copyright_free");
							setExportResult(null);
						}}
					/>
				</div>

				{/* Column 3: Right Inspector & Right Editing Checklist (Expanded to 360px to fill the right red mark) */}
				<div className="w-[360px] h-full shrink-0">
					<CapCutInspector
						editMode={editMode}
						setEditMode={handleSetEditMode}
						mirror={mirror}
						setMirror={setMirror}
						applyZoom={applyZoom}
						setApplyZoom={setApplyZoom}
						seamlessCut25s={seamlessCut25s}
						setSeamlessCut25s={setSeamlessCut25s}
						colorFilter={colorFilter}
						setColorFilter={setColorFilter}
						brightness={brightness}
						setBrightness={setBrightness}
						contrast={contrast}
						setContrast={setContrast}
						saturation={saturation}
						setSaturation={setSaturation}
						muteOriginalAudio={muteOriginalAudio}
						setMuteOriginalAudio={setMuteOriginalAudio}
						originalAudioVolume={originalAudioVolume}
						setOriginalAudioVolume={setOriginalAudioVolume}
						bgmEnabled={bgmEnabled}
						setBgmEnabled={setBgmEnabled}
						bgmTrackName={bgmTrackName}
						setBgmTrackName={setBgmTrackName}
						bgmVolume={bgmVolume}
						setBgmVolume={setBgmVolume}
						metadataClean={metadataClean}
						setMetadataClean={setMetadataClean}
						voiceoverEnabled={voiceoverEnabled}
						setVoiceoverEnabled={setVoiceoverEnabled}
						voiceoverFileName={voiceoverFileName}
						setVoiceoverFileName={setVoiceoverFileName}
						voiceoverVolume={voiceoverVolume}
						setVoiceoverVolume={setVoiceoverVolume}
						voiceProvider={voiceProvider}
						setVoiceProvider={setVoiceProvider}
						selectedVoice={selectedVoice}
						setSelectedVoice={setSelectedVoice}
						voiceRate={voiceRate}
						setVoiceRate={setVoiceRate}
						videoSpeed={videoSpeed}
						setVideoSpeed={setVideoSpeed}
						syncVoiceSpeed={syncVoiceSpeed}
						setSyncVoiceSpeed={setSyncVoiceSpeed}
						videoTitle={videoTitle}
						videoFilename={videoFilename}
						duration={duration}
						videoType={videoType}
						setVideoType={handleVideoTypeChange}
						processedVideoUrl={processedVideoUrl}
						processedFilename={processedFilename}
						blackBgLayer={blackBgLayer}
						setBlackBgLayer={setBlackBgLayer}
						videoScale={videoScale}
						setVideoScale={setVideoScale}
						videoPosition={videoPosition}
						setVideoPosition={setVideoPosition}
						overlayChroma={overlayChroma}
						setOverlayChroma={setOverlayChroma}
						currentScript={currentScript}
						setCurrentScript={setCurrentScript}
						onRegenerateScript={handleRegenerateScript}
						isGeneratingScript={isGeneratingScript}
						autoCaption={autoCaption}
						setAutoCaption={setAutoCaption}
						exportFps={exportFps}
						setExportFps={setExportFps}
						onOpenFolder={handleOpenFolder}
						category={category}
						magicOutroEnabled={magicOutroEnabled}
						setMagicOutroEnabled={setMagicOutroEnabled}
						ctaOverlaysEnabled={ctaOverlaysEnabled}
						setCtaOverlaysEnabled={setCtaOverlaysEnabled}
						magicClipFilename={magicClipFilename}
						setMagicClipFilename={setMagicClipFilename}
						aspectRatio={aspectRatio}
						setAspectRatio={handleAspectRatioChange}
						currentTime={currentTime}
						onSeek={(t) => setSeekTime(t + Math.random() * 0.0001)}
						highlightClips={highlightClips}
						setHighlightClips={setHighlightClips}
						isDetectingHighlights={isDetectingHighlights}
						highlightDetectSource={highlightDetectSource}
						onDetectHighlights={handleDetectHighlights}
						autoClipVoiceMode={autoClipVoiceMode}
						setAutoClipVoiceMode={handleSetAutoClipVoiceMode}
						detectedCharacters={detectedCharacters}
						shortResults={shortResults}
						shortsCount={shortsCount}
						setShortsCount={setShortsCount}
						onSelectShort={(item) => {
							setProcessedVideoUrl(item.url);
							setProcessedFilename(item.filename);
							setPreviewMode("copyright_free");
						}}
						bottomMedia={bottomMedia}
						setBottomMedia={setBottomMedia}
						onUploadBottomMedia={handleUploadBottomMedia}
						isUploadingBottomMedia={isUploadingBottomMedia}
					/>
				</div>
			</div>

			{/* 3. Bottom Blank Area with Border (Only border and blank space, no functional options) */}
			<div className="h-[215px] shrink-0 border-t border-[#212328] bg-[#141518]" />

			{/* Export Result Modal with Documents/Studio/1. Title.mp4 Info */}
			{exportResult && (
				<div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
					<div className="bg-[#18191c] border border-[#2e3036] rounded-xl max-w-lg w-full p-5 shadow-2xl flex flex-col gap-4">
						<div className="flex items-center justify-between">
							<div className="flex items-center gap-2 text-[#00e5ff] font-bold text-sm">
								<CheckCircle2 className="w-5 h-5 text-[#00e5ff]" />
								<span>Export Finished & Saved Locally!</span>
							</div>
							<button
								type="button"
								onClick={() => setExportResult(null)}
								className="text-slate-400 hover:text-white"
							>
								<X className="w-4 h-4" />
							</button>
						</div>

						{/* Saved Location info */}
						<div className="bg-[#111215] border border-[#24252a] p-3 rounded-lg flex flex-col gap-1.5 text-xs">
							<div className="flex items-center gap-2 text-slate-200 font-semibold">
								<FolderOpen className="w-4 h-4 text-emerald-400" />
								<span>Saved in Documents/Studio Folder:</span>
							</div>
							<div className="font-mono text-[11px] text-[#00e5ff] bg-black/50 p-2 rounded border border-[#202126] break-all">
								{exportResult.localDocPath ||
									`C:\\Users\\Computer Solution\\Documents\\Studio\\${exportResult.filename}`}
							</div>
						</div>

						{/* Video Preview */}
						<div className="rounded-lg overflow-hidden bg-black aspect-video flex items-center justify-center border border-[#2a2b30]">
							<video
								src={exportResult.url}
								controls
								autoPlay
								className="w-full h-full object-contain"
							/>
						</div>

						<div className="flex items-center justify-end gap-2 pt-1">
							<button
								type="button"
								onClick={() => setExportResult(null)}
								className="px-3.5 py-1.5 bg-[#25262c] text-slate-300 rounded text-xs font-semibold hover:bg-[#303238] cursor-pointer"
							>
								Close
							</button>
							<button
								type="button"
								onClick={handleOpenFolder}
								className="px-3.5 py-1.5 bg-[#191d26] text-[#00e5ff] rounded text-xs font-bold hover:bg-[#222834] flex items-center gap-1.5 border border-[#00e5ff]/40 shadow cursor-pointer"
							>
								<FolderOpen className="w-3.5 h-3.5" />
								<span>Open in Folder</span>
							</button>
							<a
								href={exportResult.url}
								download={exportResult.filename}
								className="px-4 py-1.5 bg-[#00e5ff] text-black rounded text-xs font-bold hover:bg-[#00cbe2] flex items-center gap-1.5 shadow"
							>
								<Download className="w-3.5 h-3.5 stroke-[2.5]" />
								Download Video
							</a>
						</div>
					</div>
				</div>
			)}

			{/* Video Creation Completed Toast Notification */}
			{createToast && (
				<div className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-[#13151b]/95 border border-emerald-500/70 rounded-xl p-3.5 shadow-2xl backdrop-blur-md flex flex-col gap-2.5 animate-in slide-in-from-bottom-5 fade-in duration-300">
					<div className="flex items-start justify-between gap-2">
						<div className="flex items-center gap-2.5 min-w-0">
							<div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center shrink-0">
								<CheckCircle2 className="w-4 h-4 text-emerald-400" />
							</div>
							<div className="flex flex-col min-w-0">
								<span className="text-xs font-extrabold text-white truncate">
									{createToast.category === "magic" ? "Magic Video Created! 🪄" : "Video Created Successfully! ⚡"}
								</span>
								<span className="text-[10px] text-emerald-400 font-semibold">
									ভিডিও তৈরি সম্পন্ন হয়েছে
								</span>
							</div>
						</div>
						<button
							type="button"
							onClick={() => setCreateToast(null)}
							className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
							title="Close"
						>
							<X className="w-3.5 h-3.5" />
						</button>
					</div>

					<div className="bg-[#0b0c10] border border-[#21242e] rounded-lg p-2 flex flex-col gap-0.5 text-[10.5px]">
						<div className="flex items-center justify-between text-slate-300 gap-2">
							<span className="truncate font-mono font-medium text-slate-200">
								{createToast.filename || "Studio_Video.mp4"}
							</span>
							<span className="text-[9px] text-emerald-400 font-mono font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30 shrink-0">
								✓ Ready
							</span>
						</div>
						<span className="text-[9.5px] text-slate-400 font-mono truncate">
							{category === "sports" ? "📂 Documents/Studio/Sports" : "📂 Documents/Studio"}
						</span>
					</div>

					<div className="flex items-center justify-end gap-2 pt-1 border-t border-[#1e222d]">
						<button
							type="button"
							onClick={() => setCreateToast(null)}
							className="px-2.5 py-1 text-[10.5px] text-slate-400 hover:text-slate-200 font-semibold cursor-pointer"
						>
							Dismiss
						</button>
						<button
							type="button"
							onClick={() => {
								handleOpenFolder();
								setCreateToast(null);
							}}
							className="px-3 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/60 rounded-md text-[10.5px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
						>
							<FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
							<span>Open Folder</span>
						</button>
					</div>
				</div>
			)}
		</div>
	);
}
