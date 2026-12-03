"use client";

import React, { useState } from "react";
import CapCutTopNav from "@/components/CapCutTopNav";
import CapCutMediaLibrary from "@/components/CapCutMediaLibrary";
import CapCutPlayer from "@/components/CapCutPlayer";
import CapCutInspector from "@/components/CapCutInspector";
import { CheckCircle2, FolderOpen, X } from "lucide-react";

export default function SportsPage() {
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
	// Optional 80% Main + 20% Bottom Media Split (Default OFF)
	const [bottomMedia, setBottomMedia] = useState({
		enabled: false,
		filename: null,
		url: null,
		type: "image",
		mute: true,
		title: "",
	});
	const [isUploadingBottomMedia, setIsUploadingBottomMedia] = useState(false);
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

	const handleUploadBottomMedia = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setIsUploadingBottomMedia(true);
		try {
			const formData = new FormData();
			formData.append("file", file);
			const res = await fetch("/api/upload", { method: "POST", body: formData });
			const data = await res.json();
			if (data.success) {
				const isVideoFile = file.type?.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name);
				setBottomMedia((prev) => ({
					...(prev || {}),
					enabled: true,
					filename: data.filename,
					url: data.url,
					type: isVideoFile ? "video" : "image",
					title: file.name,
				}));
			} else {
				alert(data.error || "Bottom media upload failed");
			}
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

	const handleFileUpload = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setIsUploading(true);
		setErrorMessage("");
		setProcessedVideoUrl(null);
		setProcessedFilename(null);
		setShortResults([]);
		setPreviewMode("raw");
		setVideoScale(100);
		setVideoPosition({ x: 0, y: 0 });
		setCurrentTime(0);
		setSeekTime(null);

		const formData = new FormData();
		formData.append("file", file);
		try {
			const res = await fetch("/api/upload", { method: "POST", body: formData });
			const data = await res.json();
			if (data.success) {
				const dur = data.metadata?.duration || 32;
				setVideoFilename(data.filename);
				setVideoUrl(data.url);
				setVideoTitle(file.name);
				setDuration(dur);
				setTrimStart(0);
				setTrimEnd(dur);
				setHighlightClips([]);
				setHighlightDetectSource("");
				handleDetectHighlights(data.filename, aspectRatio === "9:16" ? "short" : "long", file.name);
			} else {
				setErrorMessage(data.error || "Upload failed");
			}
		} catch (err) {
			setErrorMessage(err.message);
		} finally {
			setIsUploading(false);
		}
	};

	const handleLoadSample = () => {
		setVideoFilename("sample_crash.mp4");
		setVideoUrl("/uploads/sample_crash.mp4");
		setVideoTitle("Sample Sports Match");
		setDuration(36.22);
		setProcessedVideoUrl(null);
		setProcessedFilename(null);
		setShortResults([]);
		setPreviewMode("raw");
		setVideoScale(100);
		setVideoPosition({ x: 0, y: 0 });
		handleDetectHighlights("sample_crash.mp4", aspectRatio === "9:16" ? "short" : "long", "Sample Sports Match");
	};

	const handleDeleteVideo = async () => {
		if (videoFilename && !videoFilename.startsWith("sample_")) {
			try {
				await fetch(`/api/upload?filename=${encodeURIComponent(videoFilename)}`, { method: "DELETE" });
			} catch {}
		}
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
