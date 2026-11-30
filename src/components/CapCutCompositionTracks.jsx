"use client";

import React, { useState, useEffect } from "react";
import {
	ChevronDown,
	Film,
	Mic,
	Music,
	Square,
	Lock,
	Eye,
	CheckCircle2,
	Layers,
	Sparkles,
} from "lucide-react";

export default function CapCutCompositionTracks({
	videoTitle = "Rustic wooden...",
	videoFilename = null,
	processedVideoUrl = null,
	processedFilename = null,
	duration = 18.14,
	voiceoverFileName = null,
	selectedVoice = "en-US-ChristopherNeural",
	bgmTrackName = "bg3.mp4",
	bgmEnabled = true,
	blackBgLayer = true,
	initialOpen = false,
	category = "main",
}) {
	const [isOpen, setIsOpen] = useState(initialOpen);

	useEffect(() => {
		try {
			const saved = localStorage.getItem("studio_tracks_open");
			if (saved !== null) {
				setIsOpen(saved === "true");
			}
		} catch {}
	}, []);

	const toggleOpen = () => {
		setIsOpen((prev) => {
			const next = !prev;
			try {
				localStorage.setItem("studio_tracks_open", String(next));
			} catch {}
			return next;
		});
	};

	const formatCapCutTime = (seconds) => {
		const safeSec = Math.max(0, Number(seconds) || 0);
		const m = Math.floor((safeSec % 3600) / 60);
		const s = Math.floor(safeSec % 60);
		return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
	};

	const formattedDuration = formatCapCutTime(duration || 18.14);

	// Display name for voice
	const voiceDisplayName = (() => {
		if (category === "magic") return "Original Audio (Uncompressed Natural Sound)";
		if (voiceoverFileName) return voiceoverFileName;
		if (selectedVoice.includes("Christopher")) return "ElevenLabs / TTS: Christopher (Viral Male)";
		if (selectedVoice.includes("Pradeep")) return "ElevenLabs / TTS: Pradeep (Bangla Male)";
		if (selectedVoice.includes("Nabanita")) return "ElevenLabs / TTS: Nabanita (Bangla Female)";
		if (selectedVoice.includes("Jenny")) return "ElevenLabs / TTS: Jenny (Viral Female)";
		if (selectedVoice.includes("Rachel")) return "ElevenLabs: Rachel (Natural)";
		if (selectedVoice.includes("Adam")) return "ElevenLabs: Adam (Deep Male)";
		return `Voice: ${selectedVoice}`;
	})();

	const videoDisplayName = processedFilename
		? processedFilename
		: videoTitle || "Rustic wooden...";

	return (
		<div className="border border-[#00e5ff]/40 bg-[#12151c] rounded-xl overflow-hidden shadow-lg transition-all">
			{/* Accordion Header with Down Arrow */}
			<button
				type="button"
				onClick={toggleOpen}
				className={`w-full flex items-center justify-between px-3 py-2.5 bg-[#161a24] hover:bg-[#1c2230] transition-all cursor-pointer text-left group ${
					isOpen ? "border-b border-[#232b3a]" : ""
				}`}
			>
				<div className="flex items-center gap-2 min-w-0">
					<div className="w-6 h-6 rounded bg-[#00e5ff]/20 flex items-center justify-center shrink-0 border border-[#00e5ff]/50 group-hover:bg-[#00e5ff]/30">
						<Layers className="w-3.5 h-3.5 text-[#00e5ff]" />
					</div>
					<div className="flex flex-col min-w-0">
						<div className="flex items-center gap-1.5">
							<span className="text-[12px] font-extrabold text-white tracking-wide flex items-center gap-1">
								<span>{category === "magic" ? "Magic Video Tracks" : "4-Tracks Composition"}</span>
							</span>
							<span className="text-[9.5px] font-mono text-[#00e5ff] font-bold bg-[#00e5ff]/10 px-1 py-0.2 rounded border border-[#00e5ff]/30">
								{category === "magic" ? "V1, A1, A2, V2" : "V1, A1, A2, B1"}
							</span>
						</div>
					</div>
				</div>

				<div className="flex items-center gap-2 shrink-0">
					{processedVideoUrl ? (
						<span className="text-[9.5px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded font-bold flex items-center gap-1">
							<CheckCircle2 className="w-3 h-3 text-emerald-400" />
							<span>{category === "magic" ? "Magic Ready" : "Video Created"}</span>
						</span>
					) : videoFilename ? (
						<span className="text-[9.5px] bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/35 px-1.5 py-0.5 rounded font-mono font-semibold">
							Ready
						</span>
					) : (
						<span className="text-[9.5px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono">
							Standby
						</span>
					)}

					{/* Prominent Clickable Show/Hide Pill Button */}
					<div
						className={`flex items-center gap-1.5 px-2 py-1 rounded-md border font-mono text-[10.5px] font-bold transition-all shadow-sm ${
							isOpen
								? "bg-[#00e5ff]/20 border-[#00e5ff] text-[#00e5ff]"
								: "bg-[#1e2535] border-[#00e5ff]/40 text-slate-200 group-hover:text-[#00e5ff] group-hover:border-[#00e5ff]"
						}`}
						title={isOpen ? "Click to Collapse (Hide)" : "Click to Expand (Show)"}
					>
						<span>{isOpen ? "Hide" : "Show"}</span>
						<ChevronDown
							className={`w-3.5 h-3.5 stroke-[3] transition-transform duration-200 ${
								isOpen ? "rotate-0 text-[#00e5ff]" : "-rotate-90 text-[#00e5ff]"
							}`}
						/>
					</div>
				</div>
			</button>

			{/* Collapsible Tracks Body */}
			{isOpen && (
				<div className="p-2.5 flex flex-col gap-2 bg-[#0d0e12] animate-in fade-in duration-150">
					{/* Track V1: Main Video */}
					<div className="flex items-center gap-1.5">
						<div className="w-12 shrink-0 flex items-center justify-between px-1.5 py-1 bg-[#14181f] rounded border border-[#202632]">
							<span className="text-[10px] font-mono font-bold text-[#00e5ff]">
								V1
							</span>
							<div className="flex items-center gap-0.5 text-slate-500">
								<Lock className="w-2.5 h-2.5" />
								<Eye className="w-2.5 h-2.5 text-[#00e5ff]/70" />
							</div>
						</div>
						<div className="flex-1 min-w-0 bg-[#0d2730] border border-[#00e5ff]/40 rounded px-2 py-1.5 flex items-center justify-between gap-1 shadow-sm">
							<div className="flex items-center gap-1.5 min-w-0">
								<Film className="w-3.5 h-3.5 text-[#00e5ff] shrink-0" />
								<span
									className="text-[11px] text-cyan-100 font-medium truncate"
									title={videoDisplayName}
								>
									{category === "magic" ? `${videoDisplayName} (Original Quality)` : videoDisplayName}
								</span>
							</div>
							<span className="text-[9px] font-mono text-[#00e5ff] shrink-0 bg-black/40 px-1.5 py-0.5 rounded border border-[#00e5ff]/30">
								00:00 - {formattedDuration}
							</span>
						</div>
					</div>

					{/* Track A1: AI Voiceover or Original Audio */}
					<div className="flex items-center gap-1.5">
						<div className="w-12 shrink-0 flex items-center justify-between px-1.5 py-1 bg-[#141b18] rounded border border-[#1d2b24]">
							<span className="text-[10px] font-mono font-bold text-emerald-400">
								A1
							</span>
							<div className="flex items-center gap-0.5 text-slate-500">
								<Lock className="w-2.5 h-2.5" />
								<Mic className="w-2.5 h-2.5 text-emerald-400/70" />
							</div>
						</div>
						<div className="flex-1 min-w-0 bg-[#0d281e] border border-emerald-500/40 rounded px-2 py-1.5 flex items-center justify-between gap-1 shadow-sm">
							<div className="flex items-center gap-1.5 min-w-0">
								<Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
								<span
									className="text-[11px] text-emerald-100 font-medium truncate"
									title={voiceDisplayName}
								>
									{voiceDisplayName}
								</span>
							</div>
							<span className="text-[9px] font-mono text-emerald-400 shrink-0 bg-black/40 px-1.5 py-0.5 rounded border border-emerald-500/30 font-bold">
								{category === "magic" ? "Original" : "Active"}
							</span>
						</div>
					</div>

					{/* Track A2: Looped BGM Mix */}
					<div className="flex items-center gap-1.5">
						<div className="w-12 shrink-0 flex items-center justify-between px-1.5 py-1 bg-[#1a1728] rounded border border-[#2b2444]">
							<span className="text-[10px] font-mono font-bold text-indigo-400">
								A2
							</span>
							<div className="flex items-center gap-0.5 text-slate-500">
								<Lock className="w-2.5 h-2.5" />
								<Music className="w-2.5 h-2.5 text-indigo-400/70" />
							</div>
						</div>
						<div className="flex-1 min-w-0 bg-[#1c1936] border border-indigo-500/40 rounded px-2 py-1.5 flex items-center justify-between gap-1 shadow-sm">
							<div className="flex items-center gap-1.5 min-w-0">
								<Music className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
								<span
									className="text-[11px] text-indigo-100 font-medium truncate"
									title={`Looped BGM Mix: ${bgmTrackName || (category === "magic" ? "bg2.mp4" : "bg3.mp4")}`}
								>
									{category === "magic" ? `Suspense BGM: ${bgmTrackName || "bg2.mp4"}` : `Looped BGM Mix: ${bgmTrackName || "bg3.mp4"}`}
								</span>
							</div>
							<span className="text-[9px] font-mono text-indigo-300 shrink-0 bg-black/40 px-1.5 py-0.5 rounded border border-indigo-500/30">
								{bgmEnabled ? "Looped" : "Muted"}
							</span>
						</div>
					</div>

					{/* Track V2 (Magic Outro Clip) or Track B1 (Solid Black Canvas) */}
					{category === "magic" ? (
						<div className="flex items-center gap-1.5">
							<div className="w-12 shrink-0 flex items-center justify-between px-1.5 py-1 bg-[#1d1424] rounded border border-[#3b244d]">
								<span className="text-[10px] font-mono font-bold text-fuchsia-400">
									V2
								</span>
								<div className="flex items-center gap-0.5 text-slate-500">
									<Lock className="w-2.5 h-2.5" />
									<Sparkles className="w-2.5 h-2.5 text-fuchsia-400/70" />
								</div>
							</div>
							<div className="flex-1 min-w-0 bg-[#251433] border border-fuchsia-500/40 rounded px-2 py-1.5 flex items-center justify-between gap-1 shadow-sm">
								<div className="flex items-center gap-1.5 min-w-0">
									<Sparkles className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
									<span className="text-[11px] text-fuchsia-200 font-medium truncate">
										Magic Outro (Cosmic Fluid Burst)
									</span>
								</div>
								<span className="text-[8.5px] font-mono text-fuchsia-300 shrink-0 bg-black/50 px-1.5 py-0.5 rounded border border-fuchsia-700/40 font-bold">
									+4.1s END
								</span>
							</div>
						</div>
					) : (
						<div className="flex items-center gap-1.5">
							<div className="w-12 shrink-0 flex items-center justify-between px-1.5 py-1 bg-[#12141a] rounded border border-[#1e222c]">
								<span className="text-[10px] font-mono font-bold text-cyan-300">
									B1
								</span>
								<div className="flex items-center gap-0.5 text-slate-500">
									<Lock className="w-2.5 h-2.5" />
									<Square className="w-2.5 h-2.5 text-cyan-400/70" />
								</div>
							</div>
							<div className="flex-1 min-w-0 bg-[#0e141a] border border-cyan-800/50 rounded px-2 py-1.5 flex items-center justify-between gap-1 shadow-sm">
								<div className="flex items-center gap-1.5 min-w-0">
									<Square className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
									<span className="text-[11px] text-slate-200 font-mono font-medium truncate">
										black.jpg Base Canvas Layer
									</span>
								</div>
								<span className="text-[8.5px] font-mono text-cyan-300 shrink-0 bg-black/50 px-1.5 py-0.5 rounded border border-cyan-700/40 font-bold">
									✓ ACTIVE FRAMING
								</span>
							</div>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
