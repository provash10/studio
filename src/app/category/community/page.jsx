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
	Video,
	Film,
} from "lucide-react";
import GifStudio from "@/components/GifStudio";

export default function CommunityGifPage() {
	// 1-Click Viral Media Presets (From user references)
	const viralPresets = [
		{
			id: "overlay_sacred_crown.mp4",
			title: "💖 Sacred Heart & Crown",
			badge: "Video 4",
			desc: "ঝলমলে আলোর মুকুট ও পবিত্র হৃদয়ের স্বর্গীয় রশ্মি",
			url: "/community/overlays/overlay_sacred_crown.mp4",
			isVideo: true,
		},
		{
			id: "overlay_golden_sunset.mp4",
			title: "☀️ Golden Sunburst Rays",
			badge: "Video 2",
			desc: "মাথার পেছন থেকে সূর্যাস্তের বাস্তবসম্মত সোনালী রশ্মি",
			url: "/community/overlays/overlay_golden_sunset.mp4",
			isVideo: true,
		},
		{
			id: "overlay_divine_cross.mp4",
			title: "✝️ Divine Cross & Beams",
			badge: "Video 1",
			desc: "পবিত্র ক্রুশ ও আকাশ থেকে বিচ্ছুরিত স্বর্গীয় আলোর বিম",
			url: "/community/overlays/overlay_divine_cross.mp4",
			isVideo: true,
		},
		{
			id: "overlay_halo_city.mp4",
			title: "🏙️ Sunset Halo Ring",
			badge: "Video 3",
			desc: "মাথার পেছনে উজ্জ্বল আলোর বলয় ও রক্তিম আকাশ",
			url: "/community/overlays/overlay_halo_city.mp4",
			isVideo: true,
		},
		{
			id: "divine_jesus_aura.jpg",
			title: "🌈 Rainbow Sparkler Aura",
			badge: "PicMix",
			desc: "৩৬০ ডিগ্রি রঙিন আলোক রশ্মি ও আভা (PicMix স্টাইল)",
			url: "/community/divine_jesus_aura.jpg",
			isVideo: false,
		},
		{
			id: "sample_jesus.jpg",
			title: "✨ Classic Portrait",
			badge: "Portrait",
			desc: "শান্ত ভঙ্গিমায় ক্লাসিক যিশুখ্রিস্টের প্রতিকৃতি",
			url: "/community/sample_jesus.jpg",
			isVideo: false,
		},
	];

	// Project & Upload State (Default to the stunning Video 4 Sacred Crown)
	const [imageFilename, setImageFilename] = useState("overlay_sacred_crown.mp4");
	const [imageUrl, setImageUrl] = useState("/community/overlays/overlay_sacred_crown.mp4");
	const [isUploading, setIsUploading] = useState(false);

	// Banner & Customization State
	const [bannerText, setBannerText] = useState("ONE LIKE ❤️");
	const [bannerColor, setBannerColor] = useState("#E11D48");
	const [textColor, setTextColor] = useState("#FFFFFF");
	const [blinkInterval, setBlinkInterval] = useState(0.70);
	const [animationMode, setAnimationMode] = useState("video_preset"); // 'video_preset', 'bg_rainbow_sparks', 'bg_divine_rays', 'bg_shake'
	const [bannerHeight, setBannerHeight] = useState(160);
	const [fontSize, setFontSize] = useState(64);

	// Live Preview State
	const [isPlayingPreview, setIsPlayingPreview] = useState(true);
	const [previewFlashState, setPreviewFlashState] = useState("visible");

	// Generation State
	const [activeStudioTab, setActiveStudioTab] = useState("canvas"); // 'canvas' or 'video'
	const [isGenerating, setIsGenerating] = useState(false);
	const [generatedGif, setGeneratedGif] = useState(null);
	const [createToast, setCreateToast] = useState(null);
	const [errorMessage, setErrorMessage] = useState("");

	const fileInputRef = useRef(null);
	const videoPreviewRef = useRef(null);

	const isCurrentVideo = imageUrl.toLowerCase().endsWith(".mp4") || imageUrl.toLowerCase().endsWith(".mov");

	// Live simulation timer for image effects
	useEffect(() => {
		if (!isPlayingPreview) {
			setPreviewFlashState("visible");
			if (videoPreviewRef.current) videoPreviewRef.current.pause();
			return;
		}

		if (videoPreviewRef.current) videoPreviewRef.current.play().catch(() => {});

		const halfIntervalMs = Math.max(100, Math.round((blinkInterval * 1000) / 2));
		const timer = setInterval(() => {
			setPreviewFlashState((prev) => (prev === "visible" ? "alt" : "visible"));
		}, halfIntervalMs);

		return () => clearInterval(timer);
	}, [isPlayingPreview, blinkInterval, imageUrl]);

	// Open Documents/Studio Folder
	const handleOpenFolder = async () => {
		try {
			await fetch("/api/open-folder", { method: "POST" });
		} catch (err) {
			console.error("Open folder error:", err);
		}
	};

	// Handle File Upload (Supports both Video and Image!)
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

			{/* Mode Switcher Banner */}
			<div className="h-10 bg-[#111216] border-b border-[#212328] px-4 flex items-center justify-between text-xs shrink-0">
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={() => setActiveStudioTab("canvas")}
						className={`px-3 py-1 rounded-md font-bold transition flex items-center gap-1.5 ${
							activeStudioTab === "canvas"
								? "bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-md shadow-rose-500/20"
								: "bg-slate-800 text-slate-300 hover:bg-slate-700"
						}`}
					>
						✨ 100% Client Canvas GIF Studio (PicMix Engine)
					</button>
					<button
						type="button"
						onClick={() => setActiveStudioTab("video")}
						className={`px-3 py-1 rounded-md font-bold transition flex items-center gap-1.5 ${
							activeStudioTab === "video"
								? "bg-[#00e5ff] text-black shadow-md shadow-[#00e5ff]/20"
								: "bg-slate-800 text-slate-300 hover:bg-slate-700"
						}`}
					>
						🎬 1080p Video Overlay Generator
					</button>
				</div>
				<span className="text-[11px] text-slate-400">
					{activeStudioTab === "canvas"
						? "Client-side Canvas 2D • gifenc Web Worker • Zero server lag"
						: "Server FFmpeg 1080p rendering"}
				</span>
			</div>

			{activeStudioTab === "canvas" ? (
				<div className="flex-1 overflow-hidden">
					<GifStudio />
				</div>
			) : (
				/* Main Workspace (3 Columns) */
				<div className="flex-1 flex overflow-hidden">
				{/* 1. Left Panel: Media Presets & Customizer (380px) */}
				<div className="w-[380px] h-full shrink-0 border-r border-[#212328] bg-[#121316] flex flex-col overflow-y-auto">
					<div className="p-3 border-b border-[#212328] flex items-center justify-between">
						<span className="font-bold text-white text-xs flex items-center gap-1.5">
							<Sliders className="w-4 h-4 text-[#00e5ff]" />
							<span>Media & Video Overlays</span>
						</span>
						<span className="text-[10px] font-mono text-[#00e5ff] bg-[#00e5ff]/10 px-2 py-0.5 rounded border border-[#00e5ff]/30 font-bold">
							1:1 Square (1080x1080)
						</span>
					</div>

					<div className="p-3.5 flex flex-col gap-4 text-xs">
						{/* 1. Viral Video Overlays & Media Presets */}
						<div className="flex flex-col gap-2 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<div className="flex items-center justify-between">
								<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
									<Film className="w-3.5 h-3.5 text-[#00e5ff]" />
									<span>Viral Light Rays & Video Clips</span>
								</span>
								<button
									type="button"
									onClick={() => fileInputRef.current?.click()}
									className="text-[10px] text-[#00e5ff] hover:underline flex items-center gap-1 font-bold cursor-pointer"
								>
									<Upload className="w-3 h-3" />
									<span>+ Upload File</span>
								</button>
								<input
									ref={fileInputRef}
									type="file"
									accept="image/*,video/*"
									className="hidden"
									onChange={(e) => {
										if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
									}}
								/>
							</div>

							<div className="flex flex-col gap-1.5 pt-1">
								{viralPresets.map((preset) => (
									<button
										key={preset.id}
										type="button"
										onClick={() => {
											setImageFilename(preset.id);
											setImageUrl(preset.url);
											setGeneratedGif(null);
											setAnimationMode(preset.isVideo ? "video_preset" : "bg_rainbow_sparks");
										}}
										className={`p-2 rounded-lg text-left flex items-center justify-between border transition-all cursor-pointer ${
											imageFilename === preset.id
												? "bg-[#00e5ff]/15 text-white border-[#00e5ff]/70 shadow-sm"
												: "bg-[#20222a] text-slate-400 border-[#2f323e] hover:border-slate-500"
										}`}
									>
										<div className="flex flex-col gap-0.5 min-w-0">
											<span className="font-bold text-[11px] text-slate-100 flex items-center gap-1.5 truncate">
												<span>{preset.title}</span>
												<span className="text-[8px] px-1 py-0.2 rounded font-mono bg-white/10 text-slate-300">
													{preset.badge}
												</span>
											</span>
											<span className="text-[9.5px] text-slate-400 truncate">
												{preset.desc}
											</span>
										</div>
										<span className="text-xs shrink-0 text-[#00e5ff]">
											{preset.isVideo ? "▶️" : "🖼️"}
										</span>
									</button>
								))}
							</div>

							{imageFilename && (
								<div className="flex items-center justify-between text-[10px] text-slate-400 bg-[#101115] px-2 py-1 rounded border border-[#212328] mt-1">
									<span className="truncate max-w-[220px] font-mono">{imageFilename}</span>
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

						{/* 4. Speed (Interval / Loop Duration) */}
						<div className="flex flex-col gap-2.5 bg-[#17181d] p-3 rounded-xl border border-[#262830]">
							<div className="flex items-center justify-between">
								<span className="font-bold text-slate-200 text-[11px] flex items-center gap-1.5">
									<Zap className="w-3.5 h-3.5 text-amber-400" />
									<span>Loop Speed (Duration)</span>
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
								max={1.50}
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
								Live Simulation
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

					{/* Clean YouTube Community Post Card */}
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
								/* Live Real-time Simulation */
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

									{/* Main Content Area (Video or Image) */}
									<div className="flex-1 w-full bg-black flex items-center justify-center overflow-hidden relative">
										{isCurrentVideo ? (
											/* Real Video Playing Live in 1:1 Viewport */
											<video
												ref={videoPreviewRef}
												src={imageUrl}
												autoPlay
												loop
												muted
												playsInline
												className="w-full h-full object-cover select-none"
											/>
										) : (
											/* Image with Live Sparkler Rays */
											<div className="w-full h-full relative flex items-center justify-center overflow-hidden">
												{/* Background Rays */}
												{isPlayingPreview && (
													<div
														className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center z-0"
														style={{
															transform: previewFlashState === "alt" ? "scale(1.04)" : "scale(0.98)",
															transition: "transform 250ms ease-in-out",
														}}
													>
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
														<div
															className="absolute w-52 h-52 rounded-full border-2 border-white/60"
															style={{
																boxShadow: "0 0 40px 18px rgba(255,255,255,0.5)",
																filter: "blur(3px)",
															}}
														/>
													</div>
												)}
												<img
													src={imageUrl}
													alt="Community Preview"
													className="w-full h-full object-contain select-none relative z-10"
												/>
											</div>
										)}
									</div>
								</div>
							)}

							{/* Live Simulation Indicator Pill */}
							{!generatedGif && (
								<div className="absolute bottom-2 right-2 z-30 pointer-events-none bg-black/75 border border-white/20 px-2 py-0.5 rounded text-[8.5px] font-mono text-[#00e5ff] font-bold backdrop-blur-sm flex items-center gap-1">
									<span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
									<span>
										{isCurrentVideo ? "▶️ VIDEO OVERLAY" : "🌈 SPARKLE RAYS"}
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
									<span>Rendering 1080x1080 Cinematic GIF for YouTube...</span>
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
								সিনেমাটিক আলোর বিচ্ছুরণ (Light Rays) ও উজ্জ্বল আভা দর্শকদের চোখে সরাসরি আকর্ষণ তৈরি করে এবং মিলিয়ন মিলিয়ন ভিউ ও লাইক নিয়ে আসে।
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
									<span>Safe Size:</span>
									<span className="text-emerald-400 font-bold">&lt; 6 MB (Limit: 16MB)</span>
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
			)}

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
