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
	const [isGeneratingScript, setIsGeneratingScript] = useState(false);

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
					initialOpen={true}
				/>
			</div>

			{/* Content Area */}
			<div className="flex-1 p-3 overflow-y-auto flex flex-col gap-3 text-slate-300">
				<div className="flex flex-col gap-3">
						<div className="p-4 bg-[#0a1612] border border-emerald-500/40 rounded-xl flex flex-col gap-3 shadow-lg">
							<div className="flex items-center justify-between">
								<div className="flex items-center gap-2 text-emerald-300 font-extrabold text-xs">
									<span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400" />
									<span>⚡ Auto Mode (All OK)</span>
								</div>
								<span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-2 py-0.5 rounded-full font-bold border border-emerald-500/30">
									Active
								</span>
							</div>

							<p className="text-[11px] text-slate-300 leading-relaxed">
								কোনো স্লাইডার বা অপশন ম্যানুয়ালি পরিবর্তন করার দরকার নেই। আপনি শুধু ভিডিও আপলোড করে প্লেয়ারের <strong className="text-[#00e5ff] font-bold">⚡ Create Video</strong> বাটনে ক্লিক করলেই স্বয়ংক্রিয়ভাবে ভিডিও তৈরি হয়ে যাবে।
							</p>

							<div className="bg-[#101f18] p-3 rounded-lg border border-emerald-500/30 flex flex-col gap-2 text-[10.5px]">
								<span className="font-bold text-white text-[11px] pb-1 border-b border-emerald-500/20">
									🛡️ স্বয়ংক্রিয়ভাবে অ্যাপ্লাই হবে:
								</span>
								<div className="grid grid-cols-1 gap-1.5 text-emerald-300">
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Solid Black Base Canvas [black.jpg]</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Video Scale & Centering (94% Framing)</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Safe 2% Zoom (Top Anchor Headroom)</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Horizontal Flip / Mirror Frame</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Cinematic Color Grading & Curves</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>100% Original Audio Muted</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Clean Looped BGM Mix</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>AI Script & Voiceover (ElevenLabs / Audio Studio)</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Metadata Wipe (-map_metadata -1)</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Fast 1.10x Pacing: Synchronized Video & Voice Speed Boost</span>
									</div>
									<div className="flex items-center gap-2">
										<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
										<span>Viral Auto Captions (Timed Subtitles Burned-In)</span>
									</div>
								</div>
							</div>

							{/* Quick Voice Selector right in Auto Mode */}
							<div className="bg-[#121c17] p-2.5 rounded-lg border border-emerald-500/30 flex flex-col gap-1.5">
								<div className="flex items-center justify-between text-[11px] font-bold text-white">
									<div className="flex items-center gap-1.5">
										<Volume2 className="w-3.5 h-3.5 text-[#00e5ff]" />
										<span>ভয়েস ক্যারেক্টার সিলেক্ট করুন (m turbo Voices):</span>
									</div>
									<span className="text-[9.5px] text-emerald-400 font-mono">
										{voiceProvider === "edge" ? "Free" : "Premium"}
									</span>
								</div>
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
									className="w-full bg-[#182620] border border-emerald-500/40 rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#00e5ff] cursor-pointer"
								>
									<optgroup label="Free AI Voice (Edge-TTS - m turbo ডিফল্ট)">
										<option value="en-US-ChristopherNeural">🇺🇸 English - Christopher (ভাইরাল মেল - Default)</option>
										<option value="bn-BD-PradeepNeural">🇧🇩 Bangla - Pradeep (ছেলে কণ্ঠ)</option>
										<option value="bn-BD-NabanitaNeural">🇧🇩 Bangla - Nabanita (মেয়ে কণ্ঠ)</option>
										<option value="en-US-JennyNeural">🇺🇸 English - Jenny (ভাইরাল ফিমেল)</option>
										<option value="en-US-GuyNeural">🇺🇸 English - Guy (ডিপ মেল)</option>
										<option value="hi-IN-MadhurNeural">🇮🇳 Hindi - Madhur (হিন্দি মেল)</option>
									</optgroup>
									<optgroup label="Premium AI Voice (ElevenLabs / Paid)">
										<option value="21m00Tcm4TlvDq8ikWAM">💎 Rachel (শান্ত ও ন্যাচারাল)</option>
										<option value="pNInz6obpgDQGcFmaJgB">💎 Adam (ভাইরাল ডিপ ভয়েস)</option>
										<option value="ErXwobaYiN019PkySvjV">💎 Antoni (স্টোরিটেলিং)</option>
										<option value="EXAVITQu4vr4xnSDxMaL">💎 Bella (এনার্জেটিক)</option>
									</optgroup>
								</select>
							</div>

							<div className="flex flex-col gap-2 pt-1">
								<button
									type="button"
									onClick={() => setShowCustomScriptModal(true)}
									className="py-2 px-3 bg-[#101b22] hover:bg-[#162530] text-[#00e5ff] border border-[#00e5ff]/50 rounded-lg text-[11px] font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow"
								>
									<Bot className="w-3.5 h-3.5 text-[#00e5ff]" />
									<span>🎙️ নিজের স্ক্রিপ্ট লিখতে বা ElevenLabs API Key দিতে এখানে ক্লিক করুন</span>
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