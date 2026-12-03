"use client";

import React, { useState, useEffect } from "react";
import {
	Shield,
	VolumeX,
	Volume2,
	Music,
	Bot,
	Sparkles,
	Mic,
	Key,
	CheckCircle2,
	FlipHorizontal,
	ZoomIn,
	Palette,
	CheckSquare,
	Sliders,
	Video,
	Wand2,
	Layers,
	ChevronDown,
	Zap,
	FileText,
	RefreshCw,
	FolderOpen,
	Film,
	Check,
	Heart,
	Scissors,
	Play,
	Plus,
	Trash2,
	Monitor,
	Smartphone,
	Loader2,
	Download,
} from "lucide-react";
import CapCutCompositionTracks from "./CapCutCompositionTracks";

export default function CapCutInspector({
	// Mode Switcher Props
	editMode = "auto",
	setEditMode,
	// Right Editing Checklist States
	mirror,
	setMirror,
	applyZoom,
	setApplyZoom,
	colorFilter,
	setColorFilter,
	brightness,
	setBrightness,
	contrast,
	setContrast,
	saturation,
	setSaturation,
	muteOriginalAudio,
	setMuteOriginalAudio,
	originalAudioVolume = 1.0,
	setOriginalAudioVolume,
	bgmEnabled,
	setBgmEnabled,
	bgmTrackName,
	setBgmTrackName,
	bgmVolume = 0.12,
	setBgmVolume,
	metadataClean = true,
	setMetadataClean,
	voiceoverEnabled,
	setVoiceoverEnabled,
	voiceoverFileName,
	setVoiceoverFileName,
	voiceoverVolume = 1.4,
	setVoiceoverVolume,
	voiceProvider = "edge",
	setVoiceProvider,
	selectedVoice = "en-US-ChristopherNeural",
	setSelectedVoice,
	voiceRate = 1.0,
	setVoiceRate,
	videoSpeed = 1.10,
	setVideoSpeed,
	syncVoiceSpeed = true,
	setSyncVoiceSpeed,
	videoTitle,
	videoFilename,
	duration = 36,
	videoType = "shorts",
	setVideoType,
	processedVideoUrl = null,
	processedFilename = null,
	blackBgLayer = true,
	setBlackBgLayer,
	videoScale = 100,
	setVideoScale,
	videoPosition = { x: 0, y: 0 },
	setVideoPosition,
	overlayChroma = true,
	setOverlayChroma,
	seamlessCut25s = true,
	setSeamlessCut25s,
	currentScript = "",
	setCurrentScript,
	onRegenerateScript,
	isGeneratingScript = false,
	autoCaption,
	setAutoCaption,
	exportFps = 30,
	setExportFps,
	onOpenFolder,
	category = "main",
	magicOutroEnabled = true,
	setMagicOutroEnabled,
	ctaOverlaysEnabled = true,
	setCtaOverlaysEnabled,
	magicClipFilename = "default_magic_outro.mp4",
	setMagicClipFilename,
	aspectRatio = "9:16",
	setAspectRatio,
	currentTime = 0,
	onSeek,
	highlightClips = [],
	setHighlightClips,
	isDetectingHighlights = false,
	highlightDetectSource = "",
	onDetectHighlights,
	autoClipVoiceMode = "dialogue",
	setAutoClipVoiceMode,
	detectedCharacters = [],
	shortResults = [],
	onSelectShort,
	bottomMedia = { enabled: false, position: "bottom", filename: null, url: null, type: "image", mute: true, title: "" },
	setBottomMedia,
	onUploadBottomMedia,
	isUploadingBottomMedia = false,
	overlaysEnabled = false,
	setOverlaysEnabled,
	overlayLayers = [],
	selectedOverlayId = null,
	onSelectOverlayLayer,
	onUploadOverlayLayer,
	isUploadingOverlay = false,
	onMoveOverlayLayer,
	onUpdateOverlayLayer,
	onRemoveOverlayLayer,
	onClearOverlayLayers,
}) {
	const [activeTopTab, setActiveTopTab] = useState("video"); // 'video', 'voice', 'animation', 'adjustment'
	const [activeSubTab, setActiveSubTab] = useState("basic"); // 'basic', 'cutout', 'mask'

	// Mock Basic Transform States (authentic CapCut controls)
	const [inspectorScale, setInspectorScale] = useState(100);
	const [posX, setPosX] = useState(0);
	const [posY, setPosY] = useState(0);
	const [rotateDeg, setRotateDeg] = useState(0);
	const [blendMode, setBlendMode] = useState("Normal");
	const [opacityVal, setOpacityVal] = useState(100);

	// AI Script States
	const [scriptText, setScriptText] = useState("");
	const [selectedModel, setSelectedModel] = useState("auto");
	const [selectedLanguage, setSelectedLanguage] = useState("bn");

	// ElevenLabs States
	const [elevenApiKey, setElevenApiKey] = useState("");
	const [showCustomScriptModal, setShowCustomScriptModal] = useState(false);
	const [elevenVoiceId, setElevenVoiceId] = useState("21m00Tcm4TlvDq8ikWAM");
	const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);

	useEffect(() => {
		if (typeof window !== "undefined") {
			const saved = localStorage.getItem("studio_elevenlabs_key");
			if (saved) setElevenApiKey(saved);
		}
	}, []);

	const handleElevenApiKeyChange = (val) => {
		setElevenApiKey(val);
		if (typeof window !== "undefined") {
			localStorage.setItem("studio_elevenlabs_key", val);
		}
	};

	const handleGenerateScript = async () => {
		setIsGeneratingScript(true);
		try {
			const res = await fetch("/api/ai/script", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					prompt: videoTitle || "ভিডিওটির ড্রামাটিক ধারাভাষ্য",
					language: selectedLanguage,
					provider: selectedModel,
					videoTitle,
					videoFilename,
					videoType,
					duration,
				}),
			});
			const data = await res.json();
			if (data.script) setScriptText(data.script);
		} catch (err) {
			alert(err.message);
		} finally {
			setIsGeneratingScript(false);
		}
	};

	const handleGenerateVoice = async () => {
		setIsGeneratingVoice(true);
		try {
			let textToSynthesize = scriptText?.trim();
			if (!textToSynthesize) {
				const sRes = await fetch("/api/ai/script", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						videoFilename,
						duration: duration || 36,
						prompt: videoTitle || (selectedVoice?.startsWith("bn-") ? "ভিডিওটির ড্রামাটিক ক্লাইম্যাক্স ও ধারাভাষ্য" : "Dramatic viral commentary of this scene"),
						language: selectedVoice?.startsWith("bn-") ? "bn" : "en",
					}),
				});
				const sData = await sRes.json();
				textToSynthesize = sData.script || (selectedVoice?.startsWith("bn-") ? "এই ভিডিওটির শেষ পর্যন্ত দেখুন, যা ঘটবে তা কল্পনার বাইরে!" : "Wait until you see what happens next in this incredible video! Watch closely right now!");
				setScriptText(textToSynthesize);
			}

			const res = await fetch("/api/ai/tts", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					text: textToSynthesize,
					provider: voiceProvider,
					voice: selectedVoice,
					voiceId: selectedVoice,
					apiKey: elevenApiKey || undefined,
					rate: voiceRate,
				}),
			});
			const data = await res.json();
			if (data.success && data.fileName) {
				setVoiceoverFileName(data.fileName);
				setVoiceoverEnabled(true);
			} else {
				alert(data.error || "Failed to generate voiceover");
			}
		} catch (err) {
			alert(err.message);
		} finally {
			setIsGeneratingVoice(false);
		}
	};

	return (
		<div className="h-full flex flex-col bg-[#141518] border-l border-[#212328] select-none text-xs overflow-hidden">
			{/* Top Bar: Mode Switcher Header */}
			<div className="h-10 bg-[#16171b] border-b border-[#212328] px-3 flex items-center justify-between text-slate-400 shrink-0">
				<div className="flex items-center gap-1.5 min-w-0">
					{category === "magic" ? (
						<>
							<Wand2 className="w-3.5 h-3.5 shrink-0 text-fuchsia-400" />
							<span className="font-bold text-white text-[11px] truncate">
								Magic Video Studio
							</span>
							<span className="text-[9px] text-fuchsia-300 font-mono bg-fuchsia-500/15 px-1.5 py-0.5 rounded border border-fuchsia-500/40 font-bold ml-1">
								Original Quality
							</span>
						</>
					) : (
						<>
							<Shield className={`w-3.5 h-3.5 shrink-0 ${editMode === "auto" ? "text-emerald-400" : "text-[#00e5ff]"}`} />
							<span className="font-bold text-white text-[11px] truncate">
								{editMode === "auto" ? "Auto Anti-Copyright" : "Manual Anti-Copyright"}
							</span>
						</>
					)}
				</div>

				{/* ⚡ Auto vs ⚙️ Manual Mode Switcher Pill (Non-magic only) */}
				{category !== "magic" && (
					<div className="flex items-center bg-[#0e1014] p-0.5 rounded-lg border border-[#262933] shrink-0">
						<button
							type="button"
							onClick={() => setEditMode && setEditMode("auto")}
							className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
								editMode === "auto"
									? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 shadow-sm"
									: "text-slate-400 hover:text-white"
							}`}
							title="Auto Mode: All 8 safeguards automatically applied"
						>
							<Zap className="w-3 h-3 text-emerald-400" />
							<span>Auto</span>
						</button>

						<button
							type="button"
							onClick={() => setEditMode && setEditMode("manual")}
							className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
								editMode === "manual"
									? "bg-[#00e5ff]/20 text-[#00e5ff] border border-[#00e5ff]/50 shadow-sm"
									: "text-slate-400 hover:text-white"
							}`}
							title="Manual Mode: Manually check, uncheck and adjust sliders"
						>
							<Sliders className="w-3 h-3 text-[#00e5ff]" />
							<span>Manual</span>
						</button>
					</div>
				)}
			</div>

			{/* 4 Tracks / Layers (V1, A1, A2, B1) Fixed Top Accordion with Down Arrow */}
			<div className="p-2.5 pb-0 shrink-0">
				<CapCutCompositionTracks
					videoTitle={videoTitle}
					videoFilename={videoFilename}
					processedVideoUrl={processedVideoUrl}
					processedFilename={processedFilename}
					duration={duration}
					voiceoverFileName={voiceoverFileName}
					selectedVoice={selectedVoice}
					bgmTrackName={bgmTrackName}
					bgmEnabled={bgmEnabled}
					blackBgLayer={blackBgLayer}
					initialOpen={false}
					category={category}
				/>
			</div>

			{/* Content Area */}
			<div className="flex-1 p-3 overflow-y-auto flex flex-col gap-3 text-slate-300">
				<div className="flex flex-col gap-3">
					{/* Quick Independent Audio, Caption & Matched Speed Controls (Always visible in BOTH Auto & Manual modes) */}
					{category !== "magic" && (
						<div className="bg-[#14171f] border border-[#2a3140] rounded-xl p-2.5 flex flex-col gap-2 shadow-md">
							<div className="flex items-center justify-between">
								<span className="text-[10.5px] font-bold text-white flex items-center gap-1.5">
									<Sliders className="w-3.5 h-3.5 text-[#00e5ff]" />
									<span>Voice, Caption & Speed ({editMode === "auto" ? "Auto" : "Manual"})</span>
								</span>
								<span className="text-[9px] font-mono text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-500/35">
									⚡ {Number(videoSpeed || 1.06).toFixed(2)}x Synced
								</span>
							</div>

							{/* 3 Independent Feature Toggle Buttons: Original Voice | AI Voice | Auto Caption */}
							<div className="grid grid-cols-3 gap-1.5">
								{/* 1. Original Voice Button */}
								<button
									type="button"
									onClick={() => setMuteOriginalAudio && setMuteOriginalAudio(!muteOriginalAudio)}
									className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
										!muteOriginalAudio
											? "bg-emerald-500/20 text-emerald-300 border-emerald-500/60 shadow-sm"
											: "bg-[#1a1d26] text-slate-400 border-[#2b2f3d] hover:text-white"
									}`}
									title="মূল ভিডিওর অরিজিনাল সাউন্ড চালু বা বন্ধ রাখুন"
								>
									<span>{!muteOriginalAudio ? "🔊 Original ON" : "🔇 Original OFF"}</span>
									<span className="text-[8.5px] font-normal opacity-80">মূল ভয়েস</span>
								</button>

								{/* 2. Our AI Voice Button */}
								<button
									type="button"
									onClick={() => setVoiceoverEnabled && setVoiceoverEnabled(!voiceoverEnabled)}
									className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
										voiceoverEnabled
											? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60 shadow-sm"
											: "bg-[#1a1d26] text-slate-400 border-[#2b2f3d] hover:text-white"
									}`}
									title="আমাদের দেওয়া AI/ডায়ালগ ভয়েস চালু বা বন্ধ রাখুন"
								>
									<span>{voiceoverEnabled ? "🎙️ AI Voice ON" : "🚫 AI Voice OFF"}</span>
									<span className="text-[8.5px] font-normal opacity-80">আমাদের ভয়েস</span>
								</button>

								{/* 3. Auto Caption ON/OFF Button */}
								<button
									type="button"
									onClick={() =>
										setAutoCaption &&
										setAutoCaption((prev) => ({ ...(prev || {}), enabled: !prev?.enabled }))
									}
									className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
										autoCaption?.enabled
											? "bg-amber-500/20 text-amber-300 border-amber-500/60 shadow-sm"
											: "bg-[#1a1d26] text-slate-400 border-[#2b2f3d] hover:text-white"
									}`}
									title="ক্যাপশন চালু বা বন্ধ রাখুন"
								>
									<span>{autoCaption?.enabled ? "💬 Caption ON" : "💬 Caption OFF"}</span>
									<span className="text-[8.5px] font-normal opacity-80">
										{autoCaption?.mode === "manual" ? "Manual Mode" : "Auto Mode"}
									</span>
								</button>
							</div>

							{/* Auto vs Manual Caption Mode Separator (Always accessible!) */}
							{autoCaption?.enabled && (
								<div className="flex flex-col gap-1.5 bg-[#0f1219] p-1.5 rounded-lg border border-[#222836]">
									<div className="flex items-center justify-between gap-1.5">
										<span className="text-[9.5px] text-slate-400 font-semibold">ক্যাপশন ধরন (Caption):</span>
										<div className="grid grid-cols-2 gap-1 bg-[#161a24] p-0.5 rounded border border-[#262c3a]">
											<button
												type="button"
												onClick={() =>
													setAutoCaption &&
													setAutoCaption((prev) => ({ ...(prev || {}), mode: "auto" }))
												}
												className={`px-2 py-0.5 rounded text-[9.5px] font-bold transition-all cursor-pointer ${
													autoCaption?.mode !== "manual"
														? "bg-amber-500/25 text-amber-300 border border-amber-500/50"
														: "text-slate-400 hover:text-white"
												}`}
											>
												⚡ Auto Caption
											</button>
											<button
												type="button"
												onClick={() =>
													setAutoCaption &&
													setAutoCaption((prev) => ({ ...(prev || {}), mode: "manual" }))
												}
												className={`px-2 py-0.5 rounded text-[9.5px] font-bold transition-all cursor-pointer ${
													autoCaption?.mode === "manual"
														? "bg-[#00e5ff]/25 text-[#00e5ff] border border-[#00e5ff]/50"
														: "text-slate-400 hover:text-white"
												}`}
											>
												✏️ Manual Caption
											</button>
										</div>
									</div>

									{/* Manual Custom Caption Quick Editor when Caption Mode is 'manual' */}
									{autoCaption?.mode === "manual" && (
										<div className="flex flex-col gap-1 pt-1 border-t border-[#1e2533]">
											<textarea
												rows={2}
												placeholder="প্রতি লাইনে নিজের ক্যাপশন লিখুন (স্বয়ংক্রিয়ভাবে সময়ে ভাগ হয়ে বসবে)..."
												value={
													Array.isArray(autoCaption?.segments) && autoCaption.segments.length > 0
														? autoCaption.segments.map((s) => s.text).join("\n")
														: ""
												}
												onChange={(e) => {
													if (!setAutoCaption) return;
													const lines = e.target.value.split("\n");
													const spanDur = Math.max(4, Number(duration) || 30);
													const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
													const perSeg = nonEmpty.length > 0 ? spanDur / nonEmpty.length : 3;
													const segs = nonEmpty.map((txt, idx) => ({
														start: Number((idx * perSeg).toFixed(2)),
														end: Number(((idx + 1) * perSeg).toFixed(2)),
														text: txt,
													}));
													setAutoCaption((prev) => ({
														...(prev || {}),
														enabled: true,
														mode: "manual",
														segments: segs,
													}));
												}}
												className="w-full bg-[#151923] border border-[#2a3142] focus:border-[#00e5ff] rounded px-2 py-1 text-[10px] text-slate-200 resize-none focus:outline-none"
											/>
											<span className="text-[8.5px] text-slate-400">
												Manual মোডে ক্যাপশন AI দিয়ে পরিবর্তন হবে না ({autoCaption?.segments?.length || 0}টি লাইন)
											</span>
										</div>
									)}
								</div>
							)}

							{/* Original Sound Quick Volume when Original Voice is ON */}
							{!muteOriginalAudio && (
								<div className="flex items-center justify-between text-[9.5px] bg-[#0e1514] px-2 py-1 rounded border border-emerald-500/35">
									<span className="text-emerald-300 font-semibold">Original Sound Vol:</span>
									<div className="flex items-center gap-2">
										<input
											type="range"
											min={0.1}
											max={1.5}
											step={0.05}
											value={Number(originalAudioVolume) || 1.0}
											onChange={(e) => setOriginalAudioVolume && setOriginalAudioVolume(Number(e.target.value))}
											className="w-20 accent-emerald-400 h-1 bg-[#252834] rounded cursor-pointer"
										/>
										<span className="font-mono text-emerald-300 w-8 text-right font-bold">
											{Math.round((Number(originalAudioVolume) || 1.0) * 100)}%
										</span>
									</div>
								</div>
							)}

							{/* Video + Voice Synced Speed > 1.0x Presets */}
							<div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#222836]">
								<span className="text-[9.5px] text-slate-400 font-semibold">Video + Voice স্পিড:</span>
								<div className="flex items-center gap-1">
									{[1.05, 1.06, 1.1, 1.15].map((sp) => (
										<button
											key={sp}
											type="button"
											onClick={() => setVideoSpeed && setVideoSpeed(sp)}
											className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border transition-all cursor-pointer ${
												Math.abs((Number(videoSpeed) || 1.06) - sp) < 0.015
													? "bg-[#00e5ff]/25 text-[#00e5ff] border-[#00e5ff]/60"
													: "bg-[#181c26] text-slate-400 border-[#282e3d] hover:text-white"
											}`}
										>
											{sp.toFixed(2)}x
										</button>
									))}
								</div>
							</div>
						</div>
					)}

					{/* Unified Clean Card: Overlay Layer + 80% / 20% Split Layout (All Layer Ordering & Presets in 1 Place, Default OFF) */}
					{(() => {
						const hasSplit = Boolean(bottomMedia?.enabled);
						const activeCount = overlayLayers.length + (hasSplit && bottomMedia?.url ? 1 : 0);
						const panelOpen = Boolean(overlaysEnabled || hasSplit);
						return (
							<div className="bg-[#14171f] border border-[#2a3140] rounded-xl p-2.5 flex flex-col gap-2 shadow-md">
								<div className="flex items-center justify-between gap-2">
									<div className="flex items-center gap-1.5 min-w-0">
										<Layers className="w-3.5 h-3.5 text-[#00e5ff] shrink-0" />
										<div className="flex flex-col leading-tight min-w-0">
											<span className="text-[10.5px] font-bold text-white truncate">Overlay Layer &amp; 80% / 20% Split</span>
											<span className="text-[8.5px] text-slate-400 truncate">একটার ওপরে আরেকটা বা ৮০/২০ (ডিফল্ট OFF)</span>
										</div>
									</div>
									<div className="flex items-center gap-1 shrink-0">
										{activeCount > 0 && (
											<button
												type="button"
												onClick={() => {
													if (onClearOverlayLayers) onClearOverlayLayers();
													if (setBottomMedia) {
														setBottomMedia((prev) => ({ ...(prev || {}), enabled: false, filename: null, url: null, title: "" }));
													}
												}}
												className="px-2 py-1 rounded-md text-[9.5px] font-bold bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 transition-all cursor-pointer shrink-0"
												title="সব ওভারলে ও স্প্লিট মুছে ফেলুন"
											>
												✕ সব মুছুন
											</button>
										)}
										<button
											type="button"
											onClick={() => {
												const next = !panelOpen;
												if (setOverlaysEnabled) setOverlaysEnabled(next);
												if (!next && setBottomMedia) {
													setBottomMedia((prev) => ({ ...(prev || {}), enabled: false }));
												}
											}}
											className={`px-2.5 py-1 rounded-md text-[10px] font-bold border transition-all cursor-pointer shrink-0 ${
												panelOpen
													? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60 shadow-sm"
													: "bg-[#1a1d26] text-slate-400 border-[#2b2f3d] hover:text-white"
											}`}
										>
											{panelOpen ? `✓ ON (${activeCount})` : "🚫 OFF"}
										</button>
									</div>
								</div>

								{panelOpen && (
									<div className="flex flex-col gap-2 bg-[#0f1219] p-2 rounded-lg border border-[#222836]">
										<label className="w-full py-1.5 px-2.5 rounded-lg border border-dashed border-[#00e5ff]/45 hover:border-[#00e5ff] bg-[#131a24] text-[10px] font-bold text-[#00e5ff] flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
											<span>{isUploadingOverlay ? "আপলোড হচ্ছে..." : "➕ ওভারলে ছবি বা ভিডিও যোগ করুন"}</span>
											<input
												type="file"
												accept="video/*,image/*"
												onChange={(e) => {
													if (onUploadOverlayLayer) onUploadOverlayLayer(e);
													e.target.value = "";
												}}
												className="hidden"
											/>
										</label>

										{overlayLayers.length === 0 ? (
											<div className="text-[9.5px] text-slate-400 text-center py-0.5">
												বামের কার্ডে &ldquo;🎭 + Overlay উপরে&rdquo; চাপুন বা এখান থেকে আপলোড দিন
											</div>
										) : (
											<div className="flex flex-col gap-1.5 max-h-72 overflow-y-auto pr-0.5">
												{overlayLayers.map((layer, lIdx) => {
													const isTopMost = lIdx === overlayLayers.length - 1;
													const isSelected = selectedOverlayId === layer.id;
													return (
														<div
															key={layer.id}
															onClick={() => onSelectOverlayLayer && onSelectOverlayLayer(layer.id)}
															className={`rounded-lg p-2 flex flex-col gap-1.5 text-[9.5px] border transition-colors cursor-pointer ${
																isSelected
																	? "bg-[#182230] border-[#00e5ff]"
																	: "bg-[#161a24] border-[#292d3d] hover:border-slate-500"
															}`}
														>
															<div className="flex items-center justify-between gap-1">
																<div className="flex items-center gap-1 min-w-0">
																	<span className={`px-1 py-0.5 rounded font-mono text-[8px] font-bold ${
																		isTopMost ? "bg-[#00e5ff]/20 text-[#00e5ff] border border-[#00e5ff]/50" : "bg-slate-800 text-slate-300"
																	}`}>
																		{isTopMost && overlayLayers.length > 1 ? "TOP" : `L${lIdx + 1}`}
																	</span>
																	<span className="text-slate-200 truncate font-medium">{layer.title}</span>
																</div>
																<div
																	className="flex items-center gap-0.5 shrink-0"
																	onClick={(e) => e.stopPropagation()}
																>
																	<button
																		type="button"
																		disabled={isTopMost}
																		onClick={() => onMoveOverlayLayer && onMoveOverlayLayer(layer.id, 1)}
																		className="px-1 py-0.5 rounded bg-[#232736] hover:bg-[#00e5ff]/30 text-slate-200 disabled:opacity-30 cursor-pointer text-[8.5px]"
																		title="উপরে আনুন"
																	>
																		▲
																	</button>
																	<button
																		type="button"
																		disabled={lIdx === 0}
																		onClick={() => onMoveOverlayLayer && onMoveOverlayLayer(layer.id, -1)}
																		className="px-1 py-0.5 rounded bg-[#232736] hover:bg-slate-700 text-slate-200 disabled:opacity-30 cursor-pointer text-[8.5px]"
																		title="নিচে পাঠান"
																	>
																		▼
																	</button>
																	{layer.type === "video" && (
																		<button
																			type="button"
																			onClick={() =>
																				onUpdateOverlayLayer &&
																				onUpdateOverlayLayer(layer.id, { mute: layer.mute === false })
																			}
																			className="px-1 py-0.5 rounded bg-[#1d222e] text-slate-300 cursor-pointer text-[8.5px]"
																			title="সাউন্ড মিউট/চালু"
																		>
																			{layer.mute !== false ? "🔇" : "🔊"}
																		</button>
																	)}
																	<button
																		type="button"
																		onClick={() => onRemoveOverlayLayer && onRemoveOverlayLayer(layer.id)}
																		className="px-1.5 py-0.5 rounded bg-[#2c151a] hover:bg-red-600 text-red-400 hover:text-white cursor-pointer text-[8.5px] font-bold"
																		title="রিমুভ করুন"
																	>
																		✕
																	</button>
																</div>
															</div>

															{/* One-Click Placement Presets */}
															<div
																className="grid grid-cols-6 gap-1 text-[8px] font-bold"
																onClick={(e) => e.stopPropagation()}
															>
																{[
																	{ label: "100%", patch: { x: 50, y: 50, scale: 100, heightPct: 100, fit: "cover" } },
																	{ label: "Top80", patch: { x: 50, y: 40, scale: 100, heightPct: 80, fit: "cover" } },
																	{ label: "Bot80", patch: { x: 50, y: 60, scale: 100, heightPct: 80, fit: "cover" } },
																	{ label: "Top20", patch: { x: 50, y: 10, scale: 100, heightPct: 20, fit: "cover" } },
																	{ label: "Bot20", patch: { x: 50, y: 90, scale: 100, heightPct: 20, fit: "cover" } },
																	{ label: "Free", patch: { x: 50, y: 50, scale: 55, heightPct: null, fit: "contain" } },
																].map((preset) => (
																	<button
																		key={preset.label}
																		type="button"
																		onClick={() => onUpdateOverlayLayer && onUpdateOverlayLayer(layer.id, preset.patch)}
																		className="py-0.5 rounded bg-[#202634] hover:bg-[#00e5ff] hover:text-black text-slate-300 cursor-pointer transition-colors"
																	>
																		{preset.label}
																	</button>
																))}
															</div>

															<div
																className="grid grid-cols-2 gap-2 items-center text-[8.5px] text-slate-400"
																onClick={(e) => e.stopPropagation()}
															>
																<label className="flex items-center gap-1">
																	<span>Size {Math.round(layer.scale || 55)}%</span>
																	<input
																		type="range"
																		min={10}
																		max={150}
																		value={Math.round(layer.scale || 55)}
																		onChange={(e) =>
																			onUpdateOverlayLayer &&
																			onUpdateOverlayLayer(layer.id, { scale: Number(e.target.value), heightPct: null, fit: "contain" })
																		}
																		className="w-full accent-[#00e5ff] h-1 cursor-pointer"
																	/>
																</label>
																<label className="flex items-center gap-1">
																	<span>Opac {Math.round(layer.opacity ?? 100)}%</span>
																	<input
																		type="range"
																		min={10}
																		max={100}
																		value={Math.round(layer.opacity ?? 100)}
																		onChange={(e) =>
																			onUpdateOverlayLayer &&
																			onUpdateOverlayLayer(layer.id, { opacity: Number(e.target.value) })
																		}
																		className="w-full accent-[#00e5ff] h-1 cursor-pointer"
																	/>
																</label>
															</div>
														</div>
													);
												})}
											</div>
										)}

										{/* Compact 80% / 20% Main Split Option Inside Same Card */}
										<div className="pt-1.5 border-t border-[#1e2433] flex flex-col gap-1.5">
											<div className="flex items-center justify-between text-[9px] text-slate-400">
												<span className="font-bold text-slate-300">80% / 20% Main Split:</span>
												<div className="flex items-center gap-1">
													<button
														type="button"
														onClick={() => setBottomMedia && setBottomMedia((prev) => ({ ...(prev || {}), enabled: false }))}
														className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
															!hasSplit ? "bg-slate-700 text-white" : "bg-[#171c26] text-slate-400 hover:text-white"
														}`}
													>
														OFF
													</button>
													<button
														type="button"
														onClick={() => setBottomMedia && setBottomMedia((prev) => ({ ...(prev || {}), enabled: true, position: "bottom" }))}
														className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
															hasSplit && bottomMedia?.position !== "top"
																? "bg-[#00e5ff]/25 text-[#00e5ff] border border-[#00e5ff]/50"
																: "bg-[#171c26] text-slate-400 hover:text-white"
														}`}
													>
														Bot 20%
													</button>
													<button
														type="button"
														onClick={() => setBottomMedia && setBottomMedia((prev) => ({ ...(prev || {}), enabled: true, position: "top" }))}
														className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
															hasSplit && bottomMedia?.position === "top"
																? "bg-[#00e5ff]/25 text-[#00e5ff] border border-[#00e5ff]/50"
																: "bg-[#171c26] text-slate-400 hover:text-white"
														}`}
													>
														Top 20%
													</button>
												</div>
											</div>
											{hasSplit && (
												<div className="flex items-center gap-1.5">
													<label className="flex-1 py-1 px-2 rounded border border-dashed border-[#00e5ff]/40 bg-[#141a24] text-[9px] font-bold text-[#00e5ff] text-center cursor-pointer truncate">
														<span>
															{isUploadingBottomMedia
																? "আপলোড হচ্ছে..."
																: bottomMedia?.url
																	? `✓ ${bottomMedia.title || bottomMedia.filename}`
																	: `📤 ${bottomMedia?.position === "top" ? "উপরের" : "নিচের"} ২০% ফাইল দিন`}
														</span>
														<input
															type="file"
															accept="video/*,image/*"
															onChange={(e) => {
																if (onUploadBottomMedia) onUploadBottomMedia(e);
																e.target.value = "";
															}}
															className="hidden"
														/>
													</label>
													{bottomMedia?.type === "video" && bottomMedia?.url && (
														<button
															type="button"
															onClick={() => setBottomMedia && setBottomMedia((prev) => ({ ...(prev || {}), mute: prev?.mute === false }))}
															className="px-1.5 py-1 rounded bg-[#1a202c] text-slate-200 text-[9px] cursor-pointer"
														>
															{bottomMedia.mute !== false ? "🔇" : "🔊"}
														</button>
													)}
													{bottomMedia?.url && (
														<button
															type="button"
															onClick={() => setBottomMedia && setBottomMedia((prev) => ({ ...(prev || {}), filename: null, url: null, title: "" }))}
															className="px-1.5 py-1 rounded bg-rose-950/60 hover:bg-rose-600 text-rose-300 hover:text-white text-[9px] font-bold cursor-pointer"
														>
															✕
														</button>
													)}
												</div>
											)}
										</div>
									</div>
								)}
							</div>
						);
					})()}

					{/* ✂️ Auto Clipper / Sports Important Parts Card */}
					{(category === "long" || category === "sports") && (
						<div className="bg-[#121822] border border-[#00e5ff]/50 rounded-xl p-3 flex flex-col gap-2.5 shadow-xl">
							<div className="flex items-center justify-between pb-2 border-b border-[#223042]">
								<div className="flex items-center gap-1.5 text-xs font-bold text-white">
									<Scissors className="w-4 h-4 text-[#00e5ff]" />
									<span>{category === "sports" ? "Sports (গুরুত্বপূর্ণ অংশ)" : "Auto Clipper (গুরুত্বপূর্ণ অংশ)"}</span>
								</div>
								<span className="text-[9px] text-[#00e5ff] font-mono bg-[#00e5ff]/15 px-2 py-0.5 rounded-full border border-[#00e5ff]/40 font-bold">
									{aspectRatio === "9:16" ? "3-5 Shorts (9:16)" : "1 Long Video (16:9)"}
								</span>
							</div>

							{/* Long (16:9) & Short (9:16) Mode Switcher */}
							<div className="grid grid-cols-2 gap-1.5 bg-[#0c1017] p-1 rounded-lg border border-[#1f2b3a]">
								<button
									type="button"
									onClick={() => {
										const wasShort = aspectRatio === "9:16";
										if (setAspectRatio) setAspectRatio("16:9");
										if (setVideoType) setVideoType("long");
										if (wasShort && videoFilename && onDetectHighlights && !isDetectingHighlights) {
											onDetectHighlights(videoFilename, "long");
										}
									}}
									className={`py-1.5 px-2 rounded-md text-[10.5px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
										aspectRatio !== "9:16"
											? "bg-[#00e5ff] text-black shadow"
											: "text-slate-300 hover:text-white hover:bg-[#161e2b]"
									}`}
								>
									<Monitor className="w-3.5 h-3.5" />
									<span>1 Long (16:9)</span>
								</button>
								<button
									type="button"
									onClick={() => {
										const wasLong = aspectRatio !== "9:16";
										if (setAspectRatio) setAspectRatio("9:16");
										if (setVideoType) setVideoType("shorts");
										if (wasLong && videoFilename && onDetectHighlights && !isDetectingHighlights) {
											onDetectHighlights(videoFilename, "short");
										}
									}}
									className={`py-1.5 px-2 rounded-md text-[10.5px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
										aspectRatio === "9:16"
											? "bg-[#00e5ff] text-black shadow"
											: "text-slate-300 hover:text-white hover:bg-[#161e2b]"
									}`}
								>
									<Smartphone className="w-3.5 h-3.5" />
									<span>3-5 Shorts (9:16)</span>
								</button>
							</div>

							{/* Multi-Character Dialogue vs Single Narrator Switcher */}
							<div className="flex flex-col gap-1 bg-[#0c1017] p-1.5 rounded-lg border border-[#1f2b3a]">
								<div className="flex items-center justify-between px-0.5 text-[9.5px] text-slate-400">
									<span className="font-semibold text-slate-300">ভয়েস ধরন (Voice Mode)</span>
									<span className="font-mono text-[#00e5ff]">
										{autoClipVoiceMode === "dialogue" ? "সব চরিত্র কথা বলবে" : "১ জন গল্প বলবে"}
									</span>
								</div>
								<div className="grid grid-cols-2 gap-1.5">
									<button
										type="button"
										onClick={() => setAutoClipVoiceMode && setAutoClipVoiceMode("dialogue")}
										className={`py-1 px-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
											autoClipVoiceMode === "dialogue"
												? "bg-emerald-500/25 text-emerald-300 border border-emerald-500/60 shadow-sm"
												: "text-slate-400 hover:text-white bg-[#121822]"
										}`}
									>
										<span>🎭</span>
										<span>চরিত্রের সংলাপ</span>
									</button>
									<button
										type="button"
										onClick={() => setAutoClipVoiceMode && setAutoClipVoiceMode("narrator")}
										className={`py-1 px-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
											autoClipVoiceMode !== "dialogue"
												? "bg-[#00e5ff]/20 text-[#00e5ff] border border-[#00e5ff]/50 shadow-sm"
												: "text-slate-400 hover:text-white bg-[#121822]"
										}`}
									>
										<span>🎙️</span>
										<span>একক ন্যারেটর</span>
									</button>
								</div>
							</div>

							{/* Detected Speaking Characters Roster */}
							{autoClipVoiceMode === "dialogue" && Array.isArray(detectedCharacters) && detectedCharacters.length > 0 && (
								<div className="flex flex-col gap-1 bg-[#0e1a1b] p-2 rounded-lg border border-emerald-500/35">
									<div className="flex items-center justify-between text-[9.5px]">
										<span className="font-bold text-emerald-300">
											সনাক্তকৃত কথা বলা চরিত্র ({detectedCharacters.length} জন)
										</span>
										<span className="text-[8.5px] text-slate-400 font-mono">আলাদা কণ্ঠ</span>
									</div>
									<div className="flex flex-wrap gap-1">
										{detectedCharacters.map((ch) => (
											<span
												key={ch.speakerId || ch.id}
												className="px-1.5 py-0.5 rounded bg-[#14282b] border border-emerald-500/30 text-[9.5px] text-slate-200 flex items-center gap-1"
												title={`Voice: ${ch.voice} (${ch.pitch || "+0Hz"})`}
											>
												<span>{ch.gender === "female" ? "👩" : "👨"}</span>
												<span className="font-semibold">{ch.speakerName || ch.name}</span>
											</span>
										))}
									</div>
								</div>
							)}

							{/* AI Scan Action */}
							<button
								type="button"
								disabled={!videoFilename || isDetectingHighlights}
								onClick={() =>
									onDetectHighlights &&
									onDetectHighlights(videoFilename, aspectRatio === "9:16" ? "short" : "long")
								}
								className="w-full py-2 px-3 bg-gradient-to-r from-[#00e5ff] to-[#38bdf8] hover:brightness-110 text-black font-extrabold text-[11px] rounded-lg flex items-center justify-center gap-1.5 shadow transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
							>
								{isDetectingHighlights ? (
									<>
										<Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
										<span>গুরুত্বপূর্ণ অংশ খোঁজা হচ্ছে...</span>
									</>
								) : (
									<>
										<Sparkles className="w-3.5 h-3.5 fill-black" />
										<span>
											{highlightClips.length > 0
												? "AI দিয়ে আবার গুরুত্বপূর্ণ অংশ খুঁজুন"
												: "AI দিয়ে গুরুত্বপূর্ণ অংশ খুঁজুন"}
										</span>
									</>
								)}
							</button>

							{/* Clips Summary & List */}
							{videoFilename ? (
								<>
									<div className="flex items-center justify-between text-[10px] bg-[#0d121a] px-2.5 py-1.5 rounded border border-[#1e2938]">
										<span className="text-slate-300 font-semibold">
											নির্বাচিত অংশ: {highlightClips.filter((c) => c.enabled).length} টি
										</span>
										<span className="text-[#00e5ff] font-mono font-bold">
											মোট:{" "}
											{highlightClips
												.filter((c) => c.enabled)
												.reduce((s, c) => s + Math.max(0, Number(c.end) - Number(c.start)), 0)
												.toFixed(1)}
											s / {(Number(duration) || 0).toFixed(1)}s
										</span>
									</div>

									{highlightDetectSource && (
										<div className="text-[9px] text-emerald-400/90 font-mono truncate px-0.5">
											✓ {highlightDetectSource}
										</div>
									)}

									<div className="max-h-56 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
										{highlightClips.length === 0 ? (
											<div className="text-[10.5px] text-slate-400 bg-[#0d121a] p-2.5 rounded-lg border border-dashed border-[#243245] text-center">
												{isDetectingHighlights
													? "ভিডিওর ফ্রেম বিশ্লেষণ করা হচ্ছে..."
													: "উপরের বাটনে ক্লিক করে গুরুত্বপূর্ণ অংশ বের করুন অথবা নিচ থেকে নিজে যোগ করুন।"}
											</div>
										) : (
											highlightClips.map((clip, idx) => (
												<div
													key={clip.id || idx}
													className={`p-2 rounded-lg border text-[10px] flex flex-col gap-1.5 transition-all ${
														clip.enabled
															? "bg-[#151e2b] border-[#00e5ff]/40"
															: "bg-[#10141c] border-[#1f2633] opacity-60"
													}`}
												>
													<div className="flex items-center justify-between gap-1.5">
														<label className="flex items-center gap-1.5 min-w-0 cursor-pointer">
															<input
																type="checkbox"
																checked={Boolean(clip.enabled)}
																onChange={(e) => {
																	if (!setHighlightClips) return;
																	setHighlightClips((prev) =>
																		prev.map((c, i) =>
																			i === idx ? { ...c, enabled: e.target.checked } : c
																		)
																	);
																}}
																className="w-3.5 h-3.5 accent-[#00e5ff] cursor-pointer shrink-0"
															/>
															<span className="font-bold text-slate-100 truncate">
																#{idx + 1} {clip.label || "Highlight"}
															</span>
														</label>

														<div className="flex items-center gap-1 shrink-0">
															<button
																type="button"
																onClick={() => onSeek && onSeek(Number(clip.start) || 0)}
																title="প্লেয়ারে এই অংশ থেকে দেখুন"
																className="p-1 rounded bg-[#0e2630] hover:bg-[#00e5ff] text-[#00e5ff] hover:text-black transition-colors cursor-pointer"
															>
																<Play className="w-2.5 h-2.5 fill-current" />
															</button>
															<button
																type="button"
																onClick={() => {
																	if (!setHighlightClips) return;
																	setHighlightClips((prev) => prev.filter((_, i) => i !== idx));
																}}
																title="মুছে ফেলুন"
																className="p-1 rounded bg-[#2a1519] hover:bg-red-600 text-red-400 hover:text-white transition-colors cursor-pointer"
															>
																<Trash2 className="w-2.5 h-2.5" />
															</button>
														</div>
													</div>

													<div className="grid grid-cols-2 gap-1.5 items-center">
														<div className="flex items-center gap-1 bg-[#0b1017] px-1.5 py-0.5 rounded border border-[#222c3c]">
															<span className="text-[9px] text-slate-400">Start(s):</span>
															<input
																type="number"
																step="0.5"
																min="0"
																max={Math.max(0, (Number(clip.end) || 1) - 0.5)}
																value={clip.start}
																onChange={(e) => {
																	const val = Math.max(0, Number.parseFloat(e.target.value) || 0);
																	setHighlightClips &&
																		setHighlightClips((prev) =>
																			prev.map((c, i) => (i === idx ? { ...c, start: val } : c))
																		);
																}}
																className="w-full bg-transparent text-[#00e5ff] font-mono text-[10px] focus:outline-none text-right"
															/>
														</div>
														<div className="flex items-center gap-1 bg-[#0b1017] px-1.5 py-0.5 rounded border border-[#222c3c]">
															<span className="text-[9px] text-slate-400">End(s):</span>
															<input
																type="number"
																step="0.5"
																min={(Number(clip.start) || 0) + 0.5}
																max={duration || 9999}
																value={clip.end}
																onChange={(e) => {
																	const maxD = Number(duration) || 9999;
																	const val = Math.min(maxD, Math.max((Number(clip.start) || 0) + 0.5, Number.parseFloat(e.target.value) || 0));
																	setHighlightClips &&
																		setHighlightClips((prev) =>
																			prev.map((c, i) => (i === idx ? { ...c, end: val } : c))
																		);
																}}
																className="w-full bg-transparent text-[#00e5ff] font-mono text-[10px] focus:outline-none text-right"
															/>
														</div>
													</div>

													{category === "sports" && (
														<div className="flex items-center justify-between gap-2 bg-[#0d161d] px-2 py-1 rounded border border-[#1f3445]">
															<label className="flex items-center gap-1.5 cursor-pointer">
																<input
																	type="checkbox"
																	checked={Boolean(clip.hasGoal)}
																	onChange={(e) => {
																		const checked = e.target.checked;
																		setHighlightClips &&
																			setHighlightClips((prev) =>
																				prev.map((c, i) =>
																					i === idx
																						? {
																							...c,
																							hasGoal: checked,
																							goalTime:
																								checked && (c.goalTime == null)
																									? Number(Math.max(Number(c.start) + 2, Number(c.end) - 4.2).toFixed(1))
																									: c.goalTime,
																						}
																						: c
																				)
																			);
																	}}
																	className="w-3 h-3 accent-amber-400 cursor-pointer"
																/>
																<span className="text-[9.5px] font-bold text-amber-300">
																	⚽ Goal Slow-Mo (0.5x)
																</span>
															</label>
															{clip.hasGoal ? (
																<div className="flex items-center gap-1">
																	<span className="text-[9px] text-slate-400">Goal(s):</span>
																	<input
																		type="number"
																		step="0.5"
																		min={Number(clip.start) || 0}
																		max={Number(clip.end) || duration || 9999}
																		value={clip.goalTime ?? Number(Math.max(Number(clip.start) + 2, Number(clip.end) - 4.2).toFixed(1))}
																		onChange={(e) => {
																			const gVal = Number.parseFloat(e.target.value) || 0;
																			setHighlightClips &&
																				setHighlightClips((prev) =>
																					prev.map((c, i) => (i === idx ? { ...c, goalTime: gVal } : c))
																				);
																		}}
																		className="w-12 bg-[#091016] border border-amber-500/40 rounded px-1 py-0.5 text-[9.5px] font-mono text-amber-300 text-right focus:outline-none"
																	/>
																</div>
															) : (
																<span className="text-[9px] font-mono text-slate-400">
																	~{(Number(clip.end) - Number(clip.start)).toFixed(0)}s
																</span>
															)}
														</div>
													)}

													{/* Per-Clip Character Dialogue Lines or Silent Scene Badge */}
													{clip.hasVoice === false ? (
														<div className="pt-1 border-t border-[#222e3e] text-[9px] text-slate-400 flex items-center gap-1">
															<span>🔇</span>
															<span>নীরব সিন — এখানে কোনো ভয়েস দেওয়া হয়নি</span>
														</div>
													) : (
														Array.isArray(clip.lines) && clip.lines.length > 0 && (
															<div className="flex flex-col gap-0.5 pt-1 border-t border-[#222e3e] text-[9px]">
																{clip.lines.map((ln, lIdx) => (
																	<div key={lIdx} className="text-slate-300 leading-snug">
																		<span className={`font-bold ${ln.isNarrator ? "text-slate-400" : ln.gender === "female" ? "text-pink-300" : "text-emerald-300"}`}>
																			{ln.speakerName || ln.speakerId}:
																		</span>{" "}
																		<span className="text-slate-200">{ln.text}</span>
																	</div>
																))}
															</div>
														)
													)}
												</div>
											))
										)}
									</div>

									{/* Manual Add Clip Button */}
									<button
										type="button"
										onClick={() => {
											if (!setHighlightClips) return;
											const maxD = Number(duration) || 32;
											const spanLen = category === "sports" ? 32 : 8;
											const s = Math.max(0, Math.min(maxD - 2, Number((currentTime || 0).toFixed(1))));
											const e = Math.min(maxD, Number((s + spanLen).toFixed(1)));
											setHighlightClips((prev) => [
												...prev,
												{
													id: `manual_${Date.now()}`,
													start: s,
													end: e,
													hasGoal: category === "sports",
													goalTime: category === "sports" ? Number(Math.max(s + 2, e - 4.2).toFixed(1)) : null,
													label: category === "sports" ? "⚽ Goal Highlight" : "Manual Highlight",
													reason: "Added manually",
													enabled: true,
												},
											]);
										}}
										className="w-full py-1.5 px-2 bg-[#16202e] hover:bg-[#1e2d40] text-slate-200 border border-[#2a394e] rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
									>
										<Plus className="w-3 h-3 text-[#00e5ff]" />
										<span>বর্তমান সময় ({(currentTime || 0).toFixed(1)}s) থেকে অংশ যোগ করুন</span>
									</button>

									{/* Generated Shorts List (When 3-5 separate Shorts were rendered) */}
									{Array.isArray(shortResults) && shortResults.length > 0 && (
										<div className="mt-1 p-2 rounded-lg bg-[#0d1a16] border border-emerald-500/40 flex flex-col gap-1.5">
											<div className="flex items-center justify-between text-[10px]">
												<span className="font-bold text-emerald-300 flex items-center gap-1">
													<CheckCircle2 className="w-3.5 h-3.5" />
													তৈরি হওয়া Short ভিডিও ({shortResults.length}টি)
												</span>
												<span className="text-[9px] text-slate-400 font-mono">Saved in Studio</span>
											</div>
											<div className="flex flex-col gap-1 max-h-36 overflow-y-auto">
												{shortResults.map((sItem, sIdx) => (
													<div
														key={sItem.id || sIdx}
														className={`flex items-center justify-between px-2 py-1 rounded text-[10px] border ${
															processedFilename === sItem.filename
																? "bg-emerald-500/15 border-emerald-400 text-white"
																: "bg-[#111917] border-[#1f332a] text-slate-300"
														}`}
													>
														<button
															type="button"
															onClick={() => onSelectShort && onSelectShort(sItem)}
															className="flex items-center gap-1.5 min-w-0 text-left flex-1 cursor-pointer hover:text-[#00e5ff]"
															title="প্লেয়ারে দেখুন"
														>
															<Play className="w-2.5 h-2.5 text-emerald-400 shrink-0 fill-current" />
															<span className="truncate font-semibold">
																#{sIdx + 1} {sItem.label} ({sItem.duration}s)
															</span>
														</button>
														<a
															href={sItem.url}
															download={sItem.filename}
															className="ml-2 p-1 rounded bg-emerald-600/30 hover:bg-emerald-500 text-emerald-300 hover:text-black transition-colors shrink-0"
															title="ডাউনলোড করুন"
														>
															<Download className="w-2.5 h-2.5" />
														</a>
													</div>
												))}
											</div>
										</div>
									)}
								</>
							) : (
								<div className="text-[10px] text-slate-400 text-center py-1">
									প্রথমে বাম পাশ থেকে একটি ভিডিও আপলোড করুন।
								</div>
							)}
						</div>
					)}

					{/* 🪄 Magic Studio Outro & CTA Card (Visible in Magic Mode) */}
					{category === "magic" && (
						<div className="bg-[#171422] border border-fuchsia-500/50 rounded-xl p-3 flex flex-col gap-3 shadow-xl">
							<div className="flex items-center justify-between pb-2 border-b border-[#2d2542]">
								<div className="flex items-center gap-1.5 text-xs font-bold text-white">
									<Sparkles className="w-4 h-4 text-fuchsia-400" />
									<span>Magic Outro & Engagement CTA</span>
								</div>
								<span className="text-[9px] text-fuchsia-300 font-mono bg-fuchsia-500/15 px-2 py-0.5 rounded-full border border-fuchsia-500/40 font-bold">
									🪄 Magic Mode
								</span>
							</div>

							{/* 1. Magic Outro Video Clip */}
							<div className="flex flex-col gap-2 bg-[#1f1930] p-2.5 rounded-lg border border-[#382b52]">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-1.5">
										<Wand2 className="w-3.5 h-3.5 text-fuchsia-400" />
										<span className="text-[11px] font-semibold text-slate-200">Magic Outro Effect (শেষের ম্যাজিক)</span>
									</div>
									<input
										type="checkbox"
										checked={Boolean(magicOutroEnabled)}
										onChange={(e) => setMagicOutroEnabled && setMagicOutroEnabled(e.target.checked)}
										className="w-4 h-4 accent-fuchsia-500 cursor-pointer"
									/>
								</div>

								{magicOutroEnabled && (
									<div className="flex flex-col gap-2 pt-1 border-t border-[#35284e]">
										<div className="flex items-center justify-between text-[10px]">
											<span className="text-slate-400">Outro Clip:</span>
											<span className="text-fuchsia-300 font-mono font-bold">Cosmic Fluid Burst (4.1s)</span>
										</div>

										<video
											src="/magic/default_magic_outro.mp4"
											className="w-full h-24 object-cover rounded-md border border-fuchsia-500/30 bg-black"
											muted
											loop
											autoPlay
											playsInline
										/>

										<div className="flex items-center justify-between text-[10px] pt-0.5">
											<span className="text-emerald-400 font-medium">✓ ভিডিও শেষে স্বয়ংক্রিয়ভাবে জুড়ে যাবে</span>
											<span className="text-slate-400 font-mono">4.1s Outro</span>
										</div>
									</div>
								)}
							</div>

							{/* 2. Engagement CTA Overlays (Love, Subscribe, Share) */}
							<div className="flex flex-col gap-2 bg-[#1f1930] p-2.5 rounded-lg border border-[#382b52]">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-1.5">
										<Heart className="w-3.5 h-3.5 text-rose-400" />
										<span className="text-[11px] font-semibold text-slate-200">End-Screen CTA (Love, Sub, Share)</span>
									</div>
									<input
										type="checkbox"
										checked={Boolean(ctaOverlaysEnabled)}
										onChange={(e) => setCtaOverlaysEnabled && setCtaOverlaysEnabled(e.target.checked)}
										className="w-4 h-4 accent-rose-500 cursor-pointer"
									/>
								</div>

								{ctaOverlaysEnabled && (
									<div className="flex flex-col gap-2 pt-1 border-t border-[#35284e]">
										<div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
											<div className="bg-[#141120] p-2 rounded border border-[#3b2d56] flex flex-col items-center gap-1">
												<span className="text-base">❤️</span>
												<span className="font-bold text-rose-300">Love / Like</span>
												<span className="text-[8.5px] text-slate-400">পয়েন্টার হ্যান্ড</span>
											</div>
											<div className="bg-[#141120] p-2 rounded border border-[#3b2d56] flex flex-col items-center gap-1">
												<span className="text-base">⬇️</span>
												<span className="font-bold text-emerald-300">Subscribe</span>
												<span className="text-[8.5px] text-slate-400">লাল ড্রন অ্যারো</span>
											</div>
											<div className="bg-[#141120] p-2 rounded border border-[#3b2d56] flex flex-col items-center gap-1">
												<span className="text-base">↗️</span>
												<span className="font-bold text-cyan-300">Share</span>
												<span className="text-[8.5px] text-slate-400">শেয়ার নির্দেশক</span>
											</div>
										</div>

										<div className="flex items-center justify-between text-[10px] bg-[#141120] px-2 py-1 rounded border border-[#35284e]">
											<span className="text-slate-400">টাইমিং:</span>
											<span className="text-slate-200 font-mono">ভিডিওর শেষ ৭ সেকেন্ডে অটোমেটিক শো করবে</span>
										</div>
									</div>
								)}
							</div>
						</div>
					)}

					{/* 0. Manual Anti-Copyright Controls (Visible in Manual Mode, Non-Magic only) */}
					{category !== "magic" && editMode === "manual" && (
						<div className="bg-[#15171d] border border-[#00e5ff]/50 rounded-xl p-3 flex flex-col gap-3 shadow-lg">
							<div className="flex items-center justify-between pb-2 border-b border-[#242834]">
								<div className="flex items-center gap-1.5 text-xs font-bold text-white">
									<Sliders className="w-3.5 h-3.5 text-[#00e5ff]" />
									<span>Manual Safeguards & Sliders</span>
								</div>
								<span className="text-[9px] text-[#00e5ff] font-mono bg-[#00e5ff]/10 px-2 py-0.5 rounded-full border border-[#00e5ff]/30 font-bold">
									⚙️ Custom
								</span>
							</div>

							{/* 1. Mirror Horizontal */}
							<label className="flex items-center justify-between bg-[#191c24] p-2 rounded-lg border border-[#252834] cursor-pointer hover:border-slate-600 transition-colors">
								<div className="flex items-center gap-2">
									<FlipHorizontal className="w-4 h-4 text-cyan-400" />
									<div className="flex flex-col">
										<span className="text-[11px] font-semibold text-slate-200">Mirror Horizontal</span>
										<span className="text-[9px] text-slate-400">ভিডিও অনুভূমিকভাবে উল্টায়</span>
									</div>
								</div>
								<input
									type="checkbox"
									checked={Boolean(mirror)}
									onChange={(e) => setMirror && setMirror(e.target.checked)}
									className="w-4 h-4 accent-[#00e5ff] cursor-pointer"
								/>
							</label>

							{/* 2. Dynamic Zoom Motion */}
							<label className="flex items-center justify-between bg-[#191c24] p-2 rounded-lg border border-[#252834] cursor-pointer hover:border-slate-600 transition-colors">
								<div className="flex items-center gap-2">
									<ZoomIn className="w-4 h-4 text-emerald-400" />
									<div className="flex flex-col">
										<span className="text-[11px] font-semibold text-slate-200">Dynamic Zoom Motion</span>
										<span className="text-[9px] text-slate-400">প্রতি ২ সেকেন্ড পর পর সূক্ষ্ম জুম</span>
									</div>
								</div>
								<input
									type="checkbox"
									checked={Boolean(applyZoom)}
									onChange={(e) => setApplyZoom && setApplyZoom(e.target.checked)}
									className="w-4 h-4 accent-[#00e5ff] cursor-pointer"
								/>
							</label>

							{/* 2.5 Seamless 2.50s Cuts & Invisible Transition */}
							<label className="flex items-center justify-between bg-[#191c24] p-2 rounded-lg border border-[#252834] cursor-pointer hover:border-slate-600 transition-colors">
								<div className="flex items-center gap-2">
									<Scissors className="w-4 h-4 text-[#00e5ff]" />
									<div className="flex flex-col">
										<span className="text-[11px] font-semibold text-slate-200">Seamless 2.50s Cuts</span>
										<span className="text-[9px] text-slate-400">প্রতি ২.৫০ সেকেন্ডে অদৃশ্য কাট ও স্মুথ ট্রানজিশন</span>
									</div>
								</div>
								<input
									type="checkbox"
									checked={Boolean(seamlessCut25s)}
									onChange={(e) => setSeamlessCut25s && setSeamlessCut25s(e.target.checked)}
									className="w-4 h-4 accent-[#00e5ff] cursor-pointer"
								/>
							</label>

							{/* 3. Canvas Scale & Frame Layer */}
							<div className="flex flex-col gap-1.5 bg-[#191c24] p-2 rounded-lg border border-[#252834]">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-2">
										<Layers className="w-4 h-4 text-amber-400" />
										<span className="text-[11px] font-semibold text-slate-200">Canvas Scale & Framing</span>
									</div>
									<div className="flex items-center gap-1.5">
										<span className="text-[10px] font-mono font-bold text-[#00e5ff] bg-[#12141a] px-1.5 py-0.5 rounded border border-[#2b2e3a]">
											{Math.round(Number(videoScale) || 94)}%
										</span>
										<button
											type="button"
											onClick={() => {
												if (setVideoScale) setVideoScale(category === "magic" ? 100 : 94);
												if (setVideoPosition) setVideoPosition({ x: 0, y: 0 });
											}}
											className="text-[9px] font-semibold text-slate-300 hover:text-[#00e5ff] bg-[#12141a] px-1.5 py-0.5 rounded border border-[#2b2e3a] cursor-pointer"
											title="জুম ও পজিশন রিসেট করুন"
										>
											Reset
										</button>
									</div>
								</div>
								<input
									type="range"
									min={30}
									max={500}
									step={1}
									value={Math.round(Number(videoScale) || 94)}
									onChange={(e) => setVideoScale && setVideoScale(Number(e.target.value))}
									className="w-full accent-[#00e5ff] h-1 bg-[#252834] rounded cursor-pointer mt-1"
								/>
								{videoPosition && (Math.abs(Number(videoPosition.x) || 0) > 0.1 || Math.abs(Number(videoPosition.y) || 0) > 0.1) && (
									<div className="text-[9px] font-mono text-slate-400">
										Pan Offset: X {Number(videoPosition.x) > 0 ? `+${videoPosition.x}` : videoPosition.x}% · Y {Number(videoPosition.y) > 0 ? `+${videoPosition.y}` : videoPosition.y}%
									</div>
								)}
								<label className="flex items-center justify-between pt-1 cursor-pointer">
									<span className="text-[9.5px] text-slate-400">Black Canvas Frame Layer (B1)</span>
									<input
										type="checkbox"
										checked={Boolean(blackBgLayer)}
										onChange={(e) => setBlackBgLayer && setBlackBgLayer(e.target.checked)}
										className="w-3.5 h-3.5 accent-[#00e5ff] cursor-pointer"
									/>
								</label>
							</div>

							{/* 4. Color Grading Filter */}
							<div className="flex flex-col gap-1.5 bg-[#191c24] p-2 rounded-lg border border-[#252834]">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-2">
										<Palette className="w-4 h-4 text-fuchsia-400" />
										<span className="text-[11px] font-semibold text-slate-200">Color Grading Filter</span>
									</div>
									<span className="text-[9.5px] font-mono text-fuchsia-300">
										{colorFilter || "cinematic"}
									</span>
								</div>
								<select
									value={colorFilter || "cinematic"}
									onChange={(e) => setColorFilter && setColorFilter(e.target.value)}
									className="w-full bg-[#12141a] border border-[#2b2e3a] rounded-md px-2 py-1 text-[10.5px] text-slate-200 focus:outline-none focus:border-[#00e5ff] cursor-pointer"
								>
									<option value="cinematic">Teal & Orange (Cinematic - Recommended)</option>
									<option value="warm">Golden Sunset (Warm)</option>
									<option value="cool">Nordic Frost (Cool)</option>
									<option value="vivid">Hyper Pop (Vivid)</option>
									<option value="mono">Film Noir (Monochrome)</option>
									<option value="none">Natural (No Filter)</option>
								</select>
							</div>

							{/* 5. Color Adjustment Sliders */}
							<div className="flex flex-col gap-2 bg-[#191c24] p-2 rounded-lg border border-[#252834]">
								<span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
									<Sliders className="w-3.5 h-3.5 text-cyan-400" />
									<span>Color Adjustments</span>
								</span>

								{/* Brightness */}
								<div className="flex items-center justify-between text-[10px]">
									<span className="text-slate-400">Brightness</span>
									<div className="flex items-center gap-2">
										<input
											type="range"
											min={-0.2}
											max={0.2}
											step={0.01}
											value={Number(brightness) || 0.03}
											onChange={(e) => setBrightness && setBrightness(Number(e.target.value))}
											className="w-24 accent-[#00e5ff] h-1 bg-[#252834] rounded cursor-pointer"
										/>
										<span className="font-mono text-slate-200 w-10 text-right">
											{Number(brightness) > 0 ? `+${Number(brightness).toFixed(2)}` : Number(brightness || 0).toFixed(2)}
										</span>
									</div>
								</div>

								{/* Contrast */}
								<div className="flex items-center justify-between text-[10px]">
									<span className="text-slate-400">Contrast</span>
									<div className="flex items-center gap-2">
										<input
											type="range"
											min={0.8}
											max={1.5}
											step={0.05}
											value={Number(contrast) || 1.05}
											onChange={(e) => setContrast && setContrast(Number(e.target.value))}
											className="w-24 accent-[#00e5ff] h-1 bg-[#252834] rounded cursor-pointer"
										/>
										<span className="font-mono text-slate-200 w-10 text-right">
											{Number(contrast || 1.05).toFixed(2)}x
										</span>
									</div>
								</div>

								{/* Saturation */}
								<div className="flex items-center justify-between text-[10px]">
									<span className="text-slate-400">Saturation</span>
									<div className="flex items-center gap-2">
										<input
											type="range"
											min={0.8}
											max={1.5}
											step={0.05}
											value={Number(saturation) || 1.08}
											onChange={(e) => setSaturation && setSaturation(Number(e.target.value))}
											className="w-24 accent-[#00e5ff] h-1 bg-[#252834] rounded cursor-pointer"
										/>
										<span className="font-mono text-slate-200 w-10 text-right">
											{Number(saturation || 1.08).toFixed(2)}x
										</span>
									</div>
								</div>
							</div>

							{/* 6. Audio & BGM (General Mode only; Magic mode has dedicated card below) */}
							{category !== "magic" && (
								<div className="flex flex-col gap-2 bg-[#191c24] p-2 rounded-lg border border-[#252834]">
									<span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
										<Music className="w-3.5 h-3.5 text-purple-400" />
										<span>Audio & Background Music</span>
									</span>

									{/* Mute Original Audio Toggle */}
									<label className="flex items-center justify-between cursor-pointer bg-[#15171f] p-1.5 rounded border border-[#232733]">
										<div className="flex items-center gap-2 text-[10px] text-slate-300">
											<VolumeX className={`w-3.5 h-3.5 ${muteOriginalAudio ? "text-rose-400" : "text-slate-500"}`} />
											<div className="flex flex-col">
												<span className="font-semibold text-slate-200">Mute Original Audio</span>
												<span className="text-[8.5px] text-slate-400">
													{muteOriginalAudio ? "অরিজিনাল সাউন্ড সম্পূর্ণ মিউট" : "অরিজিনাল সাউন্ড চালু রাখা হয়েছে"}
												</span>
											</div>
										</div>
										<input
											type="checkbox"
											checked={Boolean(muteOriginalAudio)}
											onChange={(e) => setMuteOriginalAudio && setMuteOriginalAudio(e.target.checked)}
											className="w-4 h-4 accent-[#00e5ff] cursor-pointer"
										/>
									</label>

									{/* Original Sound Volume Slider (Shows when NOT muted) */}
									{!muteOriginalAudio && (
										<div className="flex items-center justify-between text-[10px] bg-[#10131a] px-2 py-1.5 rounded border border-emerald-500/40">
											<div className="flex items-center gap-1.5 text-emerald-400 font-bold">
												<Volume2 className="w-3.5 h-3.5" />
												<span>Original Sound Vol:</span>
											</div>
											<div className="flex items-center gap-2">
												<input
													type="range"
													min={0.1}
													max={1.5}
													step={0.05}
													value={Number(originalAudioVolume) || 1.0}
													onChange={(e) => setOriginalAudioVolume && setOriginalAudioVolume(Number(e.target.value))}
													className="w-20 accent-emerald-400 h-1 bg-[#252834] rounded cursor-pointer"
												/>
												<span className="font-mono text-emerald-300 w-9 text-right font-bold">
													{Math.round((Number(originalAudioVolume) || 1.0) * 100)}%
												</span>
											</div>
										</div>
									)}

									{/* BGM Toggle & Track */}
									<label className="flex items-center justify-between cursor-pointer">
										<div className="flex items-center gap-1.5 text-[10px] text-slate-300">
											<Music className="w-3.5 h-3.5 text-emerald-400" />
											<span>Background Music (BGM)</span>
										</div>
										<input
											type="checkbox"
											checked={Boolean(bgmEnabled)}
											onChange={(e) => setBgmEnabled && setBgmEnabled(e.target.checked)}
											className="w-3.5 h-3.5 accent-[#00e5ff] cursor-pointer"
										/>
									</label>

									{bgmEnabled && (
										<div className="flex flex-col gap-1.5 pt-1 border-t border-[#252834]">
											<div className="flex items-center justify-between text-[10px]">
												<span className="text-slate-400">Track:</span>
												<select
													value={bgmTrackName || "bg3.mp4"}
													onChange={(e) => setBgmTrackName && setBgmTrackName(e.target.value)}
													className="bg-[#12141a] border border-[#2b2e3a] rounded px-1.5 py-0.5 text-[10px] text-slate-200 focus:outline-none"
												>
													<option value="bg1.mp4">bg1.mp4 (Chill Beat)</option>
													<option value="bg2.mp4">bg2.mp4 (Dramatic Hook)</option>
													<option value="bg3.mp4">bg3.mp4 (Upbeat Viral)</option>
													<option value="bg4.mp4">bg4.mp4 (Cinematic Atmosphere)</option>
												</select>
											</div>

											<div className="flex items-center justify-between text-[10px]">
												<span className="text-slate-400">BGM Volume:</span>
												<div className="flex items-center gap-2">
													<input
														type="range"
														min={0.02}
														max={0.5}
														step={0.02}
														value={Number(bgmVolume) || 0.12}
														onChange={(e) => setBgmVolume && setBgmVolume(Number(e.target.value))}
														className="w-24 accent-[#00e5ff] h-1 bg-[#252834] rounded cursor-pointer"
													/>
													<span className="font-mono text-slate-200 w-10 text-right">
														{Math.round((Number(bgmVolume) || 0.12) * 100)}%
													</span>
												</div>
											</div>
										</div>
									)}
								</div>
							)}

							{/* 7. Clean Metadata */}
							<label className="flex items-center justify-between bg-[#191c24] p-2 rounded-lg border border-[#252834] cursor-pointer hover:border-slate-600 transition-colors">
								<div className="flex items-center gap-2">
									<Shield className="w-4 h-4 text-emerald-400" />
									<div className="flex flex-col">
										<span className="text-[11px] font-semibold text-slate-200">Clean Metadata & Bitrate</span>
										<span className="text-[9px] text-slate-400">সোশ্যাল মিডিয়া কপিরাইট হ্যাশ ট্র্যাকিং মুছে দেয়</span>
									</div>
								</div>
								<input
									type="checkbox"
									checked={Boolean(metadataClean)}
									onChange={(e) => setMetadataClean && setMetadataClean(e.target.checked)}
									className="w-4 h-4 accent-[#00e5ff] cursor-pointer"
								/>
							</label>
						</div>
					)}

					{/* Sections for General Studio vs Magic Studio */}
					{category !== "magic" ? (
						<>
							{/* 1. Quick Voice & Language Selection */}
							<div className="bg-[#15171d] border border-[#272a34] rounded-xl p-3 flex flex-col gap-2.5 shadow-md">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-1.5 text-xs font-bold text-white">
										<Volume2 className="w-3.5 h-3.5 text-[#00e5ff]" />
										<span>AI Voice & Language</span>
									</div>
									<span className="text-[10px] text-[#00e5ff] font-mono bg-[#00e5ff]/10 px-1.5 py-0.5 rounded border border-[#00e5ff]/30">
										{selectedVoice.startsWith("bn-") ? "🇧🇩 Bangla" : "🇺🇸 English"}
									</span>
								</div>

								{/* Multi-Character Dialogue vs Single Narrator (also accessible right from Main & ASMR) */}
								{category !== "long" && category !== "sports" && (
									<div className="flex flex-col gap-1.5 bg-[#0e1118] p-1.5 rounded-lg border border-[#222836]">
										<div className="grid grid-cols-2 gap-1.5">
											<button
												type="button"
												onClick={() => setAutoClipVoiceMode && setAutoClipVoiceMode("dialogue")}
												className={`py-1 px-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
													autoClipVoiceMode === "dialogue"
														? "bg-emerald-500/25 text-emerald-300 border border-emerald-500/60 shadow-sm"
														: "text-slate-400 hover:text-white bg-[#151821]"
												}`}
											>
												<span>🎭</span>
												<span>চরিত্রের সংলাপ</span>
											</button>
											<button
												type="button"
												onClick={() => setAutoClipVoiceMode && setAutoClipVoiceMode("narrator")}
												className={`py-1 px-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
													autoClipVoiceMode !== "dialogue"
														? "bg-[#00e5ff]/20 text-[#00e5ff] border border-[#00e5ff]/50 shadow-sm"
														: "text-slate-400 hover:text-white bg-[#151821]"
												}`}
											>
												<span>🎙️</span>
												<span>একক ন্যারেটর</span>
											</button>
										</div>
										{autoClipVoiceMode === "dialogue" && Array.isArray(detectedCharacters) && detectedCharacters.length > 0 && (
											<div className="flex flex-wrap gap-1 pt-0.5">
												<span className="text-[9px] text-emerald-300 font-bold mr-1">
													চরিত্র ({detectedCharacters.length} জন):
												</span>
												{detectedCharacters.map((ch) => (
													<span
														key={ch.speakerId || ch.id}
														className="px-1.5 py-0.5 rounded bg-[#14282b] border border-emerald-500/30 text-[9px] text-slate-200 flex items-center gap-1"
														title={`Voice: ${ch.voice} (${ch.pitch || "+0Hz"})`}
													>
														<span>{ch.gender === "female" ? "👩" : "👨"}</span>
														<span>{ch.speakerName || ch.name}</span>
													</span>
												))}
											</div>
										)}
									</div>
								)}

								{/* Quick 1-Click Voice Badges */}
								<div className="grid grid-cols-2 gap-1.5">
									<button
										type="button"
										onClick={() => {
											if (setSelectedVoice) setSelectedVoice("bn-BD-PradeepNeural");
											if (setVoiceProvider) setVoiceProvider("edge");
										}}
										className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold text-left flex items-center gap-1.5 transition-all border ${
											selectedVoice === "bn-BD-PradeepNeural"
												? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60 shadow-sm"
												: "bg-[#1a1d24] text-slate-300 border-[#2b2e38] hover:border-slate-500"
										}`}
									>
										<span>🇧🇩</span>
										<span className="truncate">প্রদীপ (Bangla M)</span>
									</button>

									<button
										type="button"
										onClick={() => {
											if (setSelectedVoice) setSelectedVoice("bn-BD-NabanitaNeural");
											if (setVoiceProvider) setVoiceProvider("edge");
										}}
										className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold text-left flex items-center gap-1.5 transition-all border ${
											selectedVoice === "bn-BD-NabanitaNeural"
												? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60 shadow-sm"
												: "bg-[#1a1d24] text-slate-300 border-[#2b2e38] hover:border-slate-500"
										}`}
									>
										<span>🇧🇩</span>
										<span className="truncate">নবনিতা (Bangla F)</span>
									</button>

									<button
										type="button"
										onClick={() => {
											if (setSelectedVoice) setSelectedVoice("en-US-ChristopherNeural");
											if (setVoiceProvider) setVoiceProvider("edge");
										}}
										className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold text-left flex items-center gap-1.5 transition-all border ${
											selectedVoice === "en-US-ChristopherNeural"
												? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60 shadow-sm"
												: "bg-[#1a1d24] text-slate-300 border-[#2b2e38] hover:border-slate-500"
										}`}
									>
										<span>🇺🇸</span>
										<span className="truncate">Christopher (Viral)</span>
									</button>

									<button
										type="button"
										onClick={() => {
											if (setSelectedVoice) setSelectedVoice("en-US-JennyNeural");
											if (setVoiceProvider) setVoiceProvider("edge");
										}}
										className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold text-left flex items-center gap-1.5 transition-all border ${
											selectedVoice === "en-US-JennyNeural"
												? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60 shadow-sm"
												: "bg-[#1a1d24] text-slate-300 border-[#2b2e38] hover:border-slate-500"
										}`}
									>
										<span>🇺🇸</span>
										<span className="truncate">Jenny (Viral F)</span>
									</button>
								</div>

								{/* Full Voice Dropdown */}
								<select
									value={selectedVoice}
									onChange={(e) => {
										const val = e.target.value;
										if (setSelectedVoice) setSelectedVoice(val);
										if (val.startsWith("bn-") || val.startsWith("en-") || val.startsWith("hi-")) {
											if (setVoiceProvider) setVoiceProvider("edge");
										} else if (val === "system-default") {
											if (setVoiceProvider) setVoiceProvider("system");
										} else {
											if (setVoiceProvider) setVoiceProvider("elevenlabs");
										}
									}}
									className="w-full bg-[#181a22] border border-[#2e313c] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#00e5ff] cursor-pointer"
								>
									<optgroup label="Free Edge-TTS Neural Voices">
										<option value="bn-BD-PradeepNeural">🇧🇩 Bangla - Pradeep (ছেলে কণ্ঠ)</option>
										<option value="bn-BD-NabanitaNeural">🇧🇩 Bangla - Nabanita (মেয়ে কণ্ঠ)</option>
										<option value="en-US-ChristopherNeural">🇺🇸 English - Christopher (Viral Male - Default)</option>
										<option value="en-US-JennyNeural">🇺🇸 English - Jenny (Viral Female)</option>
										<option value="en-US-GuyNeural">🇺🇸 English - Guy (Deep Male)</option>
										<option value="hi-IN-MadhurNeural">🇮🇳 Hindi - Madhur (Hindi Male)</option>
									</optgroup>
									<optgroup label="ElevenLabs Premium (Paid API Key)">
										<option value="21m00Tcm4TlvDq8ikWAM">💎 Rachel (Natural)</option>
										<option value="pNInz6obpgDQGcFmaJgB">💎 Adam (Deep Viral)</option>
										<option value="ErXwobaYiN019PkySvjV">💎 Antoni (Storytelling)</option>
									</optgroup>
								</select>
							</div>

							{/* 2. AI Script Preview & Quick Edit */}
							<div className="bg-[#15171d] border border-[#272a34] rounded-xl p-3 flex flex-col gap-2 shadow-md">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-1.5 text-xs font-bold text-white">
										<FileText className="w-3.5 h-3.5 text-[#00e5ff]" />
										<span>AI Script Preview & Edit</span>
									</div>
									<div className="flex items-center gap-2">
										<span className="text-[10px] text-slate-400 font-mono">
											{(currentScript || "").split(/\s+/).filter(Boolean).length} words
										</span>
										<button
											type="button"
											onClick={onRegenerateScript}
											disabled={isGeneratingScript || !videoFilename}
											title="Re-generate script using AI Video Vision"
											className="p-1 rounded bg-[#1f222b] hover:bg-[#282d3a] text-slate-300 hover:text-[#00e5ff] transition-all disabled:opacity-40 cursor-pointer"
										>
											<RefreshCw className={`w-3 h-3 ${isGeneratingScript ? "animate-spin text-[#00e5ff]" : ""}`} />
										</button>
									</div>
								</div>

								<textarea
									rows={4}
									value={currentScript}
									onChange={(e) => setCurrentScript && setCurrentScript(e.target.value)}
									placeholder={videoFilename ? "AI তৈরি করা স্ক্রিপ্ট এখানে সরাসরি এডিট করতে পারবেন..." : "ভিডিও আপলোড করলে AI স্বয়ংক্রিয়ভাবে স্ক্রিপ্ট লিখবে..."}
									className="w-full bg-[#121318] border border-[#262832] focus:border-[#00e5ff]/60 rounded-lg p-2.5 text-[11px] text-slate-200 leading-relaxed resize-none focus:outline-none font-sans"
								/>
							</div>

							{/* 3. Viral Subtitles & 60 FPS Export */}
							<div className="bg-[#15171d] border border-[#272a34] rounded-xl p-3 flex flex-col gap-2.5 shadow-md">
								<div className="flex items-center justify-between">
									<span className="text-xs font-bold text-white flex items-center gap-1.5">
										<Sparkles className="w-3.5 h-3.5 text-amber-400" />
										<span>Viral Subtitle Style</span>
									</span>
									<button
										type="button"
										onClick={() => setAutoCaption && setAutoCaption(prev => ({ ...prev, enabled: !prev.enabled }))}
										className={`text-[9.5px] px-2 py-0.5 rounded font-bold cursor-pointer transition-all ${
											autoCaption?.enabled
												? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
												: "bg-slate-800 text-slate-400 border border-slate-700"
										}`}
									>
										{autoCaption?.enabled ? "Subtitles ON" : "Subtitles OFF"}
									</button>
								</div>

								{/* Subtitle Style Pills */}
								<div className="grid grid-cols-3 gap-1.5">
									<button
										type="button"
										onClick={() => setAutoCaption && setAutoCaption(prev => ({ ...prev, style: "viral_yellow", enabled: true }))}
										className={`py-1.5 px-1 rounded-lg text-[10px] font-bold text-center transition-all border cursor-pointer ${
											autoCaption?.style === "viral_yellow"
												? "bg-amber-500/20 text-amber-300 border-amber-500/60 shadow-sm"
												: "bg-[#191b22] text-slate-400 border-[#262832] hover:text-white"
										}`}
									>
										<span>🟡 Hormozi</span>
									</button>
									<button
										type="button"
										onClick={() => setAutoCaption && setAutoCaption(prev => ({ ...prev, style: "typewriter_clean", enabled: true }))}
										className={`py-1.5 px-1 rounded-lg text-[10px] font-bold text-center transition-all border cursor-pointer ${
											autoCaption?.style === "typewriter_clean"
												? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60 shadow-sm"
												: "bg-[#191b22] text-slate-400 border-[#262832] hover:text-white"
										}`}
									>
										<span>⚪ Clean</span>
									</button>
									<button
										type="button"
										onClick={() => setAutoCaption && setAutoCaption(prev => ({ ...prev, style: "neon_cyan", enabled: true }))}
										className={`py-1.5 px-1 rounded-lg text-[10px] font-bold text-center transition-all border cursor-pointer ${
											autoCaption?.style === "neon_cyan"
												? "bg-cyan-500/20 text-cyan-300 border-cyan-500/60 shadow-sm"
												: "bg-[#191b22] text-slate-400 border-[#262832] hover:text-white"
										}`}
									>
										<span>💎 Neon</span>
									</button>
								</div>

								{/* 60 FPS Export Toggle & Open Folder */}
								<div className="pt-2 border-t border-[#232630] flex items-center justify-between gap-2">
									<div className="flex items-center gap-1.5">
										<span className="text-[10.5px] text-slate-300 font-semibold">Frame Rate:</span>
										<button
											type="button"
											onClick={() => setExportFps && setExportFps(exportFps === 60 ? 30 : 60)}
											className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer ${
												exportFps === 60
													? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm"
													: "bg-[#1a1c24] text-slate-400 border-[#2b2d38]"
											}`}
										>
											{exportFps === 60 ? "⚡ 60 FPS" : "30 FPS"}
										</button>
									</div>

									<button
										type="button"
										onClick={onOpenFolder}
										className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#191c24] hover:bg-[#232734] text-[#00e5ff] border border-[#00e5ff]/40 text-[10px] font-bold transition-all cursor-pointer shadow-sm"
										title="Open Output Folder (Documents/Studio)"
									>
										<FolderOpen className="w-3 h-3 text-[#00e5ff]" />
										<span>Open Folder</span>
									</button>
								</div>
							</div>
						</>
					) : (
						<>
							{/* 🪄 Magic Mode Clean Audio & Sound Controls */}
							<div className="bg-[#15171d] border border-[#272a34] rounded-xl p-3 flex flex-col gap-2.5 shadow-md">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-1.5 text-xs font-bold text-white">
										<Music className="w-3.5 h-3.5 text-purple-400" />
										<span>Audio & Sound Balance</span>
									</div>
									<span className="text-[9.5px] text-purple-300 font-mono bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/30 font-bold">
										Original + BGM
									</span>
								</div>

								{/* Mute Original Audio Toggle */}
								<label className="flex items-center justify-between cursor-pointer bg-[#181a22] p-2 rounded-lg border border-[#262834]">
									<div className="flex items-center gap-2 text-[11px] text-slate-200">
										<Volume2 className="w-3.5 h-3.5 text-emerald-400" />
										<div className="flex flex-col">
											<span className="font-semibold">Keep Original Sound</span>
											<span className="text-[9px] text-slate-400">
												{!muteOriginalAudio ? "অরিজিনাল ভিডিওর সাউন্ড চালু আছে" : "অরিজিনাল সাউন্ড মিউট করা"}
											</span>
										</div>
									</div>
									<input
										type="checkbox"
										checked={!Boolean(muteOriginalAudio)}
										onChange={(e) => setMuteOriginalAudio && setMuteOriginalAudio(!e.target.checked)}
										className="w-4 h-4 accent-emerald-400 cursor-pointer"
									/>
								</label>

								{/* Original Sound Volume Slider */}
								{!muteOriginalAudio && (
									<div className="flex items-center justify-between text-[10px] bg-[#10131a] px-2 py-1.5 rounded border border-emerald-500/40">
										<span className="text-emerald-400 font-bold">Original Sound Vol:</span>
										<div className="flex items-center gap-2">
											<input
												type="range"
												min={0.1}
												max={1.5}
												step={0.05}
												value={Number(originalAudioVolume) || 1.0}
												onChange={(e) => setOriginalAudioVolume && setOriginalAudioVolume(Number(e.target.value))}
												className="w-24 accent-emerald-400 h-1 bg-[#252834] rounded cursor-pointer"
											/>
											<span className="font-mono text-emerald-300 w-9 text-right font-bold">
												{Math.round((Number(originalAudioVolume) || 1.0) * 100)}%
											</span>
										</div>
									</div>
								)}

								{/* Suspense BGM Track & Volume */}
								<div className="flex flex-col gap-2 pt-1 border-t border-[#232632]">
									<label className="flex items-center justify-between cursor-pointer">
										<div className="flex items-center gap-1.5 text-[11px] text-slate-200 font-semibold">
											<Music className="w-3.5 h-3.5 text-purple-400" />
											<span>Suspense Background Music (BGM)</span>
										</div>
										<input
											type="checkbox"
											checked={Boolean(bgmEnabled)}
											onChange={(e) => setBgmEnabled && setBgmEnabled(e.target.checked)}
											className="w-3.5 h-3.5 accent-[#00e5ff] cursor-pointer"
										/>
									</label>

									{bgmEnabled && (
										<div className="flex flex-col gap-2 pt-1">
											<div className="flex items-center justify-between text-[10px]">
												<span className="text-slate-400">Suspense Track:</span>
												<select
													value={bgmTrackName || "bg2.mp4"}
													onChange={(e) => setBgmTrackName && setBgmTrackName(e.target.value)}
													className="bg-[#12141a] border border-[#2b2e3a] rounded px-2 py-1 text-[10px] text-slate-200 focus:outline-none"
												>
													<option value="bg2.mp4">bg2.mp4 (Dramatic Hook - Recommended)</option>
													<option value="bg4.mp4">bg4.mp4 (Cinematic Atmosphere)</option>
													<option value="bg3.mp4">bg3.mp4 (Upbeat Viral)</option>
													<option value="bg1.mp4">bg1.mp4 (Chill Beat)</option>
												</select>
											</div>

											<div className="flex items-center justify-between text-[10px]">
												<span className="text-slate-400">BGM Volume:</span>
												<div className="flex items-center gap-2">
													<input
														type="range"
														min={0.02}
														max={0.5}
														step={0.02}
														value={Number(bgmVolume) || 0.08}
														onChange={(e) => setBgmVolume && setBgmVolume(Number(e.target.value))}
														className="w-24 accent-[#00e5ff] h-1 bg-[#252834] rounded cursor-pointer"
													/>
													<span className="font-mono text-slate-200 w-10 text-right">
														{Math.round((Number(bgmVolume) || 0.08) * 100)}%
													</span>
												</div>
											</div>
										</div>
									)}
								</div>
							</div>

							{/* 🪄 Magic Mode Clean Export Box */}
							<div className="bg-[#15171d] border border-[#272a34] rounded-xl p-3 flex items-center justify-between gap-2 shadow-md">
								<div className="flex items-center gap-1.5">
									<span className="text-[10.5px] text-slate-300 font-semibold">Frame Rate:</span>
									<button
										type="button"
										onClick={() => setExportFps && setExportFps(exportFps === 60 ? 30 : 60)}
										className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer ${
											exportFps === 60
												? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm"
												: "bg-[#1a1c24] text-slate-400 border-[#2b2d38]"
										}`}
									>
										{exportFps === 60 ? "⚡ 60 FPS" : "30 FPS"}
									</button>
								</div>

								<button
									type="button"
									onClick={onOpenFolder}
									className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#191c24] hover:bg-[#232734] text-[#00e5ff] border border-[#00e5ff]/40 text-[10px] font-bold transition-all cursor-pointer shadow-sm"
									title="Open Output Folder (Documents/Studio)"
								>
									<FolderOpen className="w-3 h-3 text-[#00e5ff]" />
									<span>Open Folder</span>
								</button>
							</div>
						</>
					)}
					</div>
			</div>

			{/* Custom Script & ElevenLabs Modal */}
			{showCustomScriptModal && (
				<div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
					<div className="bg-[#18191c] border border-[#2e3036] rounded-xl max-w-md w-full p-4 shadow-2xl flex flex-col gap-3">
						<div className="flex items-center justify-between pb-2 border-b border-[#26282f]">
							<span className="text-xs font-bold text-white flex items-center gap-1.5">
								<Bot className="w-4 h-4 text-[#00e5ff]" />
								<span>কাস্টম স্ক্রিপ্ট ও ElevenLabs সেটিংস</span>
							</span>
							<button
								type="button"
								onClick={() => setShowCustomScriptModal(false)}
								className="text-slate-400 hover:text-white text-sm px-1.5 py-0.5 rounded"
							>
								✕
							</button>
						</div>

						{/* Script Generator & Textarea */}
						<div className="flex flex-col gap-1.5">
							<div className="flex items-center justify-between">
								<span className="text-[11px] text-slate-300 font-semibold">ভিডিও ধারাভাষ্য স্ক্রিপ্ট:</span>
								<button
									type="button"
									onClick={handleGenerateScript}
									disabled={isGeneratingScript}
									className="px-2 py-0.5 bg-[#252830] hover:bg-[#30333d] text-[#00e5ff] rounded text-[10px] font-medium border border-[#00e5ff]/40 flex items-center gap-1"
								>
									<Sparkles className="w-3 h-3" />
									<span>{isGeneratingScript ? "তৈরি হচ্ছে..." : "AI দিয়ে তৈরি করুন"}</span>
								</button>
							</div>
							<textarea
								rows={4}
								value={scriptText}
								onChange={(e) => setScriptText(e.target.value)}
								placeholder="ভিডিওর জন্য নিজের ধারাভাষ্য বা ডায়ালগ লিখুন..."
								className="w-full bg-[#121316] border border-[#2b2d35] rounded-lg p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00e5ff]"
							/>
						</div>

						{/* ElevenLabs API Key */}
						{voiceProvider === "elevenlabs" && (
							<div className="flex flex-col gap-1">
								<span className="text-[11px] text-amber-300 font-medium">ElevenLabs API Key:</span>
								<input
									type="password"
									placeholder="Paste ElevenLabs xi-api-key..."
									value={elevenApiKey}
									onChange={(e) => handleElevenApiKeyChange(e.target.value)}
									className="bg-[#121316] border border-amber-500/50 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
								/>
							</div>
						)}

						<div className="flex justify-end pt-2">
							<button
								type="button"
								onClick={() => setShowCustomScriptModal(false)}
								className="px-4 py-1.5 bg-[#00e5ff] text-black rounded text-xs font-bold hover:bg-[#00cbe2]"
							>
								Save & Close
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}