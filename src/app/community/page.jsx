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
	Sun,
	Flame,
	Cross,
} from "lucide-react";

export default function CommunityGifPage() {
	// Project & Upload State (Default to the new divine aura image)
	const [imageFilename, setImageFilename] = useState("divine_jesus_aura.jpg");
	const [imageUrl, setImageUrl] = useState("/community/divine_jesus_aura.jpg");
	const [isUploading, setIsUploading] = useState(false);

	// Banner & Customization State
	const [bannerText, setBannerText] = useState("ONE LIKE ❤️");
	const [bannerColor, setBannerColor] = useState("#E11D48");
	const [textColor, setTextColor] = useState("#FFFFFF");
	const [blinkInterval, setBlinkInterval] = useState(0.70); // Default slow and smooth
	const [animationMode, setAnimationMode] = useState("bg_rainbow_sparks"); // 'bg_rainbow_sparks' (default), 'bg_divine_rays', 'bg_celestial_beams', 'bg_shake', 'full_blink'
	const [bannerHeight, setBannerHeight] = useState(160);
	const [fontSize, setFontSize] = useState(64);

	// Live Preview State (Simulated Real-time Rays & Aura)
	const [isPlayingPreview, setIsPlayingPreview] = useState(true);
	const [previewFlashState, setPreviewFlashState] = useState("visible"); // 'visible' or 'alt'

	// Generation State
	const [isGenerating, setIsGenerating] = useState(false);
	const [generatedGif, setGeneratedGif] = useState(null);
	const [createToast, setCreateToast] = useState(null);
	const [errorMessage, setErrorMessage] = useState("");

	const fileInputRef = useRef(null);

	// Live animation loop in preview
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

	// Generate YouTube Community Looping GIF via Python & FFmpeg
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
					fps: 12,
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
				{/* 1. Left Panel: Customizer (380px) */}
				<div className="w-[380px] h-full shrink-0 border-r border-[#212328] bg-[#121316] flex flex-col overflow-y-auto">
					<div className="p-3 border-b border-[#212328] flex items-center justify-between">
						<span className="font-bold text-white text-xs flex items-center gap-1.5">
							<Sliders className="w-4 h-4 text-[#00e5ff]" />
							<span>GIF Settings & Rays</span>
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

							<div className="grid grid-cols-4 gap-1.5">
								<button
									type="button"
									onClick={() => fileInputRef.current?.click()}
									className="py-2 px-1 rounded-lg bg-[#20222a] hover:bg-[#282b35] text-slate-200 font-semibold text-[9.5px] border border-[#2f323e] flex items-center justify-center gap-1 transition-all cursor-pointer"
								>
									<Upload className="w-3 h-3 text-[#00e5ff]" />
									<span>Upload</span>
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
										setImageFilename("divine_jesus_aura.jpg");
										setImageUrl("/community/divine_jesus_aura.jpg");
										setGeneratedGif(null);
									}}
									className={`py-2 px-1 rounded-lg text-[9.5px] font-semibold border flex items-center justify-center gap-0.5 transition-all cursor-pointer ${
										imageFilename === "divine_jesus_aura.jpg"
											? "bg-[#00e5ff]/15 text-[#00e5ff] border-[#00e5ff]/50"
											: "bg-[#20222a] hover:bg-[#282b35] text-slate-300 border-[#2f323e]"
									}`}
								>
									<span>✨ Aura</span>
								</button>

								<button
									type="button"
									onClick={() => {
										setImageFilename("sacred_heart_jesus.jpg");
										setImageUrl("/community/sacred_heart_jesus.jpg");
										setGeneratedGif(null);
									}}
									className={`py-2 px-1 rounded-lg text-[9.5px] font-semibold border flex items-center justify-center gap-0.5 transition-all cursor-pointer ${
										imageFilename === "sacred_heart_jesus.jpg"
											? "bg-rose-500/15 text-rose-300 border-rose-500/50"
											: "bg-[#20222a] hover:bg-[#282b35] text-slate-300 border-[#2f323e]"
									}`}
								>
									<span>💖 Heart</span>
								</button>

								<button
									type="button"
									onClick={() => {
										setImageFilename("sample_jesus.jpg");
										setImageUrl("/community/sample_jesus.jpg");
										setGeneratedGif(null);
									}}
									className={`py-2 px-1 rounded-lg text-[9.5px] font-semibold border flex items-center justify-center gap-0.5 transition-all cursor-pointer ${
										imageFilename === "sample_jesus.jpg"
											? "bg-[#00e5ff]/15 text-[#00e5ff] border-[#00e5ff]/50"
											: "bg-[#20222a] hover:bg-[#282b35] text-slate-300 border-[#2f323e]"
									}`}
								>
									<span>✝️ Classic</span>
								</button>
							</div>

							{imageFilename && (
								<div className="flex items-center justify-between text-[10px] text-slate-400 bg-[#101115] px-2 py-1 rounded border border-[#212328]">
									<span className="truncate max-w-[200px] font-mono">{imageFilename}</span>
									<span className="text-emerald-400 font-bold">✓ Ready</span>
								</div>
							)}
						</div>

						{/* 2. Top Banner Text Input & Presets */}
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

						{/* 4. Divine Rays & Aura Animation Modes */}
						<div className="flex flex-col gap-2.5 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<div className="flex items-center justify-between">
								<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
									<Sparkles className="w-3.5 h-3.5 text-amber-300" />
									<span>Divine Light Rays & Aura</span>
								</span>
								<span className="text-[9.5px] font-mono text-[#00e5ff] font-bold">
									{animationMode === "bg_rainbow_sparks" && "🌈 Rainbow Burst"}
									{animationMode === "bg_divine_rays" && "☀️ Golden Sunburst"}
									{animationMode === "bg_celestial_beams" && "✝️ Celestial Beams"}
									{animationMode === "bg_shake" && "🌀 BG Shake"}
									{animationMode === "full_blink" && "⚡ Full Blink"}
								</span>
							</div>

							<div className="flex flex-col gap-1.5">
								{/* Option 1: Rainbow Sparks (PicMix Style - Default) */}
								<button
									type="button"
									onClick={() => setAnimationMode("bg_rainbow_sparks")}
									className={`p-2 rounded-lg text-left flex items-center justify-between border transition-all cursor-pointer ${
										animationMode === "bg_rainbow_sparks"
											? "bg-gradient-to-r from-cyan-500/15 via-emerald-500/15 to-purple-500/15 text-white border-[#00e5ff]/70 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
									}`}
								>
									<div className="flex flex-col gap-0.5">
										<span className="font-bold text-[11px] text-[#00e5ff] flex items-center gap-1">
											<span>🌈 Rainbow Sparkler Rays (রঙিন রশ্মি - PicMix)</span>
											<span className="text-[8.5px] bg-[#00e5ff]/20 text-[#00e5ff] px-1 rounded font-mono">Default</span>
										</span>
										<span className="text-[9.5px] text-slate-400 leading-tight">
											ছবি ঠিক থাকবে, চারদিকে রঙিন রশ্মি ও উজ্জ্বল আভা ছড়িয়ে পড়বে
										</span>
									</div>
								</button>

								{/* Option 2: Divine Golden Rays */}
								<button
									type="button"
									onClick={() => setAnimationMode("bg_divine_rays")}
									className={`p-2 rounded-lg text-left flex items-center justify-between border transition-all cursor-pointer ${
										animationMode === "bg_divine_rays"
											? "bg-amber-500/15 text-white border-amber-500/70 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
									}`}
								>
									<div className="flex flex-col gap-0.5">
										<span className="font-bold text-[11px] text-amber-300">☀️ Divine Golden Sunburst (স্বর্গীয় সোনালী রশ্মি)</span>
										<span className="text-[9.5px] text-slate-400 leading-tight">
											মাথার পেছন থেকে স্বর্ণালী আলোর রশ্মি ও উজ্জ্বল আলোর বলয়
										</span>
									</div>
								</button>

								{/* Option 3: Celestial Beams */}
								<button
									type="button"
									onClick={() => setAnimationMode("bg_celestial_beams")}
									className={`p-2 rounded-lg text-left flex items-center justify-between border transition-all cursor-pointer ${
										animationMode === "bg_celestial_beams"
											? "bg-indigo-500/15 text-white border-indigo-500/70 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
									}`}
								>
									<div className="flex flex-col gap-0.5">
										<span className="font-bold text-[11px] text-indigo-300">✝️ Celestial Blue-White Beams (নীলাভ স্বর্গীয় রশ্মি)</span>
										<span className="text-[9.5px] text-slate-400 leading-tight">
											ক্রুশ ও আকাশ থেকে বিচ্ছুরিত নীল-সাদা স্বর্গীয় আলোকচ্ছটা
										</span>
									</div>
								</button>

								{/* Option 4: Background Shake */}
								<button
									type="button"
									onClick={() => setAnimationMode("bg_shake")}
									className={`p-1.5 px-2 rounded-lg text-left flex items-center justify-between border transition-all cursor-pointer ${
										animationMode === "bg_shake"
											? "bg-slate-700/30 text-white border-slate-500 shadow-sm"
											: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
									}`}
								>
									<span className="font-bold text-[10px] text-slate-300">🌀 BG Shake (হালকা কাঁপুনি)</span>
									<span className="text-[8.5px] text-slate-400">ছবি ঠিক, ব্যাকগ্রাউন্ড কাঁপবে</span>
								</button>
							</div>
						</div>

						{/* 5. Speed (Interval) */}
						<div className="flex flex-col gap-2.5 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<div className="flex items-center justify-between">
								<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
									<Zap className="w-3.5 h-3.5 text-amber-400" />
									<span>Animation Speed (Interval)</span>
								</span>
								<span className="text-[10px] font-mono text-[#00e5ff] font-bold">
									{blinkInterval.toFixed(2)}s {blinkInterval >= 0.7 ? "🌟 Smooth Slow" : ""}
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

				{/* 2. Center Panel: Clean Real-time Preview & Output */}
				<div className="flex-1 flex flex-col bg-[#0b0c0f] overflow-hidden items-center justify-between p-4 relative">
					{/* Header toolbar for preview */}
					<div className="w-full max-w-md flex items-center justify-between text-xs pb-2 border-b border-[#1f2128]">
						<div className="flex items-center gap-2">
							<span className="font-bold text-slate-200">YouTube Community Post Preview</span>
							<span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
								Live Rays Simulation
							</span>
						</div>

						{/* Play/Pause */}
						<button
							type="button"
							onClick={() => setIsPlayingPreview((prev) => !prev)}
							className="px-2.5 py-1 rounded bg-[#181920] hover:bg-[#22242c] text-slate-300 text-[10px] font-bold flex items-center gap-1.5 border border-[#2b2e38] transition-all cursor-pointer"
						>
							{isPlayingPreview ? (
								<>
									<Pause className="w-3 h-3 text-amber-400 fill-current" />
									<span>Pause</span>
								</>
							) : (
								<>
									<Play className="w-3 h-3 text-emerald-400 fill-current" />
									<span>Play</span>
								</>
							)}
						</button>
					</div>

					{/* Clean YouTube Community Post Card (No "Arena Live" dummy header!) */}
					<div className="w-full max-w-md bg-[#131418] border border-[#24262f] rounded-xl overflow-hidden shadow-2xl flex flex-col my-auto">
						{/* Clean Top Title Bar */}
						<div className="px-3 py-2 flex items-center justify-between border-b border-[#212328] bg-[#16171d]">
							<div className="flex items-center gap-2">
								<span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
								<span className="font-bold text-[11px] text-white">YouTube Community Post (1:1)</span>
							</div>
							<span className="text-[9.5px] text-[#00e5ff] font-mono font-bold">1080 × 1080 px</span>
						</div>

						{/* The 1:1 Square Canvas Area */}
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
								<div className="w-full h-full flex flex-col relative overflow-hidden bg-black">
									{/* Top Banner - Completely fixed & solid */}
									<div
										className="w-full flex items-center justify-center font-extrabold shadow-md shrink-0 px-2 z-20"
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

									{/* Image & Divine Background Rays Container */}
									<div className="flex-1 w-full bg-black flex items-center justify-center overflow-hidden relative">
										{/* Mode 1: Rainbow Sparkler Rays Simulation (PicMix style) */}
										{animationMode === "bg_rainbow_sparks" && isPlayingPreview && (
											<div
												className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center z-0"
												style={{
													transform: previewFlashState === "alt" ? "scale(1.04)" : "scale(0.98)",
													transition: "transform 250ms ease-in-out",
												}}
											>
												{/* Rotating multi-color rays */}
												<div
													className="w-[190%] h-[190%] rounded-full animate-spin"
													style={{
														animationDuration: "5s",
														background: `conic-gradient(
															#00b4ff 0deg 45deg,
															#2850ff 45deg 90deg,
															#50f064 90deg 135deg,
															#f0ff3c 135deg 180deg,
															#ff8c28 180deg 225deg,
															#dc3cff 225deg 270deg,
															#00b4ff 270deg 360deg
														)`,
														maskImage: "radial-gradient(circle, transparent 18%, black 24%, black 72%, transparent 88%)",
														WebkitMaskImage: "radial-gradient(circle, transparent 18%, black 24%, black 72%, transparent 88%)",
														filter: "blur(3px)",
														opacity: 0.9,
													}}
												/>
												{/* Silhouette glowing halo aura */}
												<div
													className="absolute w-52 h-52 rounded-full border-2 border-white/60"
													style={{
														boxShadow: "0 0 40px 18px rgba(255,255,255,0.5)",
														filter: "blur(3px)",
													}}
												/>
											</div>
										)}

										{/* Mode 2: Golden Sunburst Simulation */}
										{animationMode === "bg_divine_rays" && isPlayingPreview && (
											<div
												className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center z-0"
												style={{
													transform: previewFlashState === "alt" ? "scale(1.04)" : "scale(1.0)",
													transition: "transform 250ms ease-in-out",
												}}
											>
												<div
													className="w-[190%] h-[190%] rounded-full animate-spin"
													style={{
														animationDuration: "7s",
														background: `repeating-conic-gradient(
															from 0deg,
															rgba(255, 220, 110, 0.75) 0deg 5deg,
															transparent 5deg 10deg
														)`,
														maskImage: "radial-gradient(circle, transparent 16%, black 22%, black 75%, transparent 90%)",
														WebkitMaskImage: "radial-gradient(circle, transparent 16%, black 22%, black 75%, transparent 90%)",
														filter: "blur(3px)",
													}}
												/>
												<div
													className="absolute top-[18%] w-36 h-36 rounded-full border-4 border-amber-300/80"
													style={{
														boxShadow: "0 0 35px 18px rgba(255, 215, 0, 0.65)",
														filter: "blur(2px)",
													}}
												/>
											</div>
										)}

										{/* Mode 3: Celestial Beams Simulation */}
										{animationMode === "bg_celestial_beams" && isPlayingPreview && (
											<div
												className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center z-0"
												style={{
													transform: previewFlashState === "alt" ? "scale(1.03)" : "scale(1.0)",
													transition: "transform 250ms ease-in-out",
												}}
											>
												<div
													className="w-[190%] h-[190%] rounded-full animate-spin"
													style={{
														animationDuration: "9s",
														background: `repeating-conic-gradient(
															from 0deg,
															rgba(180, 230, 255, 0.7) 0deg 6deg,
															transparent 6deg 12deg
														)`,
														maskImage: "radial-gradient(circle, transparent 16%, black 22%, black 75%, transparent 90%)",
														WebkitMaskImage: "radial-gradient(circle, transparent 16%, black 22%, black 75%, transparent 90%)",
														filter: "blur(3px)",
													}}
												/>
											</div>
										)}

										{/* Main Subject Image (Foreground - Remains 100% Intact) */}
										{imageUrl ? (
											<img
												src={imageUrl}
												alt="Community Preview"
												className="w-full h-full object-contain select-none relative z-10"
												style={{
													transform:
														animationMode === "bg_shake" && isPlayingPreview && previewFlashState === "alt"
															? "scale(1.035) translate(-2px, 2px)"
															: "scale(1.0)",
													transition: "transform 140ms ease-in-out",
												}}
											/>
										) : (
											<div className="text-slate-500 text-xs z-10">No image selected</div>
										)}
									</div>
								</div>
							)}

							{/* Live Simulation Indicator Pill */}
							{!generatedGif && isPlayingPreview && (
								<div className="absolute bottom-2 right-2 z-30 pointer-events-none bg-black/75 border border-white/20 px-2 py-0.5 rounded text-[8.5px] font-mono text-[#00e5ff] font-bold backdrop-blur-sm flex items-center gap-1">
									<span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
									<span>
										{animationMode === "bg_rainbow_sparks" && "🌈 RAINBOW SPARKS"}
										{animationMode === "bg_divine_rays" && "☀️ GOLDEN SUNBURST"}
										{animationMode === "bg_celestial_beams" && "✝️ CELESTIAL BEAMS"}
										{animationMode === "bg_shake" && "🌀 BG SHAKE"}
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
									<span>Rendering 1080x1080 Divine Rays Animated GIF...</span>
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

				{/* 3. Right Panel: YouTube Community Guide (320px) */}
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
								ছবির সাবজেক্ট স্থির রেখে পেছনে স্বর্গীয় আলোক রশ্মি (Divine Rays) এবং উজ্জ্বল আলোর বলয় দর্শকদের চোখে তীব্র আকর্ষণ তৈরি করে এবং লক্ষ লক্ষ লাইক নিয়ে আসে।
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
									<span className="text-emerald-400 font-bold">&lt; 3 MB (Safe &lt; 16MB)</span>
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
								<span className="font-extrabold text-white text-xs truncate">
									GIF Generated Successfully! 🎉
								</span>
								<span className="text-[10px] text-slate-300 truncate">
									{createToast.filename} ({createToast.sizeKb} KB)
								</span>
							</div>
						</div>
						<button
							type="button"
							onClick={() => setCreateToast(null)}
							className="text-slate-400 hover:text-white p-1 rounded-md transition-colors cursor-pointer"
						>
							<X className="w-3.5 h-3.5" />
						</button>
					</div>

					<div className="flex items-center justify-between gap-2 pt-1 border-t border-[#232733]">
						<button
							type="button"
							onClick={handleOpenFolder}
							className="text-[11px] text-[#00e5ff] hover:underline flex items-center gap-1 font-bold cursor-pointer"
						>
							<FolderOpen className="w-3 h-3" />
							<span>Open Studio Folder</span>
						</button>
						<span className="text-[10px] text-emerald-400 font-mono font-bold">Saved in Documents/Studio</span>
					</div>
				</div>
			)}
		</div>
	);
}
