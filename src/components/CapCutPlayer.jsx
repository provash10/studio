"use client";

import React, { useRef, useState, useEffect } from "react";
import {
	Play,
	Pause,
	Maximize2,
	Eye,
	Scan,
	Film,
	Sparkles,
	VolumeX,
	Volume2,
	Check,
	Zap,
	ShieldCheck,
	Loader2,
	Download,
} from "lucide-react";

export default function CapCutPlayer({
	videoUrl,
	aspectRatio = "9:16",
	setAspectRatio,
	mirror = true,
	blackBgLayer = true,
	applyZoom = false,
	colorFilter = "cinematic",
	brightness = 0.03,
	contrast = 1.05,
	saturation = 1.08,
	muteOriginalAudio = true,
	videoScale = 100,
	setVideoScale,
	videoPosition = { x: 0, y: 0 },
	setVideoPosition,
	defaultVideoScale = 100,
	textOverlay = "",
	showTextOverlay = false,
	textPosition = { x: 50, y: 12 },
	setTextPosition,
	textScale = 1.0,
	setTextScale,
	stickerOverlay = "",
	showStickerOverlay = false,
	stickerPosition = { x: 85, y: 85 },
	setStickerPosition,
	stickerScale = 1.0,
	setStickerScale,
	autoCaption = { enabled: false, segments: [], style: "viral_yellow", position: "bottom", scale: 1.0 },
	currentTime = 0,
	duration = 36.22,
	onTimeUpdate,
	onDurationChange,
	seekTime = null,
	autoTrim40s = false,
	trimStart = 0,
	trimEnd = 0,
	onStopSampleAudio,
	// Audio multi-track synchronization
	voiceoverFileName = null,
	voiceoverEnabled = true,
	voiceoverVolume = 1.4,
	bgmTrackName = "bg3.mp4",
	bgmEnabled = true,
	bgmVolume = 0.25,
	onGenerateVoice,
	isGeneratingVoice = false,
	videoSpeed = 1.0,
	// New requested buttons & preview states
	onCreateVideo,
	isCreatingVideo = false,
	creatingStatus = "",
	isUploading = false,
	processedVideoUrl = null,
	previewMode = "raw", // 'raw' or 'copyright_free'
	setPreviewMode,
	onExport,
	category = "main",
	bottomMedia = { enabled: false, url: null, type: "image", mute: true },
	timelineClips = [],
	canvasComposeMode = "layers",
	selectedLayerId = null,
	onSelectLayer,
	onUpdateTimelineClip,
	onMoveTimelineClip,
	onRemoveTimelineClip,
	shortResults = [],
	onSelectShort,
}) {
	const videoRef = useRef(null);
	const bottomVideoRef = useRef(null);
	const layerVideoRefs = useRef({});
	const voiceAudioRef = useRef(null);
	const bgmAudioRef = useRef(null);
	const canvasRef = useRef(null);
	const viewportRef = useRef(null);
	const [isPlaying, setIsPlaying] = useState(false);
	const [previewDuration, setPreviewDuration] = useState(0);
	const [previewToast, setPreviewToast] = useState(false);
	const [isDraggingText, setIsDraggingText] = useState(false);
	const [naturalDims, setNaturalDims] = useState({ w: 0, h: 0 });
	const [isHoveringCanvas, setIsHoveringCanvas] = useState(false);
	const [isPanningVideo, setIsPanningVideo] = useState(false);
	const [activeResizeHandle, setActiveResizeHandle] = useState(null);
	const interactionRef = useRef(null);
	const [activeClipIndex, setActiveClipIndex] = useState(0);
	const imageLocalTimeRef = useRef(0);
	const [internalSelectedLayerId, setInternalSelectedLayerId] = useState(null);
	const activeSelectedLayerId = onSelectLayer ? selectedLayerId : internalSelectedLayerId;
	const selectLayer = (id) => {
		if (onSelectLayer) onSelectLayer(id);
		else setInternalSelectedLayerId(id);
	};

	// Drag event handlers for positioning text overlay
	const handleTextMouseDown = (e) => {
		e.stopPropagation();
		e.preventDefault();
		setIsDraggingText(true);
	};

	const handleTextTouchStart = (e) => {
		e.stopPropagation();
		setIsDraggingText(true);
	};

	useEffect(() => {
		if (!isDraggingText) return;

		const handleMouseMove = (e) => {
			if (!canvasRef.current || !setTextPosition) return;
			const rect = canvasRef.current.getBoundingClientRect();
			const xPct = Math.max(5, Math.min(95, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
			const yPct = Math.max(5, Math.min(95, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
			setTextPosition({ x: xPct, y: yPct });
		};

		const handleTouchMove = (e) => {
			if (!canvasRef.current || !setTextPosition || !e.touches[0]) return;
			const rect = canvasRef.current.getBoundingClientRect();
			const touch = e.touches[0];
			const xPct = Math.max(5, Math.min(95, Math.round(((touch.clientX - rect.left) / rect.width) * 100)));
			const yPct = Math.max(5, Math.min(95, Math.round(((touch.clientY - rect.top) / rect.height) * 100)));
			setTextPosition({ x: xPct, y: yPct });
		};

		const handleEnd = () => {
			setIsDraggingText(false);
		};

		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleEnd);
		window.addEventListener("touchmove", handleTouchMove);
		window.addEventListener("touchend", handleEnd);

		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleEnd);
			window.removeEventListener("touchmove", handleTouchMove);
			window.removeEventListener("touchend", handleEnd);
		};
	}, [isDraggingText, setTextPosition]);

	// Drag event handlers for positioning sticker overlay
	const [isDraggingSticker, setIsDraggingSticker] = useState(false);

	const handleStickerMouseDown = (e) => {
		e.stopPropagation();
		e.preventDefault();
		setIsDraggingSticker(true);
	};

	const handleStickerTouchStart = (e) => {
		e.stopPropagation();
		setIsDraggingSticker(true);
	};

	useEffect(() => {
		if (!isDraggingSticker) return;

		const handleMouseMove = (e) => {
			if (!canvasRef.current || !setStickerPosition) return;
			const rect = canvasRef.current.getBoundingClientRect();
			const xPct = Math.max(5, Math.min(95, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
			const yPct = Math.max(5, Math.min(95, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
			setStickerPosition({ x: xPct, y: yPct });
		};

		const handleTouchMove = (e) => {
			if (!canvasRef.current || !setStickerPosition || !e.touches[0]) return;
			const rect = canvasRef.current.getBoundingClientRect();
			const touch = e.touches[0];
			const xPct = Math.max(5, Math.min(95, Math.round(((touch.clientX - rect.left) / rect.width) * 100)));
			const yPct = Math.max(5, Math.min(95, Math.round(((touch.clientY - rect.top) / rect.height) * 100)));
			setStickerPosition({ x: xPct, y: yPct });
		};

		const handleEnd = () => {
			setIsDraggingSticker(false);
		};

		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleEnd);
		window.addEventListener("touchmove", handleTouchMove);
		window.addEventListener("touchend", handleEnd);

		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleEnd);
			window.removeEventListener("touchmove", handleTouchMove);
			window.removeEventListener("touchend", handleEnd);
		};
	}, [isDraggingSticker, setStickerPosition]);

	const isCopyrightFreeActive = previewMode === "copyright_free" && Boolean(processedVideoUrl);
	const hasBottomSlot = Boolean(bottomMedia?.enabled && bottomMedia?.url && !isCopyrightFreeActive);
	const isLayerCanvas =
		!isCopyrightFreeActive &&
		canvasComposeMode !== "sequence" &&
		Array.isArray(timelineClips) &&
		timelineClips.length > 0;
	const primaryLayerClockClip = (() => {
		if (!isLayerCanvas) return null;
		const vids = timelineClips.filter((c) => c.type === "video");
		const pool = vids.length > 0 ? vids : timelineClips;
		return pool.reduce((best, cur) => ((Number(cur.duration) || 4) >= (Number(best?.duration) || 0) ? cur : best), pool[0]);
	})();
	const isMultiSequence =
		!isCopyrightFreeActive &&
		!isLayerCanvas &&
		Array.isArray(timelineClips) &&
		(timelineClips.length > 1 || timelineClips[0]?.type === "image");
	const sequenceSegments = (() => {
		if (!isMultiSequence) return [];
		let acc = 0;
		return timelineClips.map((c) => {
			const d = Math.max(0.5, Number(c.duration) || 4);
			const seg = { ...c, duration: d, startOffset: acc, endOffset: acc + d };
			acc += d;
			return seg;
		});
	})();
	const safeClipIdx = isMultiSequence ? Math.min(activeClipIndex, Math.max(0, sequenceSegments.length - 1)) : 0;
	const curSeqClip = isMultiSequence ? sequenceSegments[safeClipIdx] : null;
	const currentClipIsImage = Boolean(
		isMultiSequence ? curSeqClip?.type === "image" : (isLayerCanvas && primaryLayerClockClip?.type !== "video"),
	);
	const activeVideoSrc = isCopyrightFreeActive
		? processedVideoUrl
		: isLayerCanvas
		? (primaryLayerClockClip?.url || timelineClips[0]?.url || videoUrl)
		: isMultiSequence
		? (curSeqClip?.url || videoUrl)
		: videoUrl;
	const layerTotalDur = isLayerCanvas
		? Math.max(1, Number(primaryLayerClockClip?.duration) || Number(duration) || 4)
		: duration;
	const sequenceTotalDur = isLayerCanvas
		? layerTotalDur
		: isMultiSequence && sequenceSegments.length > 0
		? sequenceSegments[sequenceSegments.length - 1].endOffset
		: duration;
	const displayDuration = isCopyrightFreeActive && previewDuration > 0 ? previewDuration : sequenceTotalDur;
	const isClipperMode = category === "long" || category === "sports";
	const voiceOffsetBase = !isClipperMode && autoTrim40s ? (Number(trimStart) || 0) : 0;
	const activeRawSpan =
		!isClipperMode && autoTrim40s && trimEnd > trimStart
			? trimEnd - trimStart
			: Math.max(1, Number(duration) || 30);

	const getVoiceSyncMetrics = () => {
		const effectiveRate = Number(videoSpeed) || 1.06;
		const vAudio = voiceAudioRef.current;
		if (!vAudio || !Number.isFinite(vAudio.duration) || vAudio.duration <= 0) {
			return { voiceRate: effectiveRate, timeScale: 1.0 };
		}
		const targetPlaySpan = Math.max(1, activeRawSpan / effectiveRate);
		let voicePlayback = 1.0;
		if (Math.abs(vAudio.duration - targetPlaySpan) <= 0.45) {
			// Scene-synced audio already matches targetPlaySpan at 1.0x real-time (pre-scaled to videoSpeed > 1.0x)
			voicePlayback = vAudio.duration / targetPlaySpan;
		} else if (vAudio.duration > targetPlaySpan * 0.98) {
			voicePlayback = Math.min(1.52, vAudio.duration / (targetPlaySpan * 0.98));
		} else {
			voicePlayback = Math.max(1.0, effectiveRate >= 1.02 ? 1.0 : 0.94);
		}
		const clampedRate = Math.max(0.7, Math.min(1.8, voicePlayback));
		return {
			voiceRate: clampedRate,
			timeScale: clampedRate / effectiveRate,
		};
	};

	const syncAudios = (shouldPlay) => {
		if (isCopyrightFreeActive) {
			if (voiceAudioRef.current) voiceAudioRef.current.pause();
			if (bgmAudioRef.current) bgmAudioRef.current.pause();
			return;
		}

		if (shouldPlay && onStopSampleAudio) {
			onStopSampleAudio();
		}

		const primaryEl = isLayerCanvas
			? (layerVideoRefs.current[primaryLayerClockClip?.clipId] || null)
			: videoRef.current;
		const curTime = primaryEl ? primaryEl.currentTime : 0;
		const effectiveRate = Number(videoSpeed) || 1.0;
		if (videoRef.current) {
			videoRef.current.playbackRate = effectiveRate;
		}
		if (isLayerCanvas) {
			timelineClips.forEach((l) => {
				if (l.type !== "video") return;
				const el = layerVideoRefs.current[l.clipId];
				if (!el) return;
				el.playbackRate = effectiveRate;
				el.muted = Boolean(muteOriginalAudio || l.mute === true);
				if (shouldPlay) {
					el.play().catch(() => {});
				} else {
					el.pause();
				}
			});
		}

		// 1. Synchronized Voiceover Audio (aligned cleanly to trimStart and video duration, never re-looping)
		if (voiceAudioRef.current && voiceoverFileName && voiceoverEnabled) {
			const { voiceRate: syncedVoiceRate, timeScale } = getVoiceSyncMetrics();
			voiceAudioRef.current.playbackRate = syncedVoiceRate;
			if (shouldPlay) {
				const targetAudioTime = Math.max(0, (curTime - voiceOffsetBase) * timeScale);
				const vDur = voiceAudioRef.current.duration;
				if (Number.isFinite(vDur) && vDur > 0 && targetAudioTime >= vDur - 0.08) {
					voiceAudioRef.current.pause();
				} else {
					if (Math.abs((voiceAudioRef.current.currentTime || 0) - targetAudioTime) > 0.25) {
						voiceAudioRef.current.currentTime = targetAudioTime;
					}
					voiceAudioRef.current.volume = 1.0;
					voiceAudioRef.current.play().catch(() => {});
				}
			} else {
				voiceAudioRef.current.pause();
			}
		}

		// 2. Synchronized BGM Audio (ducked under speech)
		if (bgmAudioRef.current && bgmEnabled && bgmTrackName) {
			bgmAudioRef.current.playbackRate = effectiveRate;
			if (shouldPlay) {
				if (bgmAudioRef.current.duration) {
					const targetBgm = curTime % bgmAudioRef.current.duration;
					if (Math.abs((bgmAudioRef.current.currentTime || 0) - targetBgm) > 0.35) {
						bgmAudioRef.current.currentTime = targetBgm;
					}
				}
				bgmAudioRef.current.volume = voiceoverFileName ? 0.12 : (bgmVolume || 0.25);
				bgmAudioRef.current.loop = true;
				bgmAudioRef.current.play().catch(() => {});
			} else {
				bgmAudioRef.current.pause();
			}
		}

		// 3. Synchronized Bottom 20% Media Video (if enabled)
		if (bottomVideoRef.current && hasBottomSlot && bottomMedia?.type === "video") {
			if (shouldPlay) {
				bottomVideoRef.current.muted = bottomMedia?.mute !== false;
				bottomVideoRef.current.play().catch(() => {});
			} else {
				bottomVideoRef.current.pause();
			}
		}
	};

	// Reset sequence index cleanly if clip list shrinks or empties
	useEffect(() => {
		if (!isMultiSequence) {
			setActiveClipIndex(0);
			imageLocalTimeRef.current = 0;
			return;
		}
		if (activeClipIndex >= timelineClips.length) {
			setActiveClipIndex(Math.max(0, timelineClips.length - 1));
		}
	}, [timelineClips.length, isMultiSequence]);

	// Image slide clock for multi-clip image segments OR image-only layer canvas
	useEffect(() => {
		if (!isPlaying || !currentClipIsImage) return;
		const segDur = isLayerCanvas ? layerTotalDur : (curSeqClip?.duration || 4);
		const segOffset = isLayerCanvas ? 0 : (curSeqClip?.startOffset || 0);
		if (!isLayerCanvas && !curSeqClip) return;
		const rate = Number(videoSpeed) || 1.0;
		const interval = setInterval(() => {
			imageLocalTimeRef.current += 0.05 * rate;
			const globalPos = segOffset + Math.min(segDur, imageLocalTimeRef.current);
			if (onTimeUpdate) onTimeUpdate(globalPos);
			if (imageLocalTimeRef.current >= segDur) {
				clearInterval(interval);
				imageLocalTimeRef.current = 0;
				if (!isLayerCanvas && safeClipIdx + 1 < sequenceSegments.length) {
					setActiveClipIndex(safeClipIdx + 1);
				} else {
					setIsPlaying(false);
					syncAudios(false);
				}
			}
		}, 50);
		return () => clearInterval(interval);
	}, [isPlaying, currentClipIsImage, isLayerCanvas, layerTotalDur, safeClipIdx, curSeqClip, videoSpeed, sequenceSegments.length]);

	// Keep audio and video playback rate in lockstep when videoSpeed setting changes
	useEffect(() => {
		const rate = Number(videoSpeed) || 1.0;
		if (videoRef.current) videoRef.current.playbackRate = rate;
		Object.values(layerVideoRefs.current).forEach((el) => {
			if (el) el.playbackRate = rate;
		});
		if (voiceAudioRef.current) {
			voiceAudioRef.current.playbackRate = getVoiceSyncMetrics().voiceRate;
		}
		if (bgmAudioRef.current) bgmAudioRef.current.playbackRate = rate;
	}, [videoSpeed, duration, autoTrim40s, trimStart, trimEnd]);

	useEffect(() => {
		if (seekTime === null) return;
		if (isLayerCanvas) {
			imageLocalTimeRef.current = seekTime;
			Object.values(layerVideoRefs.current).forEach((el) => {
				if (el) {
					const dur = Number(el.duration) || 0;
					el.currentTime = dur > 0 ? Math.min(dur - 0.05, seekTime % dur) : seekTime;
				}
			});
		} else if (videoRef.current) {
			videoRef.current.currentTime = seekTime;
		}
		if (voiceAudioRef.current && !isCopyrightFreeActive) {
			const { timeScale } = getVoiceSyncMetrics();
			const targetAudioTime = Math.max(0, (seekTime - voiceOffsetBase) * timeScale);
			const vDur = voiceAudioRef.current.duration;
			if (!Number.isFinite(vDur) || targetAudioTime < vDur) {
				voiceAudioRef.current.currentTime = targetAudioTime;
			}
		}
		if (bgmAudioRef.current && bgmAudioRef.current.duration && !isCopyrightFreeActive) {
			bgmAudioRef.current.currentTime = seekTime % bgmAudioRef.current.duration;
		}
	}, [seekTime]);

	// Auto-play cleanly when switching preview modes or receiving newly rendered video (onPlay handles syncAudios)
	useEffect(() => {
		if (videoRef.current) {
			if (isCopyrightFreeActive) {
				if (voiceAudioRef.current) voiceAudioRef.current.pause();
				if (bgmAudioRef.current) bgmAudioRef.current.pause();
			}
			videoRef.current.currentTime = 0;
			videoRef.current.play().catch(() => {});
			setIsPlaying(true);
		}
	}, [previewMode, processedVideoUrl]);

	const togglePlay = () => {
		if (isLayerCanvas) {
			const nextPlay = !isPlaying;
			setIsPlaying(nextPlay);
			syncAudios(nextPlay);
			return;
		}
		if (currentClipIsImage) {
			const nextPlay = !isPlaying;
			setIsPlaying(nextPlay);
			syncAudios(nextPlay);
			return;
		}
		if (!videoRef.current) return;
		if (videoRef.current.paused) {
			videoRef.current.play().catch(() => {});
			setIsPlaying(true);
		} else {
			videoRef.current.pause();
			setIsPlaying(false);
		}
	};

	const triggerLivePreview = () => {
		setPreviewToast(true);
		setTimeout(() => setPreviewToast(false), 2000);
		if (setPreviewMode && processedVideoUrl) {
			setPreviewMode("copyright_free");
		}
		syncAudios(false);
		if (isLayerCanvas) {
			imageLocalTimeRef.current = 0;
			Object.values(layerVideoRefs.current).forEach((el) => {
				if (el) el.currentTime = 0;
			});
			if (onTimeUpdate) onTimeUpdate(0);
			setIsPlaying(true);
			syncAudios(true);
			return;
		}
		if (videoRef.current) {
			videoRef.current.currentTime = 0;
			videoRef.current.play().catch(() => {});
			setIsPlaying(true);
		}
	};

	const startCanvasLayerDrag = (layer, e) => {
		if (!canvasRef.current || !onUpdateTimelineClip) return;
		e.stopPropagation();
		e.preventDefault();
		selectLayer(layer.clipId);
		const pt0 = getClientXY(e);
		const startX = Number(layer.x) ?? 50;
		const startY = Number(layer.y) ?? 50;
		const onMove = (ev) => {
			if (!canvasRef.current) return;
			const pt = getClientXY(ev);
			const rect = canvasRef.current.getBoundingClientRect();
			const nx = Math.max(0, Math.min(100, Number((startX + ((pt.x - pt0.x) / Math.max(1, rect.width)) * 100).toFixed(1))));
			const ny = Math.max(0, Math.min(100, Number((startY + ((pt.y - pt0.y) / Math.max(1, rect.height)) * 100).toFixed(1))));
			onUpdateTimelineClip(layer.clipId, { x: nx, y: ny });
		};
		const onEnd = () => {
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("mouseup", onEnd);
			window.removeEventListener("touchmove", onMove);
			window.removeEventListener("touchend", onEnd);
		};
		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onEnd);
		window.addEventListener("touchmove", onMove, { passive: true });
		window.addEventListener("touchend", onEnd);
	};

	const startCanvasLayerResize = (layer, e, corner = "se") => {
		if (!canvasRef.current || !onUpdateTimelineClip) return;
		e.stopPropagation();
		e.preventDefault();
		selectLayer(layer.clipId);
		const pt0 = getClientXY(e);
		const startScale = Math.max(10, Math.min(150, Number(layer.scale) || 55));
		const xSign = corner.includes("w") ? -1 : 1;
		const ySign = corner.includes("n") ? -1 : 1;
		const onMove = (ev) => {
			if (!canvasRef.current) return;
			const pt = getClientXY(ev);
			const rect = canvasRef.current.getBoundingClientRect();
			const dxPct = (((pt.x - pt0.x) * xSign) / Math.max(1, rect.width)) * 160;
			const dyPct = (((pt.y - pt0.y) * ySign) / Math.max(1, rect.height)) * 120;
			const delta = Math.abs(dxPct) >= Math.abs(dyPct) ? dxPct : dyPct;
			const nextScale = Math.max(10, Math.min(150, Math.round(startScale + delta)));
			onUpdateTimelineClip(layer.clipId, { scale: nextScale, heightPct: null, fit: "contain" });
		};
		const onEnd = () => {
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("mouseup", onEnd);
			window.removeEventListener("touchmove", onMove);
			window.removeEventListener("touchend", onEnd);
		};
		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onEnd);
		window.addEventListener("touchmove", onMove, { passive: true });
		window.addEventListener("touchend", onEnd);
	};

	const formatCapCutTimecode = (seconds) => {
		const h = Math.floor(seconds / 3600);
		const m = Math.floor((seconds % 3600) / 60);
		const s = Math.floor(seconds % 60);
		const f = Math.floor((seconds % 1) * 30);
		return `${h.toString().padStart(2, "0")}:${m
			.toString()
			.padStart(2, "0")}:${s.toString().padStart(2, "0")}:${f
			.toString()
			.padStart(2, "0")}`;
	};

	let liveFilter = `brightness(${1 + brightness}) contrast(${contrast}) saturate(${saturation})`;
	if (colorFilter === "cinematic") {
		liveFilter += " sepia(0.12) hue-rotate(-5deg)";
	} else if (colorFilter === "vivid") {
		liveFilter += " saturate(1.25) contrast(1.1)";
	} else if (colorFilter === "warm") {
		liveFilter += " sepia(0.2) saturate(1.15)";
	}

	const scaleRatio = Math.max(0.3, Math.min(5.0, (Number(videoScale) || 100) / 100));
	const videoPosX = Math.max(-150, Math.min(150, Number(videoPosition?.x) || 0));
	const videoPosY = Math.max(-150, Math.min(150, Number(videoPosition?.y) || 0));
	const isResizingVideo = Boolean(activeResizeHandle);

	const aspectNumericMap = {
		"9:16": 9 / 16,
		"1:1": 1,
		"4:3": 4 / 3,
		"3:4": 3 / 4,
		"21:9": 21 / 9,
		"16:9": 16 / 9,
	};
	const canvasAspect = aspectNumericMap[aspectRatio] || 16 / 9;
	const videoNaturalAspect = naturalDims.w > 0 && naturalDims.h > 0 ? naturalDims.w / naturalDims.h : canvasAspect;
	const fitWidthPct = videoNaturalAspect > canvasAspect ? 100 : (videoNaturalAspect / canvasAspect) * 100;
	const fitHeightPct = videoNaturalAspect > canvasAspect ? (canvasAspect / videoNaturalAspect) * 100 : 100;
	const fillFrameScale = Math.min(500, Math.max(100, Math.ceil((100 / Math.max(1, Math.min(fitWidthPct, fitHeightPct))) * 100)));
	const rawBoxW = fitWidthPct * scaleRatio;
	const rawBoxH = fitHeightPct * scaleRatio;
	const rawLeftEdge = 50 + videoPosX - rawBoxW / 2;
	const rawTopEdge = 50 + videoPosY - rawBoxH / 2;
	const isFramingModified =
		Math.round(Number(videoScale) || defaultVideoScale) !== defaultVideoScale ||
		Math.abs(videoPosX) > 0.2 ||
		Math.abs(videoPosY) > 0.2;

	const resetVideoFraming = () => {
		if (setVideoScale) setVideoScale(defaultVideoScale);
		if (setVideoPosition) setVideoPosition({ x: 0, y: 0 });
	};

	const fillVideoToFrame = () => {
		if (setVideoScale) setVideoScale(fillFrameScale);
		if (setVideoPosition) setVideoPosition({ x: 0, y: 0 });
	};

	useEffect(() => {
		setNaturalDims({ w: 0, h: 0 });
	}, [videoUrl]);

	// Mouse wheel zoom across entire Center Viewport (even over dimmed spillover outside frame border)
	useEffect(() => {
		const el = viewportRef.current || canvasRef.current;
		if (!el || !activeVideoSrc || isCopyrightFreeActive || !setVideoScale) return;
		const onWheel = (e) => {
			e.preventDefault();
			const step = e.deltaY < 0 ? 6 : -6;
			setVideoScale((prev) => Math.max(30, Math.min(500, Math.round((Number(prev) || defaultVideoScale) + step))));
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [activeVideoSrc, isCopyrightFreeActive, setVideoScale, defaultVideoScale]);

	const getClientXY = (e) => {
		if (e.touches && e.touches[0]) {
			return { x: e.touches[0].clientX, y: e.touches[0].clientY };
		}
		if (e.changedTouches && e.changedTouches[0]) {
			return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
		}
		return { x: e.clientX, y: e.clientY };
	};

	const startVideoPan = (e) => {
		if (!activeVideoSrc || isCopyrightFreeActive || !setVideoPosition) return;
		if (e.button !== undefined && e.button !== 0) return;
		e.stopPropagation();
		const { x, y } = getClientXY(e);
		interactionRef.current = {
			type: "pan",
			startX: x,
			startY: y,
			startPosX: videoPosX,
			startPosY: videoPosY,
			moved: false,
		};

		const onMove = (ev) => {
			const state = interactionRef.current;
			if (!state || state.type !== "pan" || !canvasRef.current) return;
			const pt = getClientXY(ev);
			const dx = pt.x - state.startX;
			const dy = pt.y - state.startY;
			if (!state.moved && Math.hypot(dx, dy) >= 5) {
				state.moved = true;
				setIsPanningVideo(true);
			}
			if (!state.moved) return;
			const rect = canvasRef.current.getBoundingClientRect();
			let nextX = Math.max(-150, Math.min(150, Number((state.startPosX + (dx / Math.max(1, rect.width)) * 100).toFixed(1))));
			let nextY = Math.max(-150, Math.min(150, Number((state.startPosY + (dy / Math.max(1, rect.height)) * 100).toFixed(1))));
			if (Math.abs(nextX) <= 1.2) nextX = 0;
			if (Math.abs(nextY) <= 1.2) nextY = 0;
			setVideoPosition({ x: nextX, y: nextY });
		};

		const onEnd = () => {
			const state = interactionRef.current;
			interactionRef.current = null;
			setIsPanningVideo(false);
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("mouseup", onEnd);
			window.removeEventListener("touchmove", onMove);
			window.removeEventListener("touchend", onEnd);
			if (state && state.type === "pan" && !state.moved) {
				togglePlay();
			}
		};

		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onEnd);
		window.addEventListener("touchmove", onMove, { passive: true });
		window.addEventListener("touchend", onEnd);
	};

	const startVideoResize = (handle, e) => {
		if (!activeVideoSrc || isCopyrightFreeActive || !setVideoScale || !canvasRef.current) return;
		if (e.button !== undefined && e.button !== 0) return;
		e.stopPropagation();
		e.preventDefault();
		const { x, y } = getClientXY(e);
		const rect = canvasRef.current.getBoundingClientRect();
		const centerX = rect.left + rect.width * ((50 + videoPosX) / 100);
		const centerY = rect.top + rect.height * ((50 + videoPosY) / 100);
		const measureDist = (px, py) => {
			if (handle === "e" || handle === "w") return Math.max(18, Math.abs(px - centerX));
			if (handle === "n" || handle === "s") return Math.max(18, Math.abs(py - centerY));
			return Math.max(24, Math.hypot(px - centerX, py - centerY));
		};
		const startDist = measureDist(x, y);
		const startScale = Number(videoScale) || defaultVideoScale;
		setActiveResizeHandle(handle);

		const onMove = (ev) => {
			const pt = getClientXY(ev);
			const curDist = measureDist(pt.x, pt.y);
			const nextScale = Math.max(30, Math.min(500, Math.round(startScale * (curDist / startDist))));
			setVideoScale(nextScale);
		};

		const onEnd = () => {
			setActiveResizeHandle(null);
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("mouseup", onEnd);
			window.removeEventListener("touchmove", onMove);
			window.removeEventListener("touchend", onEnd);
		};

		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onEnd);
		window.addEventListener("touchmove", onMove, { passive: true });
		window.addEventListener("touchend", onEnd);
	};

	return (
		<div className="h-full flex flex-col bg-[#111215] select-none text-xs">
			{/* Top Bar: Action Buttons (Create Video, Preview Copyright-Free, Export) */}
			<div className="h-10 bg-[#141518] border-b border-[#212328] px-3 flex items-center justify-between text-slate-400 gap-2 shrink-0">
				<div className="flex items-center gap-2">
					<span className="font-semibold text-slate-200 flex items-center gap-1.5 text-[11px]">
						<Film className="w-3.5 h-3.5 text-[#00e5ff]" />
						<span>Player Canvas</span>
					</span>

					{/* Preview Switcher (Only visible when video is created) */}
					{processedVideoUrl && (
						<div className="flex items-center bg-[#1c1d22] p-0.5 rounded border border-[#2b2d35] ml-2">
							<button
								type="button"
								onClick={() => setPreviewMode && setPreviewMode("raw")}
								className={`px-2 py-0.5 rounded text-[10px] font-medium transition-all cursor-pointer ${
									previewMode === "raw"
										? "bg-[#2b2d35] text-white"
										: "text-slate-400 hover:text-white"
								}`}
							>
								Raw Video
							</button>
							<button
								type="button"
								onClick={() => setPreviewMode && setPreviewMode("copyright_free")}
								className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
									previewMode === "copyright_free"
										? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
										: "text-emerald-400/70 hover:text-emerald-300"
								}`}
							>
								<ShieldCheck className="w-3 h-3 text-emerald-400" />
								<span>{category === "magic" ? "👁️ Magic Video Preview" : "👁️ Copyright-Free Preview"}</span>
							</button>
						</div>
					)}

					{/* Compact CapCut-Style Zoom & Framing Controls (Operates on Active Layer in Layers Mode, or Main Video in Sequence Mode) */}
					{activeVideoSrc && !isCopyrightFreeActive && (isLayerCanvas ? (() => {
						const targetLayer = timelineClips.find((l) => l.clipId === activeSelectedLayerId) || timelineClips[0];
						if (!targetLayer || !onUpdateTimelineClip) return null;
						const curScale = Math.round(Number(targetLayer.scale) || 100);
						return (
							<div className="flex items-center bg-[#1c1d22] px-1 py-0.5 rounded border border-[#2b2d35] gap-1 ml-1">
								<button
									type="button"
									onClick={() =>
										onUpdateTimelineClip(targetLayer.clipId, {
											scale: Math.max(10, curScale - 5),
											heightPct: null,
											fit: "contain",
										})
									}
									className="w-4 h-4 rounded bg-[#252730] hover:bg-[#323542] text-slate-200 font-bold text-[10px] flex items-center justify-center cursor-pointer"
									title="ছোট করুন (-5%)"
								>
									−
								</button>
								<button
									type="button"
									onClick={() =>
										onUpdateTimelineClip(targetLayer.clipId, {
											x: 50,
											y: 50,
											scale: 100,
											heightPct: 100,
											fit: "contain",
										})
									}
									className="px-1.5 text-[10px] font-mono font-bold text-[#00e5ff] hover:text-white cursor-pointer"
									title="সিলেক্ট করা লেয়ার রিসেট (100%)"
								>
									{curScale}%
								</button>
								<button
									type="button"
									onClick={() =>
										onUpdateTimelineClip(targetLayer.clipId, {
											scale: Math.min(150, curScale + 5),
											heightPct: null,
											fit: "contain",
										})
									}
									className="w-4 h-4 rounded bg-[#252730] hover:bg-[#323542] text-slate-200 font-bold text-[10px] flex items-center justify-center cursor-pointer"
									title="বড় করুন (+5%)"
								>
									+
								</button>
							</div>
						);
					})() : setVideoScale && (
						<div className="flex items-center bg-[#1c1d22] px-1 py-0.5 rounded border border-[#2b2d35] gap-1 ml-1">
							<button
								type="button"
								onClick={() => setVideoScale((prev) => Math.max(30, Math.round((Number(prev) || defaultVideoScale) - 5)))}
								className="w-4 h-4 rounded bg-[#252730] hover:bg-[#323542] text-slate-200 font-bold text-[10px] flex items-center justify-center cursor-pointer"
								title="জুম আউট (-5%)"
							>
								−
							</button>
							<button
								type="button"
								onClick={resetVideoFraming}
								className="px-1.5 text-[10px] font-mono font-bold text-[#00e5ff] hover:text-white cursor-pointer"
								title="মাউস হুইল বা চারপাশের হ্যান্ডেল দিয়ে জুম করুন • ক্লিক করে রিসেট"
							>
								{Math.round(Number(videoScale) || defaultVideoScale)}%
							</button>
							<button
								type="button"
								onClick={() => setVideoScale((prev) => Math.min(500, Math.round((Number(prev) || defaultVideoScale) + 5)))}
								className="w-4 h-4 rounded bg-[#252730] hover:bg-[#323542] text-slate-200 font-bold text-[10px] flex items-center justify-center cursor-pointer"
								title="জুম ইন (+5%)"
							>
								+
							</button>
							{fillFrameScale > 102 && (
								<button
									type="button"
									onClick={fillVideoToFrame}
									className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white border border-white/25 text-[9px] font-bold cursor-pointer"
									title={`ফ্রেম পুরোপুরি ভরতে জুম করুন (${fillFrameScale}%)`}
								>
									Fill
								</button>
							)}
							{isFramingModified && (
								<button
									type="button"
									onClick={resetVideoFraming}
									className="px-1.5 py-0.5 rounded bg-[#00e5ff]/15 hover:bg-[#00e5ff]/25 text-[#00e5ff] border border-[#00e5ff]/40 text-[9px] font-bold cursor-pointer"
									title="অরিজিনাল পজিশন ও জুমে ফিরে যান"
								>
									Reset
								</button>
							)}
						</div>
					))}
				</div>

				{/* Primary Action Buttons */}
				<div className="flex items-center gap-2">
					{/* The Main "Create Video" Button */}
					<button
						type="button"
						onClick={() => onCreateVideo && onCreateVideo({ forceNewVoice: true })}
						disabled={isCreatingVideo || !videoUrl}
						className={`px-3.5 py-1.5 rounded-md text-[11px] font-extrabold flex items-center gap-1.5 shadow transition-all cursor-pointer ${
							isCreatingVideo
								? "bg-[#202126] text-slate-400 cursor-not-allowed border border-[#2b2d35]"
								: processedVideoUrl
								? "bg-[#18191c] hover:bg-[#202227] text-[#00e5ff] border border-[#00e5ff]/60"
								: "bg-gradient-to-r from-[#00e5ff] to-[#00b4d8] text-black hover:brightness-110 shadow-cyan-950"
						}`}
						title="Process video with all anti-copyright safeguards"
					>
						{isCreatingVideo ? (
							<>
								<Loader2 className="w-3.5 h-3.5 animate-spin text-[#00e5ff]" />
								<span>{creatingStatus || "Creating Video..."}</span>
							</>
						) : (
							<>
								<Zap className="w-3.5 h-3.5 fill-current" />
								<span>
									{category === "magic"
										? (processedVideoUrl ? "🪄 Re-Create Magic Video" : "🪄 Create Magic Video")
										: (processedVideoUrl ? "Re-Create Video" : "⚡ Create Video")}
								</span>
							</>
						)}
					</button>

					{/* Done / Complete Status Indicator + Shorts #1..#5 Selector Dropdown */}
					{Array.isArray(shortResults) && shortResults.length > 0 && !isCreatingVideo ? (
						<div className="flex items-center gap-1.5">
							<select
								value={processedVideoUrl || shortResults[0]?.url || ""}
								onChange={(e) => {
									const picked = shortResults.find((s) => s.url === e.target.value);
									if (picked && onSelectShort) onSelectShort(picked);
								}}
								className="bg-[#101c1a] text-[#00e5ff] border border-[#00e5ff]/55 rounded-md px-2 py-1 text-[10.5px] font-bold cursor-pointer max-w-[195px] focus:outline-none"
								title="তৈরি হওয়া Short #1..#5 সিলেক্ট করে প্লেয়ারে দেখুন ও Export করুন"
							>
								{shortResults.map((sItem, sIdx) => (
									<option key={sItem.id || sIdx} value={sItem.url} className="bg-[#12161f] text-slate-100">
										🎬 Short #{sIdx + 1}: {sItem.label} ({Math.round(Number(sItem.duration) || 35)}s)
									</option>
								))}
							</select>
							{onExport && (
								<button
									type="button"
									onClick={onExport}
									className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 border border-emerald-500/60 rounded-md text-[10.5px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors"
									title="সিলেক্ট করা Short-টি Export / Download করুন"
								>
									<Download className="w-3 h-3" />
									<span>Export</span>
								</button>
							)}
						</div>
					) : processedVideoUrl && !isCreatingVideo ? (
						<div className="px-2.5 py-1 bg-emerald-950/80 border border-emerald-500/70 text-emerald-300 rounded text-[11px] font-bold flex items-center gap-1.5 shadow animate-in fade-in">
							<Check className="w-3.5 h-3.5 text-emerald-400" />
							<span>Done</span>
						</div>
					) : null}
				</div>
			</div>

			{/* Center Viewport (Clips outer workspace cleanly while allowing CapCut unclipped video spillover + dim mask inside) */}
			<div
				ref={viewportRef}
				onMouseDown={() => selectLayer(null)}
				onMouseEnter={() => setIsHoveringCanvas(true)}
				onMouseLeave={() => setIsHoveringCanvas(false)}
				className="flex-1 relative flex items-center justify-center p-3 bg-[#0c0d10] overflow-hidden"
			>
				<div
					ref={canvasRef}
					onMouseDown={() => selectLayer(null)}
					onDoubleClick={() => {
						if (activeVideoSrc && !isCopyrightFreeActive && !isLayerCanvas) resetVideoFraming();
					}}
					className={`relative bg-black flex flex-col items-center justify-center shadow-2xl transition-all duration-200 border border-[#232429] mx-auto ${
						activeVideoSrc && !isCopyrightFreeActive && !hasBottomSlot ? "overflow-visible" : "overflow-hidden"
					}`}
					style={{
						aspectRatio:
							aspectRatio === "9:16"
								? "9 / 16"
								: aspectRatio === "1:1"
								? "1 / 1"
								: aspectRatio === "4:3"
								? "4 / 3"
								: aspectRatio === "3:4"
								? "3 / 4"
								: aspectRatio === "21:9"
								? "21 / 9"
								: "16 / 9",
						height: "100%",
						maxHeight: "380px",
						maxWidth:
							aspectRatio === "21:9"
								? "660px"
								: aspectRatio === "16:9"
								? "620px"
								: aspectRatio === "4:3"
								? "506px"
								: aspectRatio === "1:1"
								? "380px"
								: aspectRatio === "3:4"
								? "285px"
								: "214px",
						width: "100%",
					}}
				>
					<div className={`relative w-full ${hasBottomSlot ? "h-[80%] overflow-hidden" : "h-full"} flex items-center justify-center`}>
					{/* The Solid Black Base Layer (black.jpg) */}
					{blackBgLayer && !isCopyrightFreeActive && (
						<div className="absolute inset-0 bg-black z-0 pointer-events-none" />
					)}

					{isUploading ? (
						<div className="relative z-10 flex flex-col items-center justify-center gap-2.5 p-6 text-center">
							<Loader2 className="w-10 h-10 text-[#00e5ff] animate-spin" />
							<p className="text-xs font-bold text-[#00e5ff]">ভিডিও আপলোড হচ্ছে...</p>
							<p className="text-[10px] text-slate-400">মেটাডেটা ও প্লেয়ার তৈরি হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন</p>
						</div>
					) : isLayerCanvas ? (
						<>
							{/* Unified Equal CapCut Canvas Layers (Click any item to select, drag, resize, bring above/below, preset 100%/80%/20% or remove) */}
							{timelineClips.map((layer, lIdx) => {
								const isSelected = activeSelectedLayerId === layer.clipId;
								const isTopMost = lIdx === timelineClips.length - 1;
								const isClockMaster = primaryLayerClockClip?.clipId === layer.clipId;
								const curY = Number(layer.y) ?? 50;
								const showToolbarBelow = curY < 22;
								const hasCustomH = Boolean(layer.heightPct);
								return (
									<div
										key={layer.clipId || lIdx}
										onMouseDown={(e) => startCanvasLayerDrag(layer, e)}
										onTouchStart={(e) => startCanvasLayerDrag(layer, e)}
										style={{
											position: "absolute",
											left: `${Number(layer.x) ?? 50}%`,
											top: `${curY}%`,
											width: `${Math.max(10, Math.min(150, Number(layer.scale) ?? 100))}%`,
											height: hasCustomH ? `${Math.max(10, Math.min(100, Number(layer.heightPct)))}%` : "auto",
											opacity: (layer.opacity ?? 100) / 100,
											transform: "translate(-50%, -50%)",
											zIndex: 10 + lIdx,
										}}
										className={`cursor-grab active:cursor-grabbing select-none overflow-visible ${
											isSelected
												? "ring-2 ring-[#00e5ff] shadow-2xl"
												: "hover:ring-1 hover:ring-dashed hover:ring-[#00e5ff]/75"
										}`}
									>
										<div className={`w-full ${hasCustomH ? "h-full" : "h-auto"} overflow-hidden rounded-[2px]`}>
											{layer.type === "video" ? (
												<video
													ref={(el) => {
														if (el) layerVideoRefs.current[layer.clipId] = el;
														else delete layerVideoRefs.current[layer.clipId];
														if (isClockMaster && el) videoRef.current = el;
													}}
													src={layer.url}
													muted={Boolean(muteOriginalAudio || layer.mute === true)}
													loop={!isClockMaster}
													playsInline
													style={{
														filter: liveFilter,
														transform: mirror ? "scaleX(-1)" : undefined,
													}}
													onLoadedMetadata={(e) => {
														const el = e.currentTarget;
														el.playbackRate = Number(videoSpeed) || 1.0;
														if (isClockMaster && onDurationChange && Number.isFinite(el.duration) && el.duration > 0) {
															onDurationChange(el.duration);
														}
													}}
													onTimeUpdate={(e) => {
														if (!isClockMaster || !onTimeUpdate) return;
														const t = e.currentTarget.currentTime;
														onTimeUpdate(t);
														if (voiceAudioRef.current && isPlaying) {
															const vDur = voiceAudioRef.current.duration;
															const { timeScale } = getVoiceSyncMetrics();
															const targetAudioTime = Math.max(0, (t - voiceOffsetBase) * timeScale);
															if (Number.isFinite(vDur) && vDur > 0 && targetAudioTime >= vDur - 0.08) {
																if (!voiceAudioRef.current.paused) voiceAudioRef.current.pause();
															} else if (!voiceAudioRef.current.ended && !voiceAudioRef.current.seeking) {
																const diff = Math.abs((voiceAudioRef.current.currentTime || 0) - targetAudioTime);
																if (diff > 1.25) voiceAudioRef.current.currentTime = targetAudioTime;
															}
														}
													}}
													onEnded={() => {
														if (!isClockMaster) return;
														setIsPlaying(false);
														syncAudios(false);
													}}
													className={`w-full ${hasCustomH ? `h-full ${layer.fit === "cover" ? "object-cover" : "object-contain"}` : "h-auto"} block pointer-events-none`}
												/>
											) : (
												<img
													src={layer.url}
													alt={layer.title || "Canvas Media"}
													style={{
														filter: liveFilter,
														transform: mirror ? "scaleX(-1)" : undefined,
													}}
													className={`w-full ${hasCustomH ? `h-full ${layer.fit === "cover" ? "object-cover" : "object-contain"}` : "h-auto"} block pointer-events-none`}
												/>
											)}
										</div>

										{isSelected && (
											<>
												{/* Floating Quick-Control Toolbar OUTSIDE the selected box so the picture stays clean */}
												<div
													onMouseDown={(e) => e.stopPropagation()}
													onTouchStart={(e) => e.stopPropagation()}
													style={showToolbarBelow ? { top: "calc(100% + 6px)" } : { bottom: "calc(100% + 6px)" }}
													className="absolute left-1/2 -translate-x-1/2 z-50 bg-[#0d1016]/95 border border-[#00e5ff]/70 rounded-full px-1.5 py-0.5 shadow-xl flex items-center gap-0.5 whitespace-nowrap backdrop-blur-md"
												>
													{timelineClips.length > 1 && onMoveTimelineClip && (
														<>
															<button
																type="button"
																disabled={isTopMost}
																onClick={() => onMoveTimelineClip(layer.clipId, 1)}
																className="px-1.5 py-0.5 rounded-full hover:bg-fuchsia-600/80 text-white disabled:opacity-30 text-[8.5px] font-bold cursor-pointer"
																title="ওপরে আনুন (Bring Forward)"
															>
																▲
															</button>
															<button
																type="button"
																disabled={lIdx === 0}
																onClick={() => onMoveTimelineClip(layer.clipId, -1)}
																className="px-1.5 py-0.5 rounded-full hover:bg-slate-600 text-white disabled:opacity-30 text-[8.5px] font-bold cursor-pointer"
																title="নিচে পাঠান (Send Back)"
															>
																▼
															</button>
														</>
													)}
													{onUpdateTimelineClip && (
														<>
															<button
																type="button"
																onClick={() => onUpdateTimelineClip(layer.clipId, { x: 50, y: 50, scale: 100, heightPct: 100, fit: "cover" })}
																className="px-1.5 py-0.5 rounded-full hover:bg-[#00e5ff] hover:text-black text-[#00e5ff] text-[8.5px] font-bold cursor-pointer"
																title="পুরো ১০০% পর্দা জুড়ে দিন"
															>
																100%
															</button>
															<button
																type="button"
																onClick={() => onUpdateTimelineClip(layer.clipId, { x: 50, y: 10, scale: 100, heightPct: 20, fit: "cover" })}
																className="px-1.5 py-0.5 rounded-full hover:bg-slate-700 text-slate-200 text-[8.5px] font-bold cursor-pointer"
																title="উপরে ২০%"
															>
																Top20
															</button>
															<button
																type="button"
																onClick={() => onUpdateTimelineClip(layer.clipId, { x: 50, y: 90, scale: 100, heightPct: 20, fit: "cover" })}
																className="px-1.5 py-0.5 rounded-full hover:bg-slate-700 text-slate-200 text-[8.5px] font-bold cursor-pointer"
																title="নিচে ২০%"
															>
																Bot20
															</button>
															<button
																type="button"
																onClick={() => onUpdateTimelineClip(layer.clipId, { x: 50, y: 40, scale: 100, heightPct: 80, fit: "cover" })}
																className="px-1.5 py-0.5 rounded-full hover:bg-slate-700 text-slate-200 text-[8.5px] font-bold cursor-pointer"
																title="উপরে ৮০%"
															>
																Top80
															</button>
															<button
																type="button"
																onClick={() => onUpdateTimelineClip(layer.clipId, { x: 50, y: 60, scale: 100, heightPct: 80, fit: "cover" })}
																className="px-1.5 py-0.5 rounded-full hover:bg-slate-700 text-slate-200 text-[8.5px] font-bold cursor-pointer"
																title="নিচে ৮০%"
															>
																Bot80
															</button>
															{layer.type === "video" && (
																<button
																	type="button"
																	onClick={() => onUpdateTimelineClip(layer.clipId, { mute: layer.mute === false })}
																	className="px-1 py-0.5 rounded-full hover:bg-slate-700 text-slate-200 text-[8.5px] cursor-pointer"
																	title="সাউন্ড মিউট/চালু"
																>
																	{layer.mute === true ? "🔇" : "🔊"}
																</button>
															)}
														</>
													)}
													{onRemoveTimelineClip && (
														<button
															type="button"
															onClick={() => onRemoveTimelineClip(layer.clipId)}
															className="px-1.5 py-0.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-[8.5px] font-bold cursor-pointer ml-0.5"
															title="পর্দা থেকে সরান"
														>
															✕
														</button>
													)}
												</div>

												{/* 4 CapCut-Style Corner Resize Handles */}
												{onUpdateTimelineClip && (
													<>
														<div
															onMouseDown={(e) => startCanvasLayerResize(layer, e, "nw")}
															onTouchStart={(e) => startCanvasLayerResize(layer, e, "nw")}
															className="absolute -top-1.5 -left-1.5 z-40 w-3 h-3 rounded-full bg-white border-2 border-[#00e5ff] shadow cursor-nwse-resize"
														/>
														<div
															onMouseDown={(e) => startCanvasLayerResize(layer, e, "ne")}
															onTouchStart={(e) => startCanvasLayerResize(layer, e, "ne")}
															className="absolute -top-1.5 -right-1.5 z-40 w-3 h-3 rounded-full bg-white border-2 border-[#00e5ff] shadow cursor-nesw-resize"
														/>
														<div
															onMouseDown={(e) => startCanvasLayerResize(layer, e, "sw")}
															onTouchStart={(e) => startCanvasLayerResize(layer, e, "sw")}
															className="absolute -bottom-1.5 -left-1.5 z-40 w-3 h-3 rounded-full bg-white border-2 border-[#00e5ff] shadow cursor-nesw-resize"
														/>
														<div
															onMouseDown={(e) => startCanvasLayerResize(layer, e, "se")}
															onTouchStart={(e) => startCanvasLayerResize(layer, e, "se")}
															className="absolute -bottom-1.5 -right-1.5 z-40 w-3 h-3 rounded-full bg-white border-2 border-[#00e5ff] shadow cursor-nwse-resize"
														/>
													</>
												)}
											</>
										)}
									</div>
								);
							})}

							{/* Hidden Voice & BGM Sync Audio Elements for Layer Mode */}
							{voiceoverFileName && (
								<audio
									ref={voiceAudioRef}
									key={voiceoverFileName}
									src={`/voiceovers/${voiceoverFileName}`}
									muted={isCopyrightFreeActive}
									onLoadedMetadata={() => {
										if (voiceAudioRef.current) {
											voiceAudioRef.current.playbackRate = getVoiceSyncMetrics().voiceRate;
										}
									}}
									preload="auto"
								/>
							)}
							{bgmTrackName && (
								<audio
									ref={bgmAudioRef}
									key={bgmTrackName}
									src={`/bgm/${bgmTrackName}`}
									muted={isCopyrightFreeActive}
									preload="auto"
									loop
								/>
							)}

							{!isPlaying && (
								<button
									type="button"
									onMouseDown={(e) => e.stopPropagation()}
									onDoubleClick={(e) => e.stopPropagation()}
									onClick={(e) => {
										e.stopPropagation();
										togglePlay();
									}}
									className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[25] w-14 h-14 rounded-full bg-[#00e5ff]/95 hover:scale-110 hover:bg-[#33ebff] transition-all flex items-center justify-center shadow-2xl shadow-cyan-950/80 cursor-pointer opacity-90 hover:opacity-100"
									title="Play Preview"
								>
									<Play className="w-7 h-7 text-black fill-black ml-1" />
								</button>
							)}
						</>
					) : activeVideoSrc ? (
						<>
							{currentClipIsImage ? (
								<img
									src={activeVideoSrc}
									alt={curSeqClip?.title || "Image Slide"}
									className="relative z-10 w-full h-full object-contain"
									style={{
										transform: `translate(${videoPosX}%, ${videoPosY}%) scale(${(scaleRatio * (applyZoom ? 1.02 : 1)).toFixed(4)}) ${mirror ? "scaleX(-1)" : ""}`,
										transformOrigin: "center center",
										filter: liveFilter,
										transition: isPanningVideo || isResizingVideo ? "none" : "transform 0.08s ease-out",
									}}
									onLoad={(e) => {
										if (e.currentTarget.naturalWidth && e.currentTarget.naturalHeight) {
											setNaturalDims({
												w: e.currentTarget.naturalWidth,
												h: e.currentTarget.naturalHeight,
											});
										}
									}}
								/>
							) : (
							<video
								ref={videoRef}
								key={`${activeVideoSrc}_${safeClipIdx}`} // force reload when switching source or clip
								src={activeVideoSrc}
								muted={isCopyrightFreeActive ? false : muteOriginalAudio}
								controls={false}
								className="relative z-10 w-full h-full object-contain"
								style={
									isCopyrightFreeActive
										? {} // Video is already rendered with all filters burned-in by FFmpeg
										: {
												transform: `translate(${videoPosX}%, ${videoPosY}%) scale(${(scaleRatio * (applyZoom ? 1.02 : 1)).toFixed(4)}) ${mirror ? "scaleX(-1)" : ""}`,
												transformOrigin: "center center",
												filter: liveFilter,
												transition: isPanningVideo || isResizingVideo ? "none" : "transform 0.08s ease-out",
										  }
								}
								onPlay={() => syncAudios(true)}
								onPause={() => syncAudios(false)}
								onTimeUpdate={() => {
									if (videoRef.current && onTimeUpdate) {
										const localT = videoRef.current.currentTime;
										const globalT = isMultiSequence && curSeqClip ? (curSeqClip.startOffset + localT) : localT;
										onTimeUpdate(globalT);
									}
									// Pause cleanly if voice reached end; NEVER stutter-seek small drift in onTimeUpdate
									if (videoRef.current && voiceAudioRef.current && !isCopyrightFreeActive && isPlaying) {
										const localT = videoRef.current.currentTime;
										const globalT = isMultiSequence && curSeqClip ? (curSeqClip.startOffset + localT) : localT;
										const vDur = voiceAudioRef.current.duration;
										const { timeScale } = getVoiceSyncMetrics();
										const targetAudioTime = Math.max(0, (globalT - voiceOffsetBase) * timeScale);
										if (Number.isFinite(vDur) && vDur > 0 && targetAudioTime >= vDur - 0.08) {
											if (!voiceAudioRef.current.paused) voiceAudioRef.current.pause();
										} else if (!voiceAudioRef.current.ended && !voiceAudioRef.current.seeking) {
											const diff = Math.abs((voiceAudioRef.current.currentTime || 0) - targetAudioTime);
											if (diff > 1.25) {
												voiceAudioRef.current.currentTime = targetAudioTime;
											}
										}
									}
								}}
								onLoadedMetadata={() => {
									if (videoRef.current) {
										const d = videoRef.current.duration;
										videoRef.current.playbackRate = Number(videoSpeed) || 1.0;
										if (videoRef.current.videoWidth && videoRef.current.videoHeight) {
											setNaturalDims({
												w: videoRef.current.videoWidth,
												h: videoRef.current.videoHeight,
											});
										}
										if (isCopyrightFreeActive) {
											setPreviewDuration(d);
										} else if (!isMultiSequence) {
											setPreviewDuration(0);
											if (onDurationChange) onDurationChange(d);
										} else {
											setPreviewDuration(0);
											if (isPlaying) {
												videoRef.current.play().catch(() => {});
											}
										}
									}
								}}
								onSeeked={() => {
									if (voiceAudioRef.current && videoRef.current && !isCopyrightFreeActive) {
										const { timeScale } = getVoiceSyncMetrics();
										const localT = videoRef.current.currentTime;
										const globalT = isMultiSequence && curSeqClip ? (curSeqClip.startOffset + localT) : localT;
										const targetAudioTime = Math.max(0, (globalT - voiceOffsetBase) * timeScale);
										const vDur = voiceAudioRef.current.duration;
										if (Number.isFinite(vDur) && targetAudioTime >= vDur) {
											voiceAudioRef.current.pause();
										} else {
											voiceAudioRef.current.currentTime = targetAudioTime;
										}
									}
									if (bgmAudioRef.current && videoRef.current && bgmAudioRef.current.duration && !isCopyrightFreeActive) {
										const localT = videoRef.current.currentTime;
										const globalT = isMultiSequence && curSeqClip ? (curSeqClip.startOffset + localT) : localT;
										bgmAudioRef.current.currentTime = globalT % bgmAudioRef.current.duration;
									}
								}}
								onEnded={() => {
									if (isMultiSequence && safeClipIdx + 1 < sequenceSegments.length) {
										imageLocalTimeRef.current = 0;
										setActiveClipIndex(safeClipIdx + 1);
									} else {
										setIsPlaying(false);
										syncAudios(false);
									}
								}}
								playsInline
							/>
							)}

							{/* Synchronized Live Multi-Track Audio Elements (Always muted/idle when rendered video is active) */}
							{voiceoverFileName && (
								<audio
									ref={voiceAudioRef}
									key={voiceoverFileName}
									src={`/voiceovers/${voiceoverFileName}`}
									muted={isCopyrightFreeActive}
									onLoadedMetadata={() => {
										if (voiceAudioRef.current) {
											voiceAudioRef.current.playbackRate = getVoiceSyncMetrics().voiceRate;
										}
									}}
									preload="auto"
								/>
							)}
							{bgmTrackName && (
								<audio
									ref={bgmAudioRef}
									key={bgmTrackName}
									src={`/bgm/${bgmTrackName}`}
									muted={isCopyrightFreeActive}
									preload="auto"
									loop
								/>
							)}

						{/* Interactive Pan/Click Surface Covering Both Export Canvas & Real Zoomed Video Spillover */}
						{!isCopyrightFreeActive && setVideoPosition && (
							<div
								onMouseDown={startVideoPan}
								onTouchStart={startVideoPan}
								className={`absolute inset-0 z-[15] ${
									isPanningVideo ? "cursor-grabbing" : "cursor-grab"
								}`}
								title="ভিডিও সরাতে ড্র্যাগ করুন • চারপাশের ডট বা মাউস হুইল দিয়ে জুম করুন • ডাবল ক্লিকে রিসেট"
							/>
						)}

						{/* CapCut-Style Export Crop Border + Dimmed Spillover Outside Frame (Shows EXACT final cropped output!) */}
						{!isCopyrightFreeActive && (
							<div
								style={{
									boxShadow: "0 0 0 9999px rgba(8, 10, 14, 0.78)",
								}}
								className="absolute inset-0 z-[18] pointer-events-none border-2 border-white/80"
							/>
						)}

						{/* Center Snap Crosshair Guides while Panning */}
						{!isCopyrightFreeActive && isPanningVideo && (
							<>
								{videoPosX === 0 && (
									<div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] bg-[#00e5ff]/90 z-20 pointer-events-none" />
								)}
								{videoPosY === 0 && (
									<div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1px] bg-[#00e5ff]/90 z-20 pointer-events-none" />
								)}
							</>
						)}

						{/* CapCut-Style Real Unclipped Video Transform Box + 8 Handles (Visible over dim mask & bright area) */}
						{!isCopyrightFreeActive && setVideoScale && (
							<div
								onMouseDown={startVideoPan}
								onTouchStart={startVideoPan}
								style={{
									left: `${rawLeftEdge}%`,
									top: `${rawTopEdge}%`,
									width: `${rawBoxW}%`,
									height: `${rawBoxH}%`,
								}}
								className={`absolute z-[26] ${
									isPanningVideo ? "cursor-grabbing" : "cursor-grab"
								} border transition-colors ${
									isResizingVideo || isPanningVideo
										? "border-[#00e5ff] shadow-[0_0_0_1px_rgba(0,229,255,0.45)]"
										: isHoveringCanvas || !isPlaying || isFramingModified
										? "border-[#00e5ff]/80"
										: "border-transparent pointer-events-none"
								}`}
							>
								{(isHoveringCanvas || !isPlaying || isPanningVideo || isResizingVideo || isFramingModified) && (
									<>
										{/* 4 Corner Handles */}
										<button
											type="button"
											onMouseDown={(e) => startVideoResize("nw", e)}
											onTouchStart={(e) => startVideoResize("nw", e)}
											className="pointer-events-auto absolute -top-1.5 -left-1.5 w-3 h-3 rounded-full bg-white border-2 border-[#00e5ff] shadow cursor-nwse-resize hover:scale-125 transition-transform"
											title="কোণা টেনে জুম করুন"
										/>
										<button
											type="button"
											onMouseDown={(e) => startVideoResize("ne", e)}
											onTouchStart={(e) => startVideoResize("ne", e)}
											className="pointer-events-auto absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-white border-2 border-[#00e5ff] shadow cursor-nesw-resize hover:scale-125 transition-transform"
											title="কোণা টেনে জুম করুন"
										/>
										<button
											type="button"
											onMouseDown={(e) => startVideoResize("se", e)}
											onTouchStart={(e) => startVideoResize("se", e)}
											className="pointer-events-auto absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-white border-2 border-[#00e5ff] shadow cursor-nwse-resize hover:scale-125 transition-transform"
											title="কোণা টেনে জুম করুন"
										/>
										<button
											type="button"
											onMouseDown={(e) => startVideoResize("sw", e)}
											onTouchStart={(e) => startVideoResize("sw", e)}
											className="pointer-events-auto absolute -bottom-1.5 -left-1.5 w-3 h-3 rounded-full bg-white border-2 border-[#00e5ff] shadow cursor-nesw-resize hover:scale-125 transition-transform"
											title="কোণা টেনে জুম করুন"
										/>
										{/* 4 Side Edge Handles */}
										<button
											type="button"
											onMouseDown={(e) => startVideoResize("n", e)}
											onTouchStart={(e) => startVideoResize("n", e)}
											className="pointer-events-auto absolute -top-1 left-1/2 -translate-x-1/2 w-5 h-1.5 rounded-full bg-white border border-[#00e5ff] shadow cursor-ns-resize hover:scale-110 transition-transform"
											title="উপরে-নিচে টেনে জুম করুন"
										/>
										<button
											type="button"
											onMouseDown={(e) => startVideoResize("s", e)}
											onTouchStart={(e) => startVideoResize("s", e)}
											className="pointer-events-auto absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-1.5 rounded-full bg-white border border-[#00e5ff] shadow cursor-ns-resize hover:scale-110 transition-transform"
											title="উপরে-নিচে টেনে জুম করুন"
										/>
										<button
											type="button"
											onMouseDown={(e) => startVideoResize("w", e)}
											onTouchStart={(e) => startVideoResize("w", e)}
											className="pointer-events-auto absolute top-1/2 -left-1 -translate-y-1/2 w-1.5 h-5 rounded-full bg-white border border-[#00e5ff] shadow cursor-ew-resize hover:scale-110 transition-transform"
											title="পাশ থেকে টেনে জুম করুন"
										/>
										<button
											type="button"
											onMouseDown={(e) => startVideoResize("e", e)}
											onTouchStart={(e) => startVideoResize("e", e)}
											className="pointer-events-auto absolute top-1/2 -right-1 -translate-y-1/2 w-1.5 h-5 rounded-full bg-white border border-[#00e5ff] shadow cursor-ew-resize hover:scale-110 transition-transform"
											title="পাশ থেকে টেনে জুম করুন"
										/>
									</>
								)}
							</div>
						)}

						{/* Live Zoom / Pan HUD Badge when Editing Framing */}
						{!isCopyrightFreeActive && (isPanningVideo || isResizingVideo) && (
							<div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 pointer-events-none bg-black/90 border border-[#00e5ff]/70 text-[#00e5ff] px-2.5 py-0.5 rounded-full text-[9.5px] font-mono font-bold shadow-lg whitespace-nowrap">
								{Math.round(Number(videoScale) || defaultVideoScale)}% • X:{videoPosX > 0 ? `+${videoPosX}` : videoPosX}% Y:{videoPosY > 0 ? `+${videoPosY}` : videoPosY}%
							</div>
						)}

						{/* Big Center Play Arrow Button when Paused (keeps surrounding edges/handles free to drag & zoom) */}
						{!isPlaying && (
							<button
								type="button"
								onMouseDown={(e) => e.stopPropagation()}
								onDoubleClick={(e) => e.stopPropagation()}
								onClick={(e) => {
									e.stopPropagation();
									togglePlay();
								}}
								className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[25] w-14 h-14 rounded-full bg-[#00e5ff]/95 hover:scale-110 hover:bg-[#33ebff] transition-all flex items-center justify-center shadow-2xl shadow-cyan-950/80 cursor-pointer"
								title="Play Preview"
							>
								<Play className="w-7 h-7 text-black fill-black ml-1" />
							</button>
						)}
					</>
					) : (
						<div className="relative z-10 flex flex-col items-center justify-center text-slate-400 gap-2 p-6 text-center">
							<Film className="w-9 h-9 text-slate-500" />
							<p className="text-xs font-semibold text-slate-300">
								ভিডিও ফাইল আপলোড করুন
							</p>
							<p className="text-[10px] text-slate-500 max-w-[200px]">
								বামে &ldquo;+ Import&rdquo; ক্লিক করে ভিডিও সিলেক্ট করুন
							</p>
						</div>
					)}

					{/* Banner when Rendered Video is Active */}
					{isCopyrightFreeActive && (
						<div className="absolute top-2 left-2 z-20 pointer-events-none bg-emerald-950/90 border border-emerald-500/80 px-2.5 py-1 rounded text-[10px] text-emerald-300 font-bold flex items-center gap-1.5 shadow-lg backdrop-blur-sm">
							<ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
							<span>{category === "magic" ? "✓ Magic Video Ready (Original Quality + CTA + Outro)" : "✓ Complete / Done (Anti-Copyright Video Ready)"}</span>
						</div>
					)}

					{/* Auto Captions (Timed Subtitles Overlay with Typewriter Animation, Font 9, Bold, Italic, No Border, No BG) */}
					{autoCaption?.enabled && autoCaption?.segments?.length > 0 && !isCopyrightFreeActive && (() => {
						const currentSec = currentTime || 0;
						const activeSegment = autoCaption.segments.find(s => currentSec >= s.start && currentSec <= s.end);
						if (!activeSegment) return null;

						let posClasses = "bottom-[22%]"; // Positioned safely above bottom play arrow button & seekbar
						if (autoCaption.position === "center") posClasses = "top-1/2 -translate-y-1/2";
						else if (autoCaption.position === "top") posClasses = "top-[12%]";

						// Typewriter animation: calculate progressive reveal based on playback timestamp
						const segDur = Math.max(0.1, activeSegment.end - activeSegment.start);
						const elapsed = Math.max(0, currentSec - activeSegment.start);
						const progress = Math.min(1.0, elapsed / segDur);

						// Letter-by-letter / word-by-word typewriter slice
						const totalChars = activeSegment.text.length;
						const charsToShow = Math.max(1, Math.ceil(totalChars * progress));
						const typedText = activeSegment.text.slice(0, charsToShow);
						const isTyping = progress < 1.0;

						const customScale = Number(autoCaption.scale) || 1.0;
						const renderedFontSize = Math.max(9, Math.round(11 * customScale));

						const style = autoCaption.style || "viral_yellow";
						const isYellow = style === "viral_yellow";
						const isNeon = style === "neon_cyan";

						return (
							<div
								className={`absolute left-1/2 -translate-x-1/2 z-30 select-none pointer-events-none text-center font-black tracking-wide transition-all duration-75 max-w-[90%] whitespace-normal leading-tight bg-transparent border-0 shadow-none ${posClasses} ${
									isYellow ? "uppercase" : "italic"
								}`}
								style={{
									fontSize: `${renderedFontSize}px`,
									color: isYellow ? "#ffe600" : isNeon ? "#00e5ff" : "#ffffff",
									textShadow: isYellow
										? "-2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000, 0 3px 6px rgba(0,0,0,0.9)"
										: isNeon
										? "0 0 10px rgba(0,229,255,0.8), 0 2px 4px rgba(0,0,0,0.9)"
										: "0 1px 2px rgba(0,0,0,0.95), 0 0 4px rgba(0,0,0,0.9)",
								}}
							>
								<span>{typedText}</span>
								{isTyping && (
									<span className={`inline-block w-[2px] h-[10px] ${isYellow ? "bg-[#ffe600]" : isNeon ? "bg-[#00e5ff]" : "bg-white"} animate-pulse ml-0.5 align-middle`} />
								)}
							</div>
						);
					})()}

					{/* Text Overlay (Hook / Captions) - 100% Freely Draggable & Fixed Rigid Box */}
					{showTextOverlay && textOverlay && !isCopyrightFreeActive && (
						<div
							onMouseDown={handleTextMouseDown}
							onTouchStart={handleTextTouchStart}
							style={{
								position: "absolute",
								left: `${textPosition?.x ?? 50}%`,
								top: `${textPosition?.y ?? 12}%`,
								transform: `translate(-50%, -50%) scale(${textScale ?? 1.0})`,
								transformOrigin: "center center",
								whiteSpace: "nowrap",
								width: "max-content",
								maxWidth: "none",
								transition: isDraggingText ? "none" : "box-shadow 0.15s ease",
							}}
							className={`z-30 select-none px-3.5 py-1.5 bg-black/85 rounded-md border-2 border-yellow-400 text-yellow-300 font-extrabold text-xs sm:text-sm tracking-wide text-center uppercase shadow-2xl drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] whitespace-nowrap w-max cursor-grab active:cursor-grabbing group hover:border-[#00e5ff] hover:shadow-[0_0_15px_rgba(0,229,255,0.5)] ${
								isDraggingText ? "cursor-grabbing border-[#00e5ff] shadow-[0_0_20px_rgba(0,229,255,0.7)] ring-2 ring-[#00e5ff]" : ""
							}`}
							title="মাউস দিয়ে চেপে ধরে ড্র্যাগ করে পজিশন পরিবর্তন করুন"
						>
							<div className="flex items-center gap-1.5 pointer-events-none whitespace-nowrap">
								<span className="text-[10px] text-[#00e5ff] opacity-80 font-mono">✥</span>
								<span className="whitespace-nowrap">{textOverlay}</span>
							</div>

							{/* Coordinate & Size Resize Tooltip (hidden while dragging to avoid lag/flicker) */}
							<div className={`absolute -bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto bg-black/95 text-[#00e5ff] text-[9px] font-mono px-2 py-0.5 rounded-full border border-[#00e5ff]/50 whitespace-nowrap shadow-lg flex items-center gap-1.5 z-40 ${
								isDraggingText ? "hidden pointer-events-none" : "opacity-0 group-hover:opacity-100 transition-opacity"
							}`}>
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										if (setTextScale) setTextScale(Math.max(0.5, Number(((textScale ?? 1.0) - 0.1).toFixed(1))));
									}}
									className="w-3.5 h-3.5 bg-[#25262c] hover:bg-[#353742] text-white rounded flex items-center justify-center font-bold text-[10px] cursor-pointer"
									title="ছোট করুন (Scale down)"
								>
									-
								</button>
								<span>{Math.round((textScale ?? 1.0) * 100)}%</span>
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										if (setTextScale) setTextScale(Math.min(2.5, Number(((textScale ?? 1.0) + 0.1).toFixed(1))));
									}}
									className="w-3.5 h-3.5 bg-[#25262c] hover:bg-[#353742] text-white rounded flex items-center justify-center font-bold text-[10px] cursor-pointer"
									title="বড় করুন (Scale up)"
								>
									+
								</button>
							</div>
						</div>
					)}

					{/* Sticker Overlay (Reaction Meme) - Freely Draggable & Fixed Rigid Box */}
					{showStickerOverlay && stickerOverlay && !isCopyrightFreeActive && (
						<div
							onMouseDown={handleStickerMouseDown}
							onTouchStart={handleStickerTouchStart}
							style={{
								position: "absolute",
								left: `${stickerPosition?.x ?? 85}%`,
								top: `${stickerPosition?.y ?? 85}%`,
								transform: `translate(-50%, -50%) scale(${stickerScale ?? 1.0})`,
								transformOrigin: "center center",
								whiteSpace: "nowrap",
								width: "max-content",
								maxWidth: "none",
								transition: isDraggingSticker ? "none" : "transform 0.15s ease",
							}}
							className={`z-30 select-none text-2xl sm:text-3xl filter drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)] cursor-grab active:cursor-grabbing group whitespace-nowrap w-max ${
								isDraggingSticker ? "cursor-grabbing" : "hover:scale-105"
							}`}
							title="মাউস দিয়ে টেনে স্টিকারের পজিশন পরিবর্তন করুন"
						>
							<div className="relative pointer-events-none flex items-center justify-center whitespace-nowrap">
								<span className="whitespace-nowrap">{stickerOverlay}</span>
							</div>

							{/* Coordinate & Size Resize Tooltip for Sticker (hidden while dragging) */}
							<div className={`absolute -bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto bg-black/95 text-[#00e5ff] text-[8.5px] font-mono px-2 py-0.5 rounded-full border border-[#00e5ff]/50 whitespace-nowrap shadow-lg flex items-center gap-1.5 z-40 ${
								isDraggingSticker ? "hidden pointer-events-none" : "opacity-0 group-hover:opacity-100 transition-opacity"
							}`}>
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										if (setStickerScale) setStickerScale(Math.max(0.5, Number(((stickerScale ?? 1.0) - 0.1).toFixed(1))));
									}}
									className="w-3.5 h-3.5 bg-[#25262c] hover:bg-[#353742] text-white rounded flex items-center justify-center font-bold text-[10px] cursor-pointer"
									title="ছোট করুন (Scale down)"
								>
									-
								</button>
								<span>{Math.round((stickerScale ?? 1.0) * 100)}%</span>
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										if (setStickerScale) setStickerScale(Math.min(2.8, Number(((stickerScale ?? 1.0) + 0.1).toFixed(1))));
									}}
									className="w-3.5 h-3.5 bg-[#25262c] hover:bg-[#353742] text-white rounded flex items-center justify-center font-bold text-[10px] cursor-pointer"
									title="বড় করুন (Scale up)"
								>
									+
								</button>
							</div>
						</div>
					)}

					{/* Live Preview Toast Notification */}
					{previewToast && (
						<div className="absolute top-3 bg-black/90 text-[#00e5ff] border border-[#00e5ff]/50 px-3 py-1 rounded-full text-[10px] font-bold z-30 flex items-center gap-1.5 shadow-lg animate-in fade-in">
							<Check className="w-3 h-3 text-[#00e5ff]" />
							<span>{isCopyrightFreeActive ? (category === "magic" ? "Playing Magic Video Preview!" : "Playing Copyright-Free Preview!") : "Live Preview Updated!"}</span>
						</div>
					)}

					{/* Active Rendering Progress Overlay */}
					{isCreatingVideo && (
						<div className="absolute inset-0 bg-black/80 z-40 flex flex-col items-center justify-center gap-2.5 backdrop-blur-sm p-4 text-center">
							<Loader2 className="w-7 h-7 text-[#00e5ff] animate-spin" />
							<div className="flex flex-col gap-1">
								<span className="text-white font-bold text-xs tracking-wide">
									{creatingStatus || "Creating Anti-Copyright Video..."}
								</span>
								<span className="text-slate-400 text-[10px]">
									Voice script + ElevenLabs/TTS voiceover + 8 visual defenses
								</span>
							</div>
						</div>
					)}
					</div>

					{/* Bottom 20% Media Slot (Live Video Loop or Image Overlay) */}
					{hasBottomSlot && (
						<div className="relative z-[19] w-full h-[20%] bg-black border-t border-white/25 overflow-hidden shrink-0">
							{bottomMedia.type === "video" ? (
								<video
									ref={bottomVideoRef}
									src={bottomMedia.url}
									muted={bottomMedia.mute !== false}
									loop
									playsInline
									className="w-full h-full object-cover"
								/>
							) : (
								<img
									src={bottomMedia.url}
									alt="Bottom 20% Media"
									className="w-full h-full object-cover"
								/>
							)}
						</div>
					)}
				</div>
			</div>

			{/* Scrubber Progress Bar with Playhead Arrow */}
			<div
				onClick={(e) => {
					if (displayDuration <= 0) return;
					const rect = e.currentTarget.getBoundingClientRect();
					const clickX = e.clientX - rect.left;
					const ratio = Math.max(0, Math.min(1, clickX / rect.width));
					const targetTime = ratio * displayDuration;
					if (isLayerCanvas) {
						imageLocalTimeRef.current = targetTime;
						Object.values(layerVideoRefs.current).forEach((el) => {
							if (el) {
								const dur = Number(el.duration) || 0;
								el.currentTime = dur > 0 ? Math.min(dur - 0.05, targetTime % dur) : targetTime;
							}
						});
					} else if (isMultiSequence && sequenceSegments.length > 0) {
						const idx = sequenceSegments.findIndex((s) => targetTime >= s.startOffset && targetTime <= s.endOffset);
						const chosen = idx >= 0 ? idx : sequenceSegments.length - 1;
						const localOffset = Math.max(0, targetTime - sequenceSegments[chosen].startOffset);
						imageLocalTimeRef.current = localOffset;
						setActiveClipIndex(chosen);
						if (videoRef.current && sequenceSegments[chosen].type !== "image") {
							videoRef.current.currentTime = localOffset;
						}
					} else if (videoRef.current) {
						videoRef.current.currentTime = targetTime;
					}
					if (onTimeUpdate) onTimeUpdate(targetTime);
				}}
				className="h-2 bg-[#202228] relative cursor-pointer group hover:h-2.5 transition-all"
			>
				{/* Progress fill */}
				<div
					className="h-full bg-gradient-to-r from-[#00b4d8] to-[#00e5ff] relative transition-all"
					style={{
						width: `${displayDuration > 0 ? Math.min(100, (currentTime / displayDuration) * 100) : 0}%`,
					}}
				>
					{/* Playhead Arrow Handle */}
					<div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 flex flex-col items-center pointer-events-none">
						<span className="text-[#00e5ff] text-[10px] leading-none select-none">▼</span>
					</div>
				</div>
			</div>

			{/* Bottom Player Toolbar: Timecodes, Play Button, Aspect Ratio */}
			<div className="h-9 bg-[#18191c] border-t border-[#212328] px-3 flex items-center justify-between text-slate-400 shrink-0">
				{/* Left Timecode */}
				<div className="flex items-center gap-1.5 font-mono text-[11px]">
					<span className="text-[#00e5ff] font-semibold">
						{formatCapCutTimecode(currentTime)}
					</span>
					<span className="text-slate-400 font-medium">
						{formatCapCutTimecode(displayDuration)}
					</span>
				</div>

				{/* Center Play/Pause Controls with Prominent Play Arrow */}
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={togglePlay}
						className="px-3.5 py-1 rounded-full bg-[#00e5ff] hover:bg-[#33ebff] text-black font-extrabold text-[11px] flex items-center gap-1.5 transition-all hover:scale-105 shadow-md shadow-cyan-950/60 cursor-pointer"
						title={isPlaying ? "Pause Preview" : "Play Preview"}
					>
						{isPlaying ? (
							<>
								<Pause className="w-3.5 h-3.5 fill-black" />
								<span>Pause ⏸</span>
							</>
						) : (
							<>
								<Play className="w-3.5 h-3.5 fill-black ml-0.5" />
								<span>Play ▶</span>
							</>
						)}
					</button>
				</div>

				{/* Right: Aspect Ratio Selector */}
				<div className="flex items-center gap-2">
					<div className="flex items-center gap-1 text-[11px] text-slate-300 bg-[#25262c] px-2 py-0.5 rounded border border-[#2e3037]">
						<Scan className="w-3 h-3 text-slate-400" />
						<select
							value={aspectRatio}
							onChange={(e) => setAspectRatio(e.target.value)}
							className="bg-transparent text-slate-200 text-[11px] font-medium focus:outline-none cursor-pointer"
						>
							<option value="9:16">📱 9:16 (Shorts / Reels)</option>
							<option value="16:9">🖥️ 16:9 (Long Video)</option>
						</select>
					</div>

					<button
						type="button"
						onClick={() => {
							if (videoRef.current) {
								if (videoRef.current.requestFullscreen) {
									videoRef.current.requestFullscreen();
								}
							}
						}}
						className="p-1 hover:text-white transition-colors"
						title="Fullscreen"
					>
						<Maximize2 className="w-3.5 h-3.5" />
					</button>
				</div>
			</div>
		</div>
	);
}
