"use client";

import React, { useState, useEffect } from "react";
import CapCutTopNav from "@/components/CapCutTopNav";
import CapCutMediaLibrary from "@/components/CapCutMediaLibrary";
import CapCutPlayer from "@/components/CapCutPlayer";
import CapCutInspector from "@/components/CapCutInspector";

export default function SportsPage() {
	const [videoUrl, setVideoUrl] = useState(null);
	const [videoTitle, setVideoTitle] = useState("");
	const [duration, setDuration] = useState(0);
	const [currentTime, setCurrentTime] = useState(0);
	const [seekTime, setSeekTime] = useState(null);

	const [videoType, setVideoType] = useState("long");
	const [aspectRatio, setAspectRatio] = useState("16:9");
	const [editMode, setEditMode] = useState("auto");
	const [activeTopTab, setActiveTopTab] = useState("media");

	// Visual & Framing Controls (same defaults as Auto Clipper)
	const [blackBgLayer, setBlackBgLayer] = useState(true);
	const [videoScale, setVideoScale] = useState(94);
	const [videoPosition, setVideoPosition] = useState({ x: 0, y: 0 });
	const [overlayChroma, setOverlayChroma] = useState(true);
	const [autoTrim40s, setAutoTrim40s] = useState(false);
	const [trimStart, setTrimStart] = useState(0);
	const [trimEnd, setTrimEnd] = useState(0);
	const [cliffhangerHook, setCliffhangerHook] = useState({
		enabled: false,
		start: 0,
		end: 0,
		text: "WAIT FOR IT... 🔥",
	});

	const [mirror, setMirror] = useState(true);
	const [applyZoom, setApplyZoom] = useState(true);
	const [seamlessCut25s, setSeamlessCut25s] = useState(true);
	const [colorFilter, setColorFilter] = useState("cinematic");
	const [brightness, setBrightness] = useState(0.03);
	const [contrast, setContrast] = useState(1.05);
	const [saturation, setSaturation] = useState(1.08);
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

	// Audio, Caption & Speed (all 3 independent toggles default OFF)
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
	const [voiceoverVolume, setVoiceoverVolume] = useState(1.4);
	const [voiceProvider, setVoiceProvider] = useState("edge");
	const [selectedVoice, setSelectedVoice] = useState("en-US-ChristopherNeural");
	const [voiceRate, setVoiceRate] = useState(1.0);
	const [videoSpeed, setVideoSpeed] = useState(1.06);
	const [syncVoiceSpeed, setSyncVoiceSpeed] = useState(true);
	const [exportFps, setExportFps] = useState(30);

	// Clipper-style highlight cards & voice mode UI state
	const [highlightClips, setHighlightClips] = useState([]);
	const [autoClipVoiceMode, setAutoClipVoiceMode] = useState("dialogue");
	const [designNotice, setDesignNotice] = useState("");

	useEffect(() => {
		return () => {
			if (videoUrl && videoUrl.startsWith("blob:")) {
				URL.revokeObjectURL(videoUrl);
			}
		};
	}, [videoUrl]);

	const showDesignNotice = (msg) => {
		setDesignNotice(msg);
		setTimeout(() => {
			setDesignNotice((prev) => (prev === msg ? "" : prev));
		}, 3500);
	};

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

	// Local preview only (no upload/process API calls until user defines Sports behavior)
	const handleLocalFileSelect = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		if (videoUrl && videoUrl.startsWith("blob:")) {
			URL.revokeObjectURL(videoUrl);
		}
		setVideoUrl(URL.createObjectURL(file));
		setVideoTitle(file.name);
		setCurrentTime(0);
		setSeekTime(null);
		setVideoScale(94);
		setVideoPosition({ x: 0, y: 0 });
	};

	const handleLoadSample = () => {
		setVideoUrl("/uploads/sample_crash.mp4");
		setVideoTitle("Sample Sports Video");
		setDuration(36.22);
		setVideoScale(94);
		setVideoPosition({ x: 0, y: 0 });
	};

	const handleDeleteVideo = () => {
		if (videoUrl && videoUrl.startsWith("blob:")) {
			URL.revokeObjectURL(videoUrl);
		}
		setVideoUrl(null);
		setVideoTitle("");
		setDuration(0);
		setCurrentTime(0);
		setSeekTime(null);
		setHighlightClips([]);
		setVideoScale(94);
		setVideoPosition({ x: 0, y: 0 });
	};

	const handleOpenFolder = async () => {
		try {
			await fetch("/api/open-folder", { method: "POST" });
		} catch {}
	};

	return (
		<div className="h-screen w-screen overflow-hidden bg-[#0e0f12] text-slate-100 flex flex-col font-sans select-none">
			<CapCutTopNav
				projectTitle="Sports (1)"
				onExport={() => showDesignNotice("Sports ডিজাইন রেডি — পরের ধাপে এক্সপোর্ট যুক্ত হবে।")}
				isExporting={false}
				hasVideo={Boolean(videoUrl)}
				editMode={editMode}
				setEditMode={setEditMode}
				aspectRatio={aspectRatio}
				setAspectRatio={handleAspectRatioChange}
				videoType={videoType}
				setVideoType={handleVideoTypeChange}
				onOpenFolder={handleOpenFolder}
			/>

			<div className="flex-1 flex overflow-hidden">
				{/* Column 1: Exact Auto Clipper Media Shelf */}
				<div className="w-[410px] h-full shrink-0">
					<CapCutMediaLibrary
						category="sports"
						onFileUpload={handleLocalFileSelect}
						batchQueue={[]}
						onBatchUpload={() => showDesignNotice("Sports ব্যাচ ডিজাইন রেডি — পরের ধাপে অ্যাকশন যুক্ত হবে।")}
						onRemoveBatchItem={() => {}}
						onClearBatchQueue={() => {}}
						onProcessBatch={() => {}}
						isBatchProcessing={false}
						onLoadSample={handleLoadSample}
						onDeleteVideo={handleDeleteVideo}
						onDeleteRendered={() => {}}
						uploadedVideo={videoUrl}
						videoTitle={videoTitle}
						duration={duration}
						isUploading={false}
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
						onGenerateAutoCaptions={() => showDesignNotice("Sports ক্যাপশন পরের ধাপে যুক্ত হবে।")}
						onGenerateVoice={() => showDesignNotice("Sports ভয়েস পরের ধাপে যুক্ত হবে।")}
						isGeneratingVoice={false}
						voiceoverFileName={null}
						onCreateVideo={() => showDesignNotice("Sports ডিজাইন রেডি — পরবর্তী নির্দেশে কাজ যুক্ত হবে।")}
						isCreatingVideo={false}
						processedVideoUrl={null}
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

				{/* Column 2: Exact Auto Clipper Player Canvas */}
				<div className="flex-1 h-full min-w-0">
					<CapCutPlayer
						videoUrl={videoUrl}
						isUploading={false}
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
						defaultVideoScale={94}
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
						voiceoverFileName={null}
						voiceoverEnabled={voiceoverEnabled}
						voiceoverVolume={voiceoverVolume}
						bgmTrackName={bgmTrackName}
						bgmEnabled={bgmEnabled}
						bgmVolume={bgmVolume}
						onGenerateVoice={() => showDesignNotice("Sports ভয়েস পরের ধাপে যুক্ত হবে।")}
						isGeneratingVoice={false}
						onCreateVideo={() => showDesignNotice("Sports ডিজাইন রেডি — পরবর্তী নির্দেশে কাজ যুক্ত হবে।")}
						isCreatingVideo={false}
						creatingStatus=""
						processedVideoUrl={null}
						previewMode="raw"
						setPreviewMode={() => {}}
						onExport={() => showDesignNotice("Sports এক্সপোর্ট পরের ধাপে যুক্ত হবে।")}
						category="sports"
					/>
				</div>

				{/* Column 3: Exact Auto Clipper Right Inspector */}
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
						voiceoverFileName={null}
						setVoiceoverFileName={() => {}}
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
						videoFilename={videoUrl ? videoTitle || "sports_clip.mp4" : null}
						duration={duration}
						videoType={videoType}
						setVideoType={handleVideoTypeChange}
						processedVideoUrl={null}
						processedFilename={null}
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
						onRegenerateScript={() => showDesignNotice("Sports স্ক্রিপ্ট পরের ধাপে যুক্ত হবে।")}
						isGeneratingScript={false}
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
						isDetectingHighlights={false}
						highlightDetectSource=""
						onDetectHighlights={() => showDesignNotice("Sports হাইলাইট ডিটেকশন পরের ধাপে যুক্ত হবে।")}
						autoClipVoiceMode={autoClipVoiceMode}
						setAutoClipVoiceMode={setAutoClipVoiceMode}
						detectedCharacters={[]}
						shortResults={[]}
						onSelectShort={() => {}}
					/>
				</div>
			</div>

			{designNotice && (
				<div className="fixed bottom-4 right-4 z-50 bg-[#141923] border border-[#00e5ff]/60 text-[#00e5ff] px-3.5 py-2 rounded-lg text-xs font-bold shadow-2xl">
					⚽ {designNotice}
				</div>
			)}
		</div>
	);
}
