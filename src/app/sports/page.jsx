"use client";

import React, { useState } from "react";
import CapCutTopNav from "@/components/CapCutTopNav";
import CapCutMediaLibrary from "@/components/CapCutMediaLibrary";
import CapCutPlayer from "@/components/CapCutPlayer";
import CapCutInspector from "@/components/CapCutInspector";
import { CheckCircle2, FolderOpen, X } from "lucide-react";
import { uploadMultipleAssets, uploadSingleAsset, sumTimelineDuration, createOverlayLayerItem } from "@/lib/mediaUtils";

export default function SportsPage() {
	const [mediaItems, setMediaItems] = useState([]);
	const [timelineClips, setTimelineClips] = useState([]);
	const [videoFilename, setVideoFilename] = useState(null);
	const [videoUrl, setVideoUrl] = useState(null);
	const [videoTitle, setVideoTitle] = useState("");
	const [duration, setDuration] = useState(0);
	const [currentTime, setCurrentTime] = useState(0);
	const [seekTime, setSeekTime] = useState(null);
	const [isUploading, setIsUploading] = useState(false);

	// Sports Shorts (9:16) default for 30-35s clips (+ Slow-Mo Goal Replay -> ~40s)
	const [videoType, setVideoType] = useState("shorts");
	const [aspectRatio, setAspectRatio] = useState("9:16");
	const [resolution, setResolution] = useState("1080p");
	const [editMode, setEditMode] = useState("auto");
	const [activeTopTab, setActiveTopTab] = useState("media");

	// Framing & Visual Safeguards
	const [blackBgLayer, setBlackBgLayer] = useState(true);
	const [videoScale, setVideoScale] = useState(100);
	const [videoPosition, setVideoPosition] = useState({ x: 0, y: 0 });
	// Optional 80% / 20% Top-Bottom Media Split (Default OFF)
	const [bottomMedia, setBottomMedia] = useState({
		enabled: false,
		position: "bottom",
		filename: null,
		url: null,
		type: "image",
		mute: true,
		title: "",
	});
	const [isUploadingBottomMedia, setIsUploadingBottomMedia] = useState(false);
	// Floating Overlay Layers on top of Video (Default OFF)
	const [overlaysEnabled, setOverlaysEnabled] = useState(false);
	const [overlayLayers, setOverlayLayers] = useState([]);
	const [selectedOverlayId, setSelectedOverlayId] = useState(null);
	const [isUploadingOverlay, setIsUploadingOverlay] = useState(false);
	const [overlayChroma, setOverlayChroma] = useState(true);
	const [autoTrim40s, setAutoTrim40s] = useState(false);
	const [trimStart, setTrimStart] = useState(0);
	const [trimEnd, setTrimEnd] = useState(0);
	const [cliffhangerHook, setCliffhangerHook] = useState({
		enabled: false,
		start: 0,
		end: 0,
		text: "GOAL MOMENT 🔥",
	});

	const [mirror, setMirror] = useState(false); // Never mirror Sports tracking text ("GOAL", "REPLAY")
	const [applyZoom, setApplyZoom] = useState(false);
	const [seamlessCut25s, setSeamlessCut25s] = useState(true);
	const [colorFilter, setColorFilter] = useState("vivid");
	const [brightness, setBrightness] = useState(0.02);
	const [contrast, setContrast] = useState(1.06);
	const [saturation, setSaturation] = useState(1.12);
	const [muteOriginalAudio, setMuteOriginalAudio] = useState(true);
	const [originalAudioVolume, setOriginalAudioVolume] = useState(1.0);
	const [bgmEnabled, setBgmEnabled] = useState(true);
	const [bgmTrackName, setBgmTrackName] = useState("bg3.mp4");
	const [bgmVolume, setBgmVolume] = useState(0.12);
	const [metadataClean, setMetadataClean] = useState(true);

	const [textOverlay, setTextOverlay] = useState("GOAL MOMENT 🔥");
	const [showTextOverlay, setShowTextOverlay] = useState(false);
	const [textPosition, setTextPosition] = useState({ x: 50, y: 12 });
	const [textScale, setTextScale] = useState(1.0);
	const [stickerOverlay, setStickerOverlay] = useState("⚽");
	const [showStickerOverlay, setShowStickerOverlay] = useState(false);
	const [stickerPosition, setStickerPosition] = useState({ x: 85, y: 85 });
	const [stickerScale, setStickerScale] = useState(1.0);
	const [activeTransition, setActiveTransition] = useState("crossfade");

	// Audio, AI Commentary & Caption Controls (all 3 independent toggles default OFF)
	const [currentScript, setCurrentScript] = useState("");
	const [autoCaption, setAutoCaption] = useState({
		enabled: false,
		mode: "auto",
		style: "typewriter_clean",
		position: "bottom",
		scale: 1.0,
		wordsPerSegment: 3,
		segments: [],
		isGenerating: false,
	});
	const [voiceoverEnabled, setVoiceoverEnabled] = useState(false);
	const [voiceoverFileName, setVoiceoverFileName] = useState(null);
	const [voiceoverVolume, setVoiceoverVolume] = useState(1.4);
	const [voiceProvider, setVoiceProvider] = useState("edge");
	const [selectedVoice, setSelectedVoice] = useState("bn-BD-PradeepNeural");
	const [voiceRate, setVoiceRate] = useState(1.0);
	const [videoSpeed, setVideoSpeed] = useState(1.06);
	const [syncVoiceSpeed, setSyncVoiceSpeed] = useState(true);
	const [exportFps, setExportFps] = useState(30);

	// Sports Analysis & Render States
	const [highlightClips, setHighlightClips] = useState([]);
	const [isDetectingHighlights, setIsDetectingHighlights] = useState(false);
	const [highlightDetectSource, setHighlightDetectSource] = useState("");
	const [autoClipVoiceMode, setAutoClipVoiceMode] = useState("narrator");
	const [shortResults, setShortResults] = useState([]);

	const [isCreatingVideo, setIsCreatingVideo] = useState(false);
	const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
	const [isGeneratingScript, setIsGeneratingScript] = useState(false);
	const [creatingStatus, setCreatingStatus] = useState("");
	const [processedVideoUrl, setProcessedVideoUrl] = useState(null);
	const [processedFilename, setProcessedFilename] = useState(null);
	const [previewMode, setPreviewMode] = useState("raw");
	const [createToast, setCreateToast] = useState(null);
	const [errorMessage, setErrorMessage] = useState("");

	const handleAspectRatioChange = (ratio) => {
		setAspectRatio(ratio);
		setVideoType(ratio === "9:16" || ratio === "3:4" ? "shorts" : "long");
	};

	const handleVideoTypeChange = (type) => {
		setVideoType(type);
		if (type === "shorts") {
			setAspectRatio("9:16");
		} else if (aspectRatio === "9:16" || aspectRatio === "3:4") {
			setAspectRatio("16:9");
		}
	};

	const handleOpenFolder = async () => {
		try {
			await fetch("/api/open-folder", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ subfolder: "Sports" }),
			});
		} catch (e) {
			console.warn("Open Sports folder error:", e);
		}
	};

	const syncPrimaryFromClips = (clips) => {
		if (!clips || clips.length === 0) {
			setVideoFilename(null);
			setVideoUrl(null);
			setVideoTitle("");
			setDuration(0);
			return;
		}
		const first = clips[0];
		setVideoFilename(first.filename);
		setVideoUrl(first.url);
		setVideoTitle(clips.length > 1 ? `${first.title} (+${clips.length - 1})` : first.title);
		setDuration(Number(sumTimelineDuration(clips).toFixed(2)));
	};

	const handleAddClipToTimeline = (mediaItem) => {
		if (!mediaItem) return;
		const wasEmpty = timelineClips.length === 0;
		const nextClips = [
			...timelineClips,
			{ ...mediaItem, clipId: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, mediaId: mediaItem.id },
		];
		setTimelineClips(nextClips);
		syncPrimaryFromClips(nextClips);
		setProcessedVideoUrl(null);
		setPreviewMode("raw");
		if (wasEmpty && mediaItem.type === "video") {
			setVideoScale(100);
			setVideoPosition({ x: 0, y: 0 });
			setTrimStart(0);
			setTrimEnd(mediaItem.duration || 32);
			setHighlightClips([]);
			setHighlightDetectSource("");
			handleDetectHighlights(mediaItem.filename, aspectRatio === "9:16" ? "short" : "long", mediaItem.title);
		}
	};

	const handleRemoveTimelineClip = (clipId) => {
		const nextClips = timelineClips.filter((c) => c.clipId !== clipId);
		setTimelineClips(nextClips);
		syncPrimaryFromClips(nextClips);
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

	const handleDeleteMediaItem = (mediaId) => {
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

	const handleUseAsBottomMedia = (mediaItem, position = "bottom") => {
		if (!mediaItem) return;
		setBottomMedia((prev) => ({
			...(prev || {}),
			enabled: true,
			position,
			filename: mediaItem.filename,
			url: mediaItem.url,
			type: mediaItem.type,
			title: mediaItem.title,
		}));
	};

	const handleAddOverlayFromMedia = (mediaItem) => {
		if (!mediaItem) return;
		const newLayer = createOverlayLayerItem(mediaItem);
		setOverlaysEnabled(true);
		setOverlayLayers((prev) => [...prev, newLayer]);
		setSelectedOverlayId(newLayer.id);
	};

	const handleUploadOverlayLayer = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setIsUploadingOverlay(true);
		try {
			const uploaded = await uploadSingleAsset(file);
			const newLayer = createOverlayLayerItem(uploaded);
			setMediaItems((prev) => [...prev, uploaded]);
			setOverlaysEnabled(true);
			setOverlayLayers((prev) => [...prev, newLayer]);
			setSelectedOverlayId(newLayer.id);
		} catch (err) {
			alert(err.message || "Overlay upload failed");
		} finally {
			setIsUploadingOverlay(false);
		}
	};

	const handleMoveOverlayLayer = (id, delta) => {
		setOverlayLayers((prev) => {
			const idx = prev.findIndex((l) => l.id === id);
			const target = idx + delta;
			if (idx < 0 || target < 0 || target >= prev.length) return prev;
			const copy = [...prev];
			const [moved] = copy.splice(idx, 1);
			copy.splice(target, 0, moved);
			return copy;
		});
	};

	const handleUpdateOverlayLayer = (id, patch) => {
		setOverlayLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
	};

	const handleRemoveOverlayLayer = (id) => {
		setOverlayLayers((prev) => {
			const next = prev.filter((l) => l.id !== id);
			if (next.length === 0) setOverlaysEnabled(false);
			return next;
		});
		setSelectedOverlayId((prevSel) => (prevSel === id ? null : prevSel));
	};

	const handleClearOverlayLayers = () => {
		setOverlayLayers([]);
		setOverlaysEnabled(false);
		setSelectedOverlayId(null);
	};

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

	const handleDetectHighlights = async (optFile, optMode, optTitle) => {
		const targetFile = optFile || videoFilename;
		if (!targetFile) return;
		const targetMode = optMode || (aspectRatio === "9:16" ? "short" : "long");
		setIsDetectingHighlights(true);
		setErrorMessage("");
		try {
			const res = await fetch("/api/sports/analyze", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					filename: targetFile,
					targetMode,
					videoTitle: optTitle || videoTitle,
				}),
			});
			const data = await res.json();
			if (data.success && Array.isArray(data.clips)) {
				setHighlightClips(data.clips);
				setHighlightDetectSource(data.source || "Sports Goal & Action Analyzer");
			} else if (data.error) {
				setErrorMessage(data.error);
			}
		} catch (err) {
			setErrorMessage(err.message || "Failed to analyze match highlights");
		} finally {
			setIsDetectingHighlights(false);
		}
	};

	const handleFileUpload = async (fileOrFiles) => {
		if (!fileOrFiles) return;
		const files = fileOrFiles instanceof File ? [fileOrFiles] : (fileOrFiles?.target?.files ? Array.from(fileOrFiles.target.files) : Array.from(fileOrFiles));
		if (files.length === 0) return;

		setIsUploading(true);
		setErrorMessage("");

		try {
			const uploaded = await uploadMultipleAssets(files);
			if (uploaded.length > 0) {
				setMediaItems((prev) => [...prev, ...uploaded]);
			}
		} catch (err) {
			setErrorMessage(err.message);
		} finally {
			setIsUploading(false);
		}
	};

	const handleLoadSample = () => {
		const sampleItem = {
			id: `sample_${Date.now()}`,
			filename: "sample_crash.mp4",
			url: "/uploads/sample_crash.mp4",
			title: "Sample Sports Match",
			type: "video",
			duration: 36.22,
			hasAudio: true,
		};
		const clipItem = { ...sampleItem, clipId: `clip_sample_${Date.now()}`, mediaId: sampleItem.id };
		setMediaItems((prev) => [sampleItem, ...prev.filter((m) => m.filename !== "sample_crash.mp4")]);
		setTimelineClips([clipItem]);
		syncPrimaryFromClips([clipItem]);
		setProcessedVideoUrl(null);
		setProcessedFilename(null);
		setShortResults([]);
		setPreviewMode("raw");
		setVideoScale(100);
		setVideoPosition({ x: 0, y: 0 });
		handleDetectHighlights("sample_crash.mp4", aspectRatio === "9:16" ? "short" : "long", "Sample Sports Match");
	};

	const handleDeleteVideo = async () => {
		for (const item of mediaItems) {
			if (item.filename && !item.filename.startsWith("sample_")) {
				fetch(`/api/upload?filename=${encodeURIComponent(item.filename)}`, { method: "DELETE" }).catch(() => {});
			}
		}
		setMediaItems([]);
		setTimelineClips([]);
		setVideoFilename(null);
		setVideoUrl(null);
		setVideoTitle("");
		setDuration(0);
		setProcessedVideoUrl(null);
		setProcessedFilename(null);
		setShortResults([]);
		setHighlightClips([]);
		setHighlightDetectSource("");
		setPreviewMode("raw");
		setCurrentTime(0);
		setSeekTime(null);
	};

	const handleDeleteRendered = () => {
		setProcessedVideoUrl(null);
		setProcessedFilename(null);
		setShortResults([]);
		setPreviewMode("raw");
	};

	const synthesizeClipVoice = async (clip) => {
		if (!voiceoverEnabled) return { fileName: null, segments: [] };
		const clipDur = Math.max(2, (Number(clip.end) - Number(clip.start)) / Math.max(1.0, Number(videoSpeed) || 1.06));
		try {
			const sRes = await fetch("/api/ai/script", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					voiceMode: "narrator",
					narratorVoice: selectedVoice,
					prompt: `${clip.label || "Football action"} — exciting sports commentary`,
					language: selectedVoice.startsWith("bn-") ? "bn" : "en",
					videoFilename,
					duration: clipDur,
					videoSpeed: Number(videoSpeed) || 1.06,
					trimStart: clip.start,
					trimEnd: clip.end,
				}),
			});
			const sData = await sRes.json();
			const scriptText =
				sData.script ||
				(selectedVoice.startsWith("bn-")
					? "অসাধারণ শট! দেখুন বল কোন দিকে যাচ্ছে এবং কী দারুণ গোল হলো!"
					: "Incredible buildup! Watch the ball movement right into a sensational goal!");
			setCurrentScript(scriptText);

			const tRes = await fetch("/api/ai/tts", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					text: scriptText,
					provider: voiceProvider,
					voice: selectedVoice,
					rate: voiceRate,
				}),
			});
			const tData = await tRes.json();
			if (tData.success && tData.fileName) {
				setVoiceoverFileName(tData.fileName);
				return { fileName: tData.fileName, segments: tData.segments || [] };
			}
		} catch (e) {
			console.warn("Sports TTS note:", e);
		}
		return { fileName: null, segments: [] };
	};

	const handleCreateVideo = async () => {
		if (!videoFilename) {
			alert("দয়া করে আগে একটি ম্যাচ বা স্পোর্টস ভিডিও আপলোড করুন!");
			return null;
		}
		setIsCreatingVideo(true);
		setErrorMessage("");
		setShortResults([]);

		try {
			// If user built a multi-clip / image sequence (e.g. 2 clips or image + video), render via unified stitcher into Documents/Studio/Sports!
			if (timelineClips.length > 1 || timelineClips[0]?.type === "image") {
				setCreatingStatus(`(${timelineClips.length}টি ক্লিপ/ছবি) Sports শর্ট তৈরি ও Documents/Studio/Sports-এ সেভ হচ্ছে...`);
				const seqRes = await fetch("/api/process", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						filename: videoFilename,
						outputSubfolder: "Sports",
						aspectRatio,
						resolution,
						timelineClips: timelineClips.map((c) => ({
							filename: c.filename,
							type: c.type,
							duration: c.duration,
							hasAudio: c.hasAudio,
						})),
						videoScale,
						videoPosition,
						bottomMedia,
						overlayLayers: overlaysEnabled ? overlayLayers : [],
						blackBgLayer,
						seamlessCut25s: editMode === "auto" ? true : Boolean(seamlessCut25s),
						mirror: false,
						applyZoom: false,
						colorFilter,
						brightness,
						contrast,
						saturation,
						videoSpeed: Math.max(1.0, Number(videoSpeed) || 1.06),
						muteOriginalAudio: Boolean(muteOriginalAudio),
						originalAudioVolume: muteOriginalAudio ? 0.0 : Number(originalAudioVolume) || 1.0,
						bgmEnabled: Boolean(bgmEnabled),
						bgmTrackName: bgmTrackName || "bg3.mp4",
						bgmVolume: Number(bgmVolume) || 0.15,
						metadataClean: true,
						autoCaption: autoCaption.enabled ? autoCaption : { enabled: false, segments: [] },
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
				const seqData = await seqRes.json();
				if (seqData.success) {
					setProcessedVideoUrl(seqData.url);
					setProcessedFilename(seqData.filename);
					setPreviewMode("copyright_free");
					setCreatingStatus("✓ Sports শর্ট তৈরি ও Documents/Studio/Sports-এ সেভ হয়েছে!");
					setCreateToast({ filename: seqData.filename, localDocPath: seqData.localDocPath });
					setTimeout(() => setCreateToast(null), 7000);
					return seqData;
				}
				setErrorMessage(seqData.error || "Sports sequence render failed");
				return null;
			}

			const enabled = highlightClips.filter((c) => c.enabled && Number(c.end) > Number(c.start) + 1);
			const targetClips =
				enabled.length > 0
					? enabled
					: [
						{
							id: "sport_1",
							label: "⚽ গোল ও হাইলাইট",
							start: 0,
							end: Math.min(duration || 32, 32),
							hasGoal: true,
							goalTime: Math.max(2, Math.min(duration || 32, 32) - 4.2),
							enabled: true,
						},
					];

			const clipsToRender = aspectRatio === "9:16" ? targetClips : [targetClips[0]];
			const created = [];

			for (let i = 0; i < clipsToRender.length; i++) {
				const clip = clipsToRender[i];
				setCreatingStatus(
					`(${i + 1}/${clipsToRender.length}) OpenCV+YOLO বল/প্লেয়ার ট্র্যাকিং ও ${clip.hasGoal ? "স্লো-মো গোল রিপ্লে" : "হাইলাইট"} তৈরি হচ্ছে...`
				);

				let clipVoiceFile = null;
				let captionObj = { enabled: false, segments: [] };

				if (voiceoverEnabled) {
					const vOut = await synthesizeClipVoice(clip);
					clipVoiceFile = vOut.fileName;
					if (autoCaption.enabled) {
						captionObj =
							autoCaption.mode === "manual"
								? { ...autoCaption, enabled: Boolean(autoCaption.segments?.length > 0) }
								: { ...autoCaption, enabled: Boolean(vOut.segments?.length > 0), segments: vOut.segments || [] };
					}
				} else if (autoCaption.enabled && autoCaption.mode === "manual") {
					captionObj = { ...autoCaption, enabled: Boolean(autoCaption.segments?.length > 0) };
				}

				const res = await fetch("/api/sports/process", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						filename: videoFilename,
						clip,
						aspectRatio,
						resolution,
						goalReplayEnabled: Boolean(clip.hasGoal),
						trackStride: 3,
						videoScale,
						videoPosition,
						bottomMedia,
						overlayLayers: overlaysEnabled ? overlayLayers : [],
						blackBgLayer,
						seamlessCut25s: editMode === "auto" ? true : Boolean(seamlessCut25s),
						colorFilter,
						brightness,
						contrast,
						saturation,
						videoSpeed: Math.max(1.0, Number(videoSpeed) || 1.06),
						muteOriginalAudio: Boolean(muteOriginalAudio),
						originalAudioVolume: muteOriginalAudio ? 0.0 : Number(originalAudioVolume) || 1.0,
						bgmEnabled: Boolean(bgmEnabled),
						bgmTrackName: bgmTrackName || "bg3.mp4",
						bgmVolume: clipVoiceFile ? 0.12 : Number(bgmVolume) || 0.15,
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
				const data = await res.json();
				if (data.success) {
					created.push({
						id: clip.id || `sport_${i + 1}`,
						label: clip.label || `Sports Clip #${i + 1}`,
						duration: Number((data.tracking?.totalDuration || clip.end - clip.start).toFixed(1)),
						filename: data.filename,
						url: data.url,
						localDocPath: data.localDocPath,
					});
				} else {
					setErrorMessage(data.error || "Sports processing failed");
				}
			}

			if (created.length > 0) {
				setShortResults(created);
				setProcessedVideoUrl(created[0].url);
				setProcessedFilename(created[0].filename);
				setPreviewMode("copyright_free");
				setCreatingStatus(`✓ ${created.length}টি Sports ভিডিও Documents/Studio/Sports ফোল্ডারে সেভ হয়েছে!`);
				setCreateToast({
					filename: created.length > 1 ? `${created.length} Sports Videos Ready` : created[0].filename,
					localDocPath: created[0].localDocPath,
				});
				setTimeout(() => setCreateToast(null), 7000);
				return created[0];
			}
		} catch (err) {
			setErrorMessage(err.message || "Sports video processing error");
		} finally {
			setIsCreatingVideo(false);
		}
		return null;
	};

	const handleExport = async () => {
		if (!videoFilename) {
			alert("দয়া করে আগে একটি ভিডিও আপলোড করুন!");
			return;
		}
		let url = processedVideoUrl;
		let fname = processedFilename;
		if (!url) {
			const res = await handleCreateVideo();
			if (res?.url) {
				url = res.url;
				fname = res.filename;
			}
		}
		if (url) {
			const link = document.createElement("a");
			link.href = url;
			link.download = fname || "Sports_Video.mp4";
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
		}
	};

	return (
		<div className="h-screen w-screen overflow-hidden bg-[#0e0f12] text-slate-100 flex flex-col font-sans select-none">
			<CapCutTopNav
				projectTitle="Sports (1)"
				onExport={handleExport}
				isExporting={isCreatingVideo}
				hasVideo={Boolean(videoFilename)}
				editMode={editMode}
				setEditMode={setEditMode}
				aspectRatio={aspectRatio}
				setAspectRatio={handleAspectRatioChange}
				videoType={videoType}
				setVideoType={handleVideoTypeChange}
				onOpenFolder={handleOpenFolder}
			/>

			{errorMessage && (
				<div className="bg-red-950/90 border-b border-red-500/60 text-red-200 px-4 py-1.5 text-xs flex items-center justify-between">
					<span>⚠️ {errorMessage}</span>
					<button type="button" onClick={() => setErrorMessage("")} className="text-red-300 hover:text-white cursor-pointer">
						<X className="w-3.5 h-3.5" />
					</button>
				</div>
			)}

			<div className="flex-1 flex overflow-hidden">
				<div className="w-[410px] h-full shrink-0">
					<CapCutMediaLibrary
						category="sports"
						onFileUpload={handleFileUpload}
						batchQueue={[]}
						onBatchUpload={() => {}}
						onRemoveBatchItem={() => {}}
						onClearBatchQueue={() => {}}
						onProcessBatch={() => {}}
						isBatchProcessing={false}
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
						onAddOverlayFromMedia={handleAddOverlayFromMedia}
						uploadedVideo={videoUrl}
						videoTitle={videoTitle}
						duration={duration}
						isUploading={isUploading}
						editMode={editMode}
						setEditMode={setEditMode}
						blackBgLayer={blackBgLayer}
						setBlackBgLayer={setBlackBgLayer}
						videoScale={videoScale}
						setVideoScale={setVideoScale}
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
						autoCaption={autoCaption}
						setAutoCaption={setAutoCaption}
						onGenerateAutoCaptions={() => {}}
						onGenerateVoice={() => {}}
						isGeneratingVoice={isGeneratingVoice}
						voiceoverFileName={voiceoverFileName}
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
						applyZoom={applyZoom}
						setApplyZoom={setApplyZoom}
						seamlessCut25s={seamlessCut25s}
						setSeamlessCut25s={setSeamlessCut25s}
						mirror={mirror}
						setMirror={setMirror}
						activeTransition={activeTransition}
						setActiveTransition={setActiveTransition}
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
						voiceoverFileName={voiceoverFileName}
						voiceoverEnabled={voiceoverEnabled}
						voiceoverVolume={voiceoverVolume}
						bgmTrackName={bgmTrackName}
						bgmEnabled={bgmEnabled}
						bgmVolume={bgmVolume}
						onGenerateVoice={() => {}}
						isGeneratingVoice={isGeneratingVoice}
						onCreateVideo={handleCreateVideo}
						isCreatingVideo={isCreatingVideo}
						creatingStatus={creatingStatus}
						processedVideoUrl={processedVideoUrl}
						previewMode={previewMode}
						setPreviewMode={setPreviewMode}
						onExport={handleExport}
						category="sports"
						bottomMedia={bottomMedia}
						timelineClips={timelineClips}
						overlayLayers={overlaysEnabled ? overlayLayers : []}
						selectedOverlayId={selectedOverlayId}
						onSelectOverlayLayer={setSelectedOverlayId}
						onUpdateOverlayLayer={handleUpdateOverlayLayer}
						onRemoveOverlayLayer={handleRemoveOverlayLayer}
						onMoveOverlayLayer={handleMoveOverlayLayer}
						onClearOverlayLayers={handleClearOverlayLayers}
						onClearBottomMedia={() => setBottomMedia((prev) => ({ ...(prev || {}), enabled: false }))}
					/>
				</div>

				<div className="w-[360px] h-full shrink-0">
					<CapCutInspector
						editMode={editMode}
						setEditMode={setEditMode}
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
						onRegenerateScript={() => {}}
						isGeneratingScript={isGeneratingScript}
						autoCaption={autoCaption}
						setAutoCaption={setAutoCaption}
						exportFps={exportFps}
						setExportFps={setExportFps}
						onOpenFolder={handleOpenFolder}
						category="sports"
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
						setAutoClipVoiceMode={setAutoClipVoiceMode}
						detectedCharacters={[]}
						shortResults={shortResults}
						onSelectShort={(item) => {
							setProcessedVideoUrl(item.url);
							setProcessedFilename(item.filename);
							setPreviewMode("copyright_free");
						}}
						bottomMedia={bottomMedia}
						setBottomMedia={setBottomMedia}
						onUploadBottomMedia={handleUploadBottomMedia}
						isUploadingBottomMedia={isUploadingBottomMedia}
						overlaysEnabled={overlaysEnabled}
						setOverlaysEnabled={setOverlaysEnabled}
						overlayLayers={overlayLayers}
						selectedOverlayId={selectedOverlayId}
						onSelectOverlayLayer={setSelectedOverlayId}
						onUploadOverlayLayer={handleUploadOverlayLayer}
						isUploadingOverlay={isUploadingOverlay}
						onMoveOverlayLayer={handleMoveOverlayLayer}
						onUpdateOverlayLayer={handleUpdateOverlayLayer}
						onRemoveOverlayLayer={handleRemoveOverlayLayer}
						onClearOverlayLayers={handleClearOverlayLayers}
					/>
				</div>
			</div>

			{createToast && (
				<div className="fixed bottom-4 right-4 z-50 bg-[#12201b] border border-emerald-500/60 text-emerald-200 px-3.5 py-2.5 rounded-xl text-xs shadow-2xl flex items-center gap-3">
					<CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
					<div className="flex flex-col">
						<span className="font-bold text-white">{createToast.filename}</span>
						<span className="text-[10px] text-emerald-300">📂 Documents/Studio/Sports</span>
					</div>
					<button
						type="button"
						onClick={handleOpenFolder}
						className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
					>
						<FolderOpen className="w-3 h-3" />
						<span>Open</span>
					</button>
				</div>
			)}
		</div>
	);
}
