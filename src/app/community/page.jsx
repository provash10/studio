"use client";

import React, { useState, useEffect, useRef } from "react";
import CapCutTopNav from "@/components/CapCutTopNav";
import {
	Upload,
	Play,
	Pause,
	Sparkles,
	FolderOpen,
	Download,
	CheckCircle2,
	RefreshCw,
	Layers,
	Sliders,
	Type,
	Palette,
	Zap,
	HelpCircle,
	X,
	ThumbsUp,
	MessageSquare,
	Share2,
	Eye,
} from "lucide-react";

export default function CommunityGifPage() {
	// Project & Upload State
	const [imageFilename, setImageFilename] = useState("sample_jesus.jpg");
	const [imageUrl, setImageUrl] = useState("/community/sample_jesus.jpg");
	const [isUploading, setIsUploading] = useState(false);

	// Banner & Customization State
	const [bannerText, setBannerText] = useState("ONE LIKE ❤️");
	const [bannerColor, setBannerColor] = useState("#E11D48");
	const [textColor, setTextColor] = useState("#FFFFFF");
	const [blinkInterval, setBlinkInterval] = useState(0.70); // Default slow and smooth as requested
	const [animationMode, setAnimationMode] = useState("bg_shake"); // 'bg_shake', 'bg_glow', 'bg_blink', 'full_blink'
	const [bannerHeight, setBannerHeight] = useState(160);
	const [fontSize, setFontSize] = useState(64);
	const [channelName, setChannelName] = useState("Arena Live puzzle t7");
	const [postCaption, setPostCaption] = useState("✝️🙏 Love you Jesus ✝️✝️");

	// Live Preview State (Simulated Real-time Vibration / Blink)
	const [isPlayingPreview, setIsPlayingPreview] = useState(true);
	const [previewFlashState, setPreviewFlashState] = useState("visible"); // 'visible' or 'alt'

	// Generation State
	const [isGenerating, setIsGenerating] = useState(false);
	const [generatedGif, setGeneratedGif] = useState(null);
	const [createToast, setCreateToast] = useState(null);
	const [errorMessage, setErrorMessage] = useState("");

	const fileInputRef = useRef(null);

	// Live animation loop in preview (half of interval in each state)
	useEffect(() => {
		if (!isPlayingPreview) {
			setPreviewFlashState("visible");
			return;
		}

		const halfIntervalMs = Math.max(100, Math.round((blinkInterval * 1000) / 2));
		const timer = setInterval(() => {
			setPreviewFlashState((prev) => (prev === "visible" ? "alt" : "visible"));
		}, halfIntervalMs);

		return () => clearInterval(timer);
	}, [isPlayingPreview, blinkInterval]);

	// Open Documents/Studio Folder
	const handleOpenFolder = async () => {
		try {
			await fetch("/api/open-folder", { method: "POST" });
		} catch (err) {
			console.error("Open folder error:", err);
		}
	};

	// Handle Image File Upload
	const handleFileUpload = async (file) => {
		if (!file) return;
		setIsUploading(true);
		setErrorMessage("");

		const formData = new FormData();
		formData.append("file", file);

		try {
			const res = await fetch("/api/upload", {
				method: "POST",
				body: formData,
			});
			const data = await res.json();
			if (data.success) {
				setImageFilename(data.filename);
				setImageUrl(data.url);
				setGeneratedGif(null);
			} else {
				setErrorMessage(data.error || "Upload failed");
			}
		} catch (err) {
			setErrorMessage(err.message);
		} finally {
			setIsUploading(false);
		}
	};

	// Generate YouTube Community Looping GIF via FFmpeg
	const handleGenerateGif = async () => {
		setIsGenerating(true);
		setErrorMessage("");

		try {
			const res = await fetch("/api/community/gif", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					imageFilename,
					bannerText,
					bannerColor,
					textColor,
					blinkInterval,
					bannerHeight,
					fontSize,
					fps: 15,
					animationMode,
				}),
			});

			const data = await res.json();
			if (data.success) {
				setGeneratedGif(data);
				setCreateToast({
					filename: data.filename,
					localDocPath: data.localDocPath,
					sizeKb: data.sizeKb,
				});
				setTimeout(() => {
					setCreateToast((prev) => (prev?.filename === data.filename ? null : prev));
				}, 6000);
			} else {
				setErrorMessage(data.error || "GIF generation failed");
			}
		} catch (err) {
			setErrorMessage(err.message);
		} finally {
			setIsGenerating(false);
		}
	};

	// Quick Text Presets
	const textPresets = [
		"ONE LIKE ❤️",
		"LIKE FOR MOM ❤️",
		"SUBSCRIBE FOR LUCK 🍀",
		"DON'T IGNORE ⚠️",
		"AMEN 🙏",
		"DROP A HEART 💖",
		"1 LIKE = 1 PRAYER ✝️",
	];

	// Color Presets
	const colorPresets = [
		{ label: "Crimson Red", hex: "#E11D48" },
		{ label: "Vibrant Orange", hex: "#F97316" },
		{ label: "Gold Yellow", hex: "#EAB308" },
		{ label: "Emerald Green", hex: "#10B981" },
		{ label: "Royal Blue", hex: "#0284C7" },
		{ label: "Purple Heart", hex: "#8B5CF6" },
		{ label: "Pure Black", hex: "#000000" },
	];

	return (
		<div className="h-screen w-screen flex flex-col bg-[#0c0d10] text-slate-200 select-none overflow-hidden font-sans">
			{/* Top Bar with Dropdown Menu */}
			<CapCutTopNav
				projectTitle="Community GIF (1)"
				onExport={handleGenerateGif}
				isExporting={isGenerating}
				hasVideo={Boolean(imageUrl)}
				aspectRatio="1:1"
				videoType="community"
				onOpenFolder={handleOpenFolder}
			/>

			{/* Main Workspace (3 Columns) */}
			<div className="flex-1 flex overflow-hidden">
				{/* 1. Left Panel: Image & Banner Customizer (380px) */}
				<div className="w-[380px] h-full shrink-0 border-r border-[#212328] bg-[#121316] flex flex-col overflow-y-auto">
					<div className="p-3 border-b border-[#212328] flex items-center justify-between">
						<span className="font-bold text-white text-xs flex items-center gap-1.5">
							<Sliders className="w-4 h-4 text-[#00e5ff]" />
							<span>GIF Settings & Banner</span>
						</span>
						<span className="text-[10px] font-mono text-[#00e5ff] bg-[#00e5ff]/10 px-2 py-0.5 rounded border border-[#00e5ff]/30 font-bold">
							1:1 Square (1080x1080)
						</span>
					</div>

					<div className="p-3.5 flex flex-col gap-4 text-xs">
						{/* 1. Image Selection / Upload */}
						<div className="flex flex-col gap-2 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
								<Upload className="w-3.5 h-3.5 text-[#00e5ff]" />
								<span>Photo / Image Selection</span>
							</span>

							<div className="grid grid-cols-2 gap-2">
								<button
									type="button"
									onClick={() => fileInputRef.current?.click()}
									className="py-2 px-2.5 rounded-lg bg-[#20222a] hover:bg-[#282b35] text-slate-200 font-semibold text-[10.5px] border border-[#2f323e] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
								>
									<Upload className="w-3.5 h-3.5 text-[#00e5ff]" />
									<span>+ Upload Photo</span>
								</button>
								<input
									ref={fileInputRef}
									type="file"
									accept="image/*"
									className="hidden"
									onChange={(e) => {
										if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
									}}
								/>

								<button
									type="button"
									onClick={() => {
										setImageFilename("sample_jesus.jpg");
										setImageUrl("/community/sample_jesus.jpg");
										setGeneratedGif(null);
									}}
									className={`py-2 px-2.5 rounded-lg text-[10.5px] font-semibold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
										imageFilename === "sample_jesus.jpg"
											? "bg-[#00e5ff]/15 text-[#00e5ff] border-[#00e5ff]/50"
											: "bg-[#20222a] hover:bg-[#282b35] text-slate-300 border-[#2f323e]"
									}`}
								>
									<span>✨ Viral Sample</span>
								</button>
							</div>

							{imageFilename && (
								<div className="flex items-center justify-between text-[10px] text-slate-400 bg-[#101115] px-2 py-1 rounded border border-[#212328]">
									<span className="truncate max-w-[200px] font-mono">{imageFilename}</span>
									<span className="text-emerald-400 font-bold">✓ Ready</span>
								</div>
							)}
						</div>

						{/* 2. Banner Text Input & Presets */}
						<div className="flex flex-col gap-2.5 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<div className="flex items-center justify-between">
								<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
									<Type className="w-3.5 h-3.5 text-rose-400" />
									<span>Top Banner Text</span>
								</span>
								<span className="text-[9.5px] text-rose-400 font-mono font-bold">
									{(bannerText || "").length} chars
								</span>
							</div>

							<input
								type="text"
								value={bannerText}
								onChange={(e) => setBannerText(e.target.value)}
								placeholder="e.g. ONE LIKE ❤️"
								className="w-full bg-[#101115] border border-[#2b2d35] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-rose-500 font-bold"
							/>

							{/* 1-Click Viral Text Presets */}
							<div className="flex flex-wrap gap-1.5 pt-1">
								{textPresets.map((txt) => (
									<button
										key={txt}
										type="button"
										onClick={() => setBannerText(txt)}
										className={`px-2 py-1 rounded text-[10px] font-bold border transition-all cursor-pointer ${
											bannerText === txt
												? "bg-rose-500/20 text-rose-300 border-rose-500/60 shadow-sm"
												: "bg-[#20222a] text-slate-300 border-[#2f323e] hover:border-slate-500"
										}`}
									>
										{txt}
									</button>
								))}
							</div>
						</div>

						{/* 3. Banner Colors */}
						<div className="flex flex-col gap-2 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
								<Palette className="w-3.5 h-3.5 text-amber-400" />
								<span>Banner Color</span>
							</span>

							<div className="grid grid-cols-4 gap-1.5">
								{colorPresets.map((col) => (
									<button
										key={col.hex}
										type="button"
										onClick={() => setBannerColor(col.hex)}
										className={`p-1 rounded-md text-[9.5px] font-bold flex items-center gap-1 border transition-all cursor-pointer ${
											bannerColor === col.hex
												? "border-white bg-[#222530] text-white shadow-sm"
												: "border-[#2c2f3a] bg-[#1a1b22] text-slate-400 hover:text-slate-200"
										}`}
									>
										<span
											className="w-3 h-3 rounded-full border border-black/40 shrink-0"
											style={{ backgroundColor: col.hex }}
										/>
										<span className="truncate">{col.label.split(" ")[0]}</span>
									</button>
								))}
							</div>
						</div>

						{/* 4. Animation Mode Selector (Shake / Glow / Flash / Full) */}
						<div className="flex flex-col gap-2.5 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<div className="flex items-center justify-between">
								<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
									<Layers className="w-3.5 h-3.5 text-[#00e5ff]" />
									<span>Animation Effect</span>
								</span>
								<span className="text-[9.5px] font-mono text-[#00e5ff] font-bold">
									{animationMode === "bg_shake" && "🌀 BG Shake"}
									{animationMode === "bg_glow" && "✨ BG Glow"}
									{animationMode === "bg_blink" && "🖤 BG Flash"}
									{animationMode === "full_blink" && "⚡ Full Blink"}
								</span>
							</div>

							<div className="grid grid-cols-2 gap-2">
								<button
									type="button"
									onClick={() => setAnimationMode("bg_shake")}
									className={`p-2 rounded-lg text-left flex flex-col gap-0.5 border transition-all cursor-pointer ${
										animationMode === "bg_shake"
											? "bg-[#00e5ff]/15 text-white border-[#00e5ff]/60 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
									}`}
								>
									<span className="font-bold text-[10.5px] text-[#00e5ff]">🌀 BG Shake (কাঁপা)</span>
									<span className="text-[9px] text-slate-400 leading-tight">ছবি ঠিক থাকবে, পেছনের ব্যাকগ্রাউন্ড কাঁপবে</span>
								</button>

								<button
									type="button"
									onClick={() => setAnimationMode("bg_glow")}
									className={`p-2 rounded-lg text-left flex flex-col gap-0.5 border transition-all cursor-pointer ${
										animationMode === "bg_glow"
											? "bg-amber-500/15 text-white border-amber-500/60 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
									}`}
								>
									<span className="font-bold text-[10.5px] text-amber-300">✨ BG Glow (পালস)</span>
									<span className="text-[9px] text-slate-400 leading-tight">ব্যাকগ্রাউন্ডে উজ্জ্বল আলোর স্পন্দন</span>
								</button>

								<button
									type="button"
									onClick={() => setAnimationMode("bg_blink")}
									className={`p-2 rounded-lg text-left flex flex-col gap-0.5 border transition-all cursor-pointer ${
										animationMode === "bg_blink"
											? "bg-rose-500/15 text-white border-rose-500/60 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
									}`}
								>
									<span className="font-bold text-[10.5px] text-rose-300">🖤 BG Flash (ফ্ল্যাশ)</span>
									<span className="text-[9px] text-slate-400 leading-tight">ব্যানার থাকবে, ছবি ব্লিঙ্ক করবে</span>
								</button>

								<button
									type="button"
									onClick={() => setAnimationMode("full_blink")}
									className={`p-2 rounded-lg text-left flex flex-col gap-0.5 border transition-all cursor-pointer ${
										animationMode === "full_blink"
											? "bg-emerald-500/15 text-white border-emerald-500/60 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
									}`}
								>
									<span className="font-bold text-[10.5px] text-emerald-300">⚡ Full Blink (ক্লাসিক)</span>
									<span className="text-[9px] text-slate-400 leading-tight">ব্যানার ও ছবি একসাথে ব্লিঙ্ক করবে</span>
								</button>
							</div>
						</div>

						{/* 5. Speed (Interval) */}
						<div className="flex flex-col gap-2.5 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<div className="flex items-center justify-between">
								<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
									<Zap className="w-3.5 h-3.5 text-amber-400" />
									<span>Speed (Interval)</span>
								</span>
								<span className="text-[10px] font-mono text-[#00e5ff] font-bold">
									{blinkInterval.toFixed(2)}s {blinkInterval >= 0.7 ? "🌟 Slow & Smooth" : ""}
								</span>
							</div>

							<div className="grid grid-cols-4 gap-1">
								<button
									type="button"
									onClick={() => setBlinkInterval(0.70)}
									className={`py-1.5 rounded-lg text-[9.5px] font-bold border transition-all cursor-pointer ${
										blinkInterval === 0.70
											? "bg-cyan-500/20 text-cyan-300 border-cyan-500/60 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e]"
									}`}
								>
									🌟 Slow (0.70s)
								</button>
								<button
									type="button"
									onClick={() => setBlinkInterval(0.90)}
									className={`py-1.5 rounded-lg text-[9.5px] font-bold border transition-all cursor-pointer ${
										blinkInterval === 0.90
											? "bg-indigo-500/20 text-indigo-300 border-indigo-500/60"
											: "bg-[#20222a] text-slate-400 border-[#2f323e]"
									}`}
								>
									⏳ Very (0.90s)
								</button>
								<button
									type="button"
									onClick={() => setBlinkInterval(0.50)}
									className={`py-1.5 rounded-lg text-[9.5px] font-bold border transition-all cursor-pointer ${
										blinkInterval === 0.50
											? "bg-emerald-500/20 text-emerald-300 border-emerald-500/60"
											: "bg-[#20222a] text-slate-400 border-[#2f323e]"
									}`}
								>
									⚡ Med (0.50s)
								</button>
								<button
									type="button"
									onClick={() => setBlinkInterval(0.35)}
									className={`py-1.5 rounded-lg text-[9.5px] font-bold border transition-all cursor-pointer ${
										blinkInterval === 0.35
											? "bg-amber-500/20 text-amber-300 border-amber-500/60"
											: "bg-[#20222a] text-slate-400 border-[#2f323e]"
									}`}
								>
									🚀 Fast (0.35s)
								</button>
							</div>

							<input
								type="range"
								min={0.20}
								max={1.20}
								step={0.05}
								value={blinkInterval}
								onChange={(e) => setBlinkInterval(Number(e.target.value))}
								className="w-full accent-[#00e5ff] h-1 bg-[#252834] rounded cursor-pointer mt-1"
							/>
						</div>
					</div>
				</div>

				{/* 2. Center Panel: Live Simulated YouTube Community Feed & Canvas */}
				<div className="flex-1 flex flex-col bg-[#0b0c0f] overflow-hidden items-center justify-between p-4 relative">
					{/* Header toolbar for preview */}
					<div className="w-full max-w-md flex items-center justify-between text-xs pb-2 border-b border-[#1f2128]">
						<div className="flex items-center gap-2">
							<span className="font-bold text-slate-200">YouTube Community Post Preview</span>
							<span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
								Live Simulation
							</span>
						</div>

						{/* Play/Pause Live Blink */}
						<button
							type="button"
							onClick={() => setIsPlayingPreview((prev) => !prev)}
							className="px-2.5 py-1 rounded bg-[#181920] hover:bg-[#22242c] text-slate-300 text-[10px] font-bold flex items-center gap-1.5 border border-[#2b2e38] transition-all cursor-pointer"
						>
							{isPlayingPreview ? (
								<>
									<Pause className="w-3 h-3 text-amber-400 fill-current" />
									<span>Pause Blink</span>
								</>
							) : (
								<>
									<Play className="w-3 h-3 text-emerald-400 fill-current" />
									<span>Play Blink</span>
								</>
							)}
						</button>
					</div>

					{/* Simulated YouTube Community Post Card */}
					<div className="w-full max-w-md bg-[#131418] border border-[#24262f] rounded-xl overflow-hidden shadow-2xl flex flex-col my-auto">
						{/* Channel Header (Matches YouTube mobile app) */}
						<div className="p-3 flex items-center justify-between">
							<div className="flex items-center gap-2.5">
								<div className="w-8 h-8 rounded-full bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white font-extrabold text-xs shadow-md">
									A
								</div>
								<div className="flex flex-col">
									<span className="font-bold text-[11.5px] text-white leading-tight">
										{channelName}
									</span>
									<span className="text-[9.5px] text-slate-400">6 days ago</span>
								</div>
							</div>
							<span className="text-slate-500 text-sm font-bold">⋮</span>
						</div>

						{/* Post Caption */}
						<div className="px-3 pb-2 text-[11px] text-slate-200 font-medium">
							{postCaption}
						</div>

						{/* The 1:1 Square GIF Canvas Area */}
						<div className="w-full aspect-square bg-black relative flex flex-col overflow-hidden border-t border-b border-[#212328]">
							{generatedGif ? (
								/* Generated GIF Output Loop */
								<img
									src={generatedGif.url}
									alt="Community GIF"
									className="w-full h-full object-cover"
								/>
							) : (
								/* Live CSS Simulated Animation */
								<div
									className={`w-full h-full flex flex-col ${
										animationMode === "full_blink" && isPlayingPreview && previewFlashState === "alt"
											? "opacity-0"
											: "opacity-100"
									} transition-opacity duration-75`}
								>
									{/* Top Banner - Completely fixed & solid */}
									<div
										className="w-full flex items-center justify-center font-extrabold shadow-md shrink-0 px-2 z-10"
										style={{
											backgroundColor: bannerColor,
											color: textColor,
											height: `${(bannerHeight / 1080) * 100}%`,
											fontSize: `${Math.max(14, Math.round((fontSize / 1080) * 360))}px`,
										}}
									>
										<span className="tracking-wide text-center leading-none drop-shadow">
											{bannerText}
										</span>
									</div>

									{/* Image Below Banner */}
									<div className="flex-1 w-full bg-black flex items-center justify-center overflow-hidden relative">
										{imageUrl ? (
											<img
												src={imageUrl}
												alt="Community Preview"
												className="w-full h-full object-contain select-none"
												style={{
													// BG Shake Effect (Image stays intact, background shakes/trembles slightly)
													transform:
														animationMode === "bg_shake" && isPlayingPreview && previewFlashState === "alt"
															? "scale(1.035) translate(-2px, 2px)"
															: "scale(1.0) translate(0px, 0px)",
													// BG Glow Effect
													filter:
														animationMode === "bg_glow" && isPlayingPreview && previewFlashState === "alt"
															? "brightness(1.25) contrast(1.15) saturate(1.2)"
															: "none",
													// BG Flash (only image area blinks)
													opacity:
														animationMode === "bg_blink" && isPlayingPreview && previewFlashState === "alt"
															? 0
															: 1,
													transition: "transform 140ms ease-in-out, filter 180ms ease-in-out, opacity 60ms ease-in-out",
												}}
											/>
										) : (
											<div className="text-slate-500 text-xs">No image selected</div>
										)}
									</div>
								</div>
							)}

							{/* Live Simulation Indicator Pill */}
							{!generatedGif && isPlayingPreview && (
								<div className="absolute bottom-2 right-2 z-10 pointer-events-none bg-black/75 border border-white/20 px-2 py-0.5 rounded text-[8.5px] font-mono text-[#00e5ff] font-bold backdrop-blur-sm flex items-center gap-1">
									<span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
									<span>
										{animationMode === "bg_shake" && "🌀 BG SHAKE (SLOW)"}
										{animationMode === "bg_glow" && "✨ BG GLOW"}
										{animationMode === "bg_blink" && "🖤 BG FLASH"}
										{animationMode === "full_blink" && "⚡ FULL BLINK"}
										{" • "}{blinkInterval}s
									</span>
								</div>
							)}
						</div>

						{/* YouTube Engagement Stats Bar */}
						<div className="p-2.5 flex items-center justify-between text-slate-400 text-[11px] border-t border-[#1d1f26]">
							<div className="flex items-center gap-1.5 font-bold hover:text-white cursor-pointer">
								<ThumbsUp className="w-3.5 h-3.5" />
								<span>1.3M</span>
							</div>
							<div className="flex items-center gap-1 hover:text-white cursor-pointer">
								<Share2 className="w-3.5 h-3.5" />
							</div>
							<div className="flex items-center gap-1.5 hover:text-white cursor-pointer">
								<MessageSquare className="w-3.5 h-3.5" />
								<span>15K</span>
							</div>
						</div>
					</div>

					{/* Action Buttons & Status */}
					<div className="w-full max-w-md flex flex-col gap-2 pt-2">
						{generatedGif ? (
							<div className="flex items-center justify-between gap-2 bg-[#14151b] p-2 rounded-xl border border-emerald-500/50 shadow-lg">
								<div className="flex items-center gap-2 min-w-0">
									<CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
									<div className="flex flex-col min-w-0">
										<span className="text-[11px] font-bold text-white truncate">
											{generatedGif.filename}
										</span>
										<span className="text-[9.5px] text-emerald-400 font-mono">
											{generatedGif.sizeKb} KB • 1080x1080 • Infinite Loop ♾️
										</span>
									</div>
								</div>

								<div className="flex items-center gap-1.5 shrink-0">
									<button
										type="button"
										onClick={handleOpenFolder}
										className="px-2.5 py-1 bg-[#1e222d] hover:bg-[#282e3d] text-[#00e5ff] rounded text-[10.5px] font-bold flex items-center gap-1 border border-[#00e5ff]/40 cursor-pointer"
										title="Open in Documents/Studio"
									>
										<FolderOpen className="w-3.5 h-3.5" />
										<span>Folder</span>
									</button>
									<a
										href={generatedGif.url}
										download={generatedGif.filename}
										className="px-3 py-1 bg-[#00e5ff] hover:bg-[#00c5dc] text-black rounded text-[10.5px] font-extrabold flex items-center gap-1 shadow cursor-pointer"
									>
										<Download className="w-3.5 h-3.5 stroke-[2.5]" />
										<span>Download</span>
									</a>
								</div>
							</div>
						) : null}

						{/* Primary Generate Button */}
						<button
							type="button"
							onClick={handleGenerateGif}
							disabled={isGenerating || !imageUrl}
							className={`w-full py-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer ${
								isGenerating
									? "bg-[#21232b] text-slate-400 cursor-not-allowed border border-[#2e313c]"
									: "bg-gradient-to-r from-rose-500 via-rose-600 to-amber-500 text-white hover:brightness-110 shadow-rose-950"
							}`}
						>
							{isGenerating ? (
								<>
									<RefreshCw className="w-4 h-4 animate-spin text-[#00e5ff]" />
									<span>Rendering 1080x1080 Animated GIF with FFmpeg...</span>
								</>
							) : (
								<>
									<Sparkles className="w-4 h-4 text-amber-300" />
									<span>
										{generatedGif ? "Re-Generate YouTube GIF (.gif)" : "⚡ Generate YouTube Community GIF (.gif)"}
									</span>
								</>
							)}
						</button>
					</div>
				</div>

				{/* 3. Right Panel: YouTube Community Guide & Export Specs (320px) */}
				<div className="w-[320px] h-full shrink-0 border-l border-[#212328] bg-[#121316] p-3.5 flex flex-col justify-between overflow-y-auto">
					<div className="flex flex-col gap-4">
						<div className="flex items-center justify-between pb-2 border-b border-[#212328]">
							<span className="font-bold text-white text-xs flex items-center gap-1.5">
								<HelpCircle className="w-4 h-4 text-emerald-400" />
								<span>YouTube Community Guide</span>
							</span>
						</div>

						{/* Why this format goes viral */}
						<div className="bg-[#17181e] p-3 rounded-xl border border-[#272932] flex flex-col gap-1.5 text-[11px]">
							<span className="font-bold text-emerald-400 flex items-center gap-1">
								🔥 এটি কীভাবে ভাইরাল হয়?
							</span>
							<p className="text-slate-300 leading-relaxed text-[10.5px]">
								YouTube অ্যাপের হোম ফিড এবং কমিউনিটি ট্যাবে GIF ছবিগুলো স্বয়ংক্রিয়ভাবে চলতে (Auto-Play) থাকে।
								ছবি ঠিক রেখে ব্যাকগ্রাউন্ডে কাঁপুনি (BG Shake) অথবা আলোর ঝলকানি দর্শনার্থীদের চোখে দ্রুত ক্যাচ করে এবং প্রচুর লাইক ও সাবস্ক্রাইব নিয়ে আসে।
							</p>
						</div>

						{/* Specifications Box */}
						<div className="bg-[#17181e] p-3 rounded-xl border border-[#272932] flex flex-col gap-2 text-[10.5px]">
							<span className="font-bold text-slate-200">📌 এক্সপোর্ট স্পেসিফিকেশন:</span>
							<div className="flex flex-col gap-1 text-slate-300 font-mono">
								<div className="flex justify-between">
									<span>Ratio:</span>
									<span className="text-[#00e5ff] font-bold">1:1 Square</span>
								</div>
								<div className="flex justify-between">
									<span>Resolution:</span>
									<span className="text-[#00e5ff] font-bold">1080 x 1080 px</span>
								</div>
								<div className="flex justify-between">
									<span>Format:</span>
									<span className="text-emerald-400 font-bold">Animated GIF (.gif)</span>
								</div>
								<div className="flex justify-between">
									<span>Loop:</span>
									<span className="text-amber-400 font-bold">Infinite (0)</span>
								</div>
								<div className="flex justify-between">
									<span>Size:</span>
									<span className="text-emerald-400 font-bold">&lt; 1 MB (Safe &lt; 16MB)</span>
								</div>
							</div>
						</div>

						{/* Step-by-Step Upload Instructions */}
						<div className="bg-[#17181e] p-3 rounded-xl border border-[#272932] flex flex-col gap-2 text-[10.5px]">
							<span className="font-bold text-slate-200">🚀 ইউটিউবে যেভাবে আপলোড করবেন:</span>
							<ol className="list-decimal pl-4 space-y-1 text-slate-300">
								<li>ইউটিউব অ্যাপ বা স্টুডিওতে যান।</li>
								<li><strong className="text-white">+</strong> বাটনে ক্লিক করে <strong className="text-white">Create a post</strong> সিলেক্ট করুন।</li>
								<li><strong className="text-white">Image / GIF</strong> অপশনটি বেছে নিন।</li>
								<li>এই এক্সপোর্ট করা <strong className="text-emerald-400">.gif</strong> ফাইলটি সিলেক্ট করে আপলোড দিন!</li>
							</ol>
						</div>
					</div>

					{/* Bottom Open Folder Button */}
					<div className="pt-3 border-t border-[#212328] flex flex-col gap-2">
						<button
							type="button"
							onClick={handleOpenFolder}
							className="w-full py-2 bg-[#181a20] hover:bg-[#20232c] text-[#00e5ff] border border-[#00e5ff]/40 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
						>
							<FolderOpen className="w-3.5 h-3.5" />
							<span>Open Documents/Studio Folder</span>
						</button>
					</div>
				</div>
			</div>

			{/* Floating Completion Toast Notification */}
			{createToast && (
				<div className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-[#13151b]/95 border border-emerald-500/70 rounded-xl p-3.5 shadow-2xl backdrop-blur-md flex flex-col gap-2.5 animate-in slide-in-from-bottom-5 fade-in duration-300">
					<div className="flex items-start justify-between gap-2">
						<div className="flex items-center gap-2.5 min-w-0">
							<div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center shrink-0">
								<CheckCircle2 className="w-4 h-4 text-emerald-400" />
							</div>
							<div className="flex flex-col min-w-0">
								<span className="text-xs font-extrabold text-white truncate">
									Community GIF Created! 🖼️
								</span>
								<span className="text-[10px] text-emerald-400 font-semibold">
									ইউটিউব কমিউনিটি GIF তৈরি সম্পন্ন হয়েছে
								</span>
							</div>
						</div>
						<button
							type="button"
							onClick={() => setCreateToast(null)}
							className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
						>
							<X className="w-3.5 h-3.5" />
						</button>
					</div>

					<div className="bg-[#0b0c10] border border-[#21242e] rounded-lg p-2 flex flex-col gap-0.5 text-[10.5px]">
						<div className="flex items-center justify-between text-slate-300 gap-2">
							<span className="truncate font-mono font-medium text-slate-200">
								{createToast.filename}
							</span>
							<span className="text-[9px] text-emerald-400 font-mono font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30 shrink-0">
								✓ {createToast.sizeKb} KB
							</span>
						</div>
						<span className="text-[9.5px] text-slate-400 font-mono truncate">
							📂 Documents/Studio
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
