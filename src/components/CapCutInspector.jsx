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
	currentScript = "",
	setCurrentScript,
	onRegenerateScript,
	isGeneratingScript = false,
	autoCaption,
	setAutoCaption,
	exportFps = 30,
	setExportFps,
	onOpenFolder,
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
			{/* Top Bar: Clean Authentic Auto Anti-Copyright Inspector Header */}
			<div className="h-10 bg-[#16171b] border-b border-[#212328] px-3 flex items-center justify-between text-slate-400 shrink-0">
				<div className="flex items-center justify-between w-full">
					<span className="font-bold text-white text-[11px] flex items-center gap-1.5">
						<Shield className="w-3.5 h-3.5 text-emerald-400" />
						<span>Auto Anti-Copyright Inspector</span>
					</span>
					<span className="text-[9px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono font-bold">
						⚡ Auto Active
					</span>
				</div>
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
				/>
			</div>

			{/* Content Area */}
			<div className="flex-1 p-3 overflow-y-auto flex flex-col gap-3 text-slate-300">
				<div className="flex flex-col gap-3">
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