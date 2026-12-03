"use client";

import React, { useState } from "react";
import CapCutTopNav from "@/components/CapCutTopNav";
import {
	Trophy,
	Upload,
	Play,
	Pause,
	Sliders,
	Zap,
	Timer,
	Volume2,
	VolumeX,
	Mic,
	MessageSquare,
	Sparkles,
	Tv,
	Film,
	Layers,
} from "lucide-react";

const SPORT_CATEGORIES = [
	{ id: "football", label: "Football", icon: "⚽" },
	{ id: "cricket", label: "Cricket", icon: "🏏" },
	{ id: "basketball", label: "Basketball", icon: "🏀" },
	{ id: "combat", label: "UFC / Boxing", icon: "🥊" },
	{ id: "esports", label: "Esports", icon: "🎮" },
];

const HIGHLIGHT_PRESETS = [
	{ id: "goal_moments", title: "Goal / Wicket Moments", desc: "গুরুত্বপূর্ণ স্কোর ও টার্নিং পয়েন্ট স্লাইস" },
	{ id: "slow_mo_replay", title: "Instant Slow-Mo Replay", desc: "অ্যাকশন রিপ্লে ও জুম-ইন ফোকাস" },
	{ id: "viral_shorts", title: "9:16 Viral Sports Reel", desc: "প্লেয়ার ট্র্যাকিং ভার্টিক্যাল ক্রপ" },
	{ id: "full_match_recap", title: "Full Match Recap (16:9)", desc: "ক্লিপ জোড়া ও ম্যাচ সারাংশ" },
];

export default function SportsPage() {
	const [selectedSport, setSelectedSport] = useState("football");
	const [aspectRatio, setAspectRatio] = useState("16:9");
	const [activePreset, setActivePreset] = useState("goal_moments");
	const [isPlaying, setIsPlaying] = useState(false);

	// Scoreboard / Match HUD design preview state
	const [showScoreboard, setShowScoreboard] = useState(true);
	const [teamA, setTeamA] = useState("HOME");
	const [teamB, setTeamB] = useState("AWAY");
	const [scoreA, setScoreA] = useState(2);
	const [scoreB, setScoreB] = useState(1);
	const [matchClock, setMatchClock] = useState("88:42");

	// Visual UI toggles (default OFF cleanly matching main studio)
	const [originalSound, setOriginalSound] = useState(false);
	const [commentaryVoice, setCommentaryVoice] = useState(false);
	const [autoCaption, setAutoCaption] = useState(false);
	const [speed, setSpeed] = useState("1.06x");
	const [resolution, setResolution] = useState("1080p");
	const [fps, setFps] = useState(30);
	const [statusNote, setStatusNote] = useState("");

	const handleOpenFolder = async () => {
		try {
			await fetch("/api/open-folder", { method: "POST" });
		} catch {}
	};

	const aspectStyle =
		aspectRatio === "9:16"
			? { aspectRatio: "9 / 16", maxWidth: "220px", maxHeight: "390px" }
			: aspectRatio === "1:1"
			? { aspectRatio: "1 / 1", maxWidth: "380px", maxHeight: "380px" }
			: { aspectRatio: "16 / 9", maxWidth: "660px", maxHeight: "380px" };

	return (
		<div className="h-screen w-screen flex flex-col bg-[#0e0f12] text-slate-200 overflow-hidden select-none">
			<CapCutTopNav
				projectTitle="Sports Studio"
				hasVideo={false}
				aspectRatio={aspectRatio}
				setAspectRatio={setAspectRatio}
				onOpenFolder={handleOpenFolder}
			/>

			<div className="flex-1 flex min-h-0 overflow-hidden">
				{/* Left Column: Sports Assets, Categories & Presets */}
				<aside className="w-[310px] h-full bg-[#141518] border-r border-[#212328] flex flex-col shrink-0 overflow-y-auto">
					<div className="p-3 border-b border-[#212328] flex items-center justify-between">
						<div className="flex items-center gap-2">
							<Trophy className="w-4 h-4 text-[#00e5ff]" />
							<span className="text-xs font-bold text-white tracking-wide">Sports Media & Presets</span>
						</div>
						<span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/35">
							DESIGN
						</span>
					</div>

					<div className="p-3 flex flex-col gap-3.5">
						{/* Match Import Box */}
						<div className="border-2 border-dashed border-[#2b2e3a] hover:border-[#00e5ff]/60 rounded-xl p-4 bg-[#171920] flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer">
							<div className="w-10 h-10 rounded-full bg-[#00e5ff]/15 border border-[#00e5ff]/30 flex items-center justify-center">
								<Upload className="w-4 h-4 text-[#00e5ff]" />
							</div>
							<p className="text-[11.5px] font-bold text-slate-200">ম্যাচ বা স্পোর্টস ক্লিপ আপলোড করুন</p>
							<p className="text-[10px] text-slate-400">MP4, MOV, WebM • হাইলাইট বা শর্টস বানাতে সিলেক্ট করুন</p>
						</div>

						{/* Sport Category Pills */}
						<div className="flex flex-col gap-1.5">
							<span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
								খেলা নির্বাচন করুন (Sport Type)
							</span>
							<div className="grid grid-cols-2 gap-1.5">
								{SPORT_CATEGORIES.map((sport) => {
									const active = selectedSport === sport.id;
									return (
										<button
											key={sport.id}
											type="button"
											onClick={() => setSelectedSport(sport.id)}
											className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer ${
												active
													? "bg-[#00e5ff]/15 text-[#00e5ff] border-[#00e5ff]/55 shadow-sm"
													: "bg-[#191b22] text-slate-300 border-[#262934] hover:border-slate-500"
											}`}
										>
											<span>{sport.icon}</span>
											<span className="truncate">{sport.label}</span>
										</button>
									);
								})}
							</div>
						</div>

						{/* Highlight Modes */}
						<div className="flex flex-col gap-1.5">
							<span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
								স্পোর্টস এডিট টেমপ্লেট
							</span>
							<div className="flex flex-col gap-1.5">
								{HIGHLIGHT_PRESETS.map((preset) => {
									const active = activePreset === preset.id;
									return (
										<button
											key={preset.id}
											type="button"
											onClick={() => setActivePreset(preset.id)}
											className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
												active
													? "bg-emerald-500/12 border-emerald-500/50 text-white"
													: "bg-[#181a21] border-[#252834] text-slate-300 hover:border-[#363b4d]"
											}`}
										>
											<div className="flex items-center justify-between">
												<span className="text-[11px] font-bold">{preset.title}</span>
												{active && (
													<span className="text-[9px] font-mono text-emerald-300 bg-emerald-500/20 px-1.5 py-0.5 rounded">
														Selected
													</span>
												)}
											</div>
											<p className="text-[9.5px] text-slate-400 mt-0.5">{preset.desc}</p>
										</button>
									);
								})}
							</div>
						</div>
					</div>
				</aside>

				{/* Center Column: Player Canvas & Scoreboard Stage */}
				<main className="flex-1 h-full min-w-0 flex flex-col bg-[#111215]">
					{/* Canvas Top Bar */}
					<div className="h-10 bg-[#141518] border-b border-[#212328] px-3 flex items-center justify-between gap-2 shrink-0">
						<div className="flex items-center gap-2">
							<Film className="w-3.5 h-3.5 text-[#00e5ff]" />
							<span className="text-[11px] font-semibold text-slate-200">Sports Player Canvas</span>
							<div className="flex items-center bg-[#1c1d22] p-0.5 rounded border border-[#2b2d35] ml-2">
								{["16:9", "9:16", "1:1"].map((ratio) => (
									<button
										key={ratio}
										type="button"
										onClick={() => setAspectRatio(ratio)}
										className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all cursor-pointer ${
											aspectRatio === ratio
												? "bg-[#00e5ff]/20 text-[#00e5ff] border border-[#00e5ff]/40"
												: "text-slate-400 hover:text-white"
										}`}
									>
										{ratio}
									</button>
								))}
							</div>
						</div>

						<button
							type="button"
							onClick={() =>
								setStatusNote("ডিজাইন রেডি — পরবর্তী ধাপে এখানে স্পোর্টস অটো-এডিটিং যুক্ত হবে।")
							}
							className="px-3.5 py-1.5 rounded-md text-[11px] font-extrabold flex items-center gap-1.5 bg-gradient-to-r from-[#00e5ff] to-[#00b4d8] text-black hover:brightness-110 shadow cursor-pointer"
						>
							<Zap className="w-3.5 h-3.5 fill-current" />
							<span>⚡ Create Sports Video</span>
						</button>
					</div>

					{/* Center Stage */}
					<div className="flex-1 relative flex flex-col items-center justify-center p-4 bg-[#0c0d10] overflow-hidden gap-2">
						<div
							style={aspectStyle}
							className="w-full h-full relative bg-gradient-to-br from-[#101622] via-[#0b0e15] to-[#0a1314] border border-[#282c38] rounded-md shadow-2xl flex items-center justify-center overflow-hidden"
						>
							{/* Preview Broadcast Scoreboard Overlay */}
							{showScoreboard && (
								<div className="absolute top-3 left-3 z-20 flex items-center bg-black/85 border border-white/15 rounded-md overflow-hidden shadow-lg text-[10px] font-mono">
									<span className="px-2 py-1 bg-[#00e5ff] text-black font-black">{teamA || "HOME"}</span>
									<span className="px-2 py-1 text-white font-extrabold">
										{scoreA} - {scoreB}
									</span>
									<span className="px-2 py-1 bg-rose-600 text-white font-black">{teamB || "AWAY"}</span>
									<span className="px-2 py-1 text-emerald-300 border-l border-white/15 font-bold">
										{matchClock}
									</span>
								</div>
							)}

							{/* Empty Sports Preview Placeholder */}
							<div className="flex flex-col items-center justify-center text-center p-6 gap-2.5">
								<div className="w-12 h-12 rounded-2xl bg-[#181c26] border border-[#2c3244] flex items-center justify-center text-2xl shadow-inner">
									{SPORT_CATEGORIES.find((s) => s.id === selectedSport)?.icon || "⚽"}
								</div>
								<p className="text-xs font-bold text-slate-200">Sports Video Preview Canvas ({aspectRatio})</p>
								<p className="text-[10px] text-slate-400 max-w-[240px]">
									বাম দিক থেকে ম্যাচ ক্লিপ আপলোড করুন এবং ডান দিক থেকে স্কোরবোর্ড ও হাইলাইট স্টাইল সেট করুন
								</p>
							</div>
						</div>

						{statusNote && (
							<div className="px-3 py-1 rounded-full bg-[#151923] border border-[#00e5ff]/40 text-[#00e5ff] text-[10.5px] font-medium">
								{statusNote}
							</div>
						)}
					</div>

					{/* Bottom Timeline / Controls */}
					<div className="h-2 bg-[#202228]">
						<div className="h-full w-0 bg-gradient-to-r from-[#00b4d8] to-[#00e5ff]" />
					</div>
					<div className="h-9 bg-[#18191c] border-t border-[#212328] px-3 flex items-center justify-between text-slate-400 shrink-0">
						<div className="flex items-center gap-2 font-mono text-[11px]">
							<span className="text-[#00e5ff] font-semibold">00:00:00:00</span>
							<span>00:00:00:00</span>
						</div>
						<button
							type="button"
							onClick={() => setIsPlaying((p) => !p)}
							className="px-3.5 py-1 rounded-full bg-[#00e5ff] hover:bg-[#33ebff] text-black font-extrabold text-[11px] flex items-center gap-1.5 cursor-pointer"
						>
							{isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
							<span>{isPlaying ? "Pause" : "Play"}</span>
						</button>
						<div className="flex items-center gap-1.5 text-[10.5px] font-mono text-slate-300">
							<Tv className="w-3.5 h-3.5 text-[#00e5ff]" />
							<span>{aspectRatio} • {fps} FPS</span>
						</div>
					</div>
				</main>

				{/* Right Column: Sports Inspector Controls */}
				<aside className="w-[350px] h-full bg-[#141518] border-l border-[#212328] flex flex-col shrink-0 overflow-y-auto">
					<div className="h-10 bg-[#16171b] border-b border-[#212328] px-3 flex items-center justify-between shrink-0">
						<div className="flex items-center gap-1.5">
							<Sliders className="w-3.5 h-3.5 text-[#00e5ff]" />
							<span className="text-[11px] font-bold text-white">Sports Studio Inspector</span>
						</div>
						<span className="text-[9.5px] font-mono text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-500/35">
							UI Ready
						</span>
					</div>

					<div className="p-3 flex flex-col gap-3 text-xs">
						{/* Audio & Caption Controls */}
						<div className="bg-[#181a22] border border-[#282c38] rounded-xl p-2.5 flex flex-col gap-2">
							<div className="flex items-center justify-between">
								<span className="text-[10.5px] font-bold text-white flex items-center gap-1.5">
									<Sparkles className="w-3.5 h-3.5 text-[#00e5ff]" />
									<span>Audio, Commentary & Caption</span>
								</span>
								<span className="text-[9px] font-mono text-[#00e5ff]">{speed}</span>
							</div>

							<div className="grid grid-cols-3 gap-1.5">
								<button
									type="button"
									onClick={() => setOriginalSound((v) => !v)}
									className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border flex flex-col items-center gap-0.5 cursor-pointer transition-all ${
										originalSound
											? "bg-emerald-500/20 text-emerald-300 border-emerald-500/60"
											: "bg-[#1a1d26] text-slate-400 border-[#2b2f3d] hover:text-white"
									}`}
								>
									<span className="flex items-center gap-1">
										{originalSound ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
										{originalSound ? "Match ON" : "Match OFF"}
									</span>
									<span className="text-[8.5px] font-normal opacity-80">মাঠের সাউন্ড</span>
								</button>

								<button
									type="button"
									onClick={() => setCommentaryVoice((v) => !v)}
									className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border flex flex-col items-center gap-0.5 cursor-pointer transition-all ${
										commentaryVoice
											? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60"
											: "bg-[#1a1d26] text-slate-400 border-[#2b2f3d] hover:text-white"
									}`}
								>
									<span className="flex items-center gap-1">
										<Mic className="w-3 h-3" />
										{commentaryVoice ? "AI ON" : "AI OFF"}
									</span>
									<span className="text-[8.5px] font-normal opacity-80">কমেন্টারি</span>
								</button>

								<button
									type="button"
									onClick={() => setAutoCaption((v) => !v)}
									className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border flex flex-col items-center gap-0.5 cursor-pointer transition-all ${
										autoCaption
											? "bg-amber-500/20 text-amber-300 border-amber-500/60"
											: "bg-[#1a1d26] text-slate-400 border-[#2b2f3d] hover:text-white"
									}`}
								>
									<span className="flex items-center gap-1">
										<MessageSquare className="w-3 h-3" />
										{autoCaption ? "Cap ON" : "Cap OFF"}
									</span>
									<span className="text-[8.5px] font-normal opacity-80">ক্যাপশন</span>
								</button>
							</div>

							{/* Speed Selector */}
							<div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#252834]">
								<span className="text-[10px] text-slate-400 font-semibold">Playback Speed:</span>
								<div className="grid grid-cols-4 gap-1 flex-1">
									{["1.00x", "1.06x", "1.10x", "1.15x"].map((sp) => (
										<button
											key={sp}
											type="button"
											onClick={() => setSpeed(sp)}
											className={`py-1 rounded text-[9.5px] font-mono font-bold border cursor-pointer ${
												speed === sp
													? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/50"
													: "bg-[#15171e] text-slate-400 border-[#272b36] hover:text-white"
											}`}
										>
											{sp}
										</button>
									))}
								</div>
							</div>
						</div>

						{/* Live Scoreboard HUD Customization */}
						<div className="bg-[#181a22] border border-[#282c38] rounded-xl p-2.5 flex flex-col gap-2.5">
							<label className="flex items-center justify-between cursor-pointer">
								<span className="text-[11px] font-bold text-white flex items-center gap-1.5">
									<Timer className="w-3.5 h-3.5 text-emerald-400" />
									<span>Live Scoreboard Bar</span>
								</span>
								<input
									type="checkbox"
									checked={showScoreboard}
									onChange={(e) => setShowScoreboard(e.target.checked)}
									className="w-4 h-4 accent-[#00e5ff] cursor-pointer"
								/>
							</label>

							<div className="grid grid-cols-2 gap-2">
								<div className="flex flex-col gap-1">
									<span className="text-[9.5px] text-slate-400">Team 1 Name</span>
									<input
										type="text"
										value={teamA}
										onChange={(e) => setTeamA(e.target.value)}
										className="bg-[#111319] border border-[#2a2e3b] rounded px-2 py-1 text-[11px] text-white font-mono outline-none focus:border-[#00e5ff]"
									/>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[9.5px] text-slate-400">Team 2 Name</span>
									<input
										type="text"
										value={teamB}
										onChange={(e) => setTeamB(e.target.value)}
										className="bg-[#111319] border border-[#2a2e3b] rounded px-2 py-1 text-[11px] text-white font-mono outline-none focus:border-[#00e5ff]"
									/>
								</div>
							</div>

							<div className="grid grid-cols-3 gap-2">
								<div className="flex flex-col gap-1">
									<span className="text-[9.5px] text-slate-400">Score 1</span>
									<input
										type="number"
										min={0}
										value={scoreA}
										onChange={(e) => setScoreA(Number(e.target.value) || 0)}
										className="bg-[#111319] border border-[#2a2e3b] rounded px-2 py-1 text-[11px] text-white font-mono outline-none focus:border-[#00e5ff]"
									/>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[9.5px] text-slate-400">Score 2</span>
									<input
										type="number"
										min={0}
										value={scoreB}
										onChange={(e) => setScoreB(Number(e.target.value) || 0)}
										className="bg-[#111319] border border-[#2a2e3b] rounded px-2 py-1 text-[11px] text-white font-mono outline-none focus:border-[#00e5ff]"
									/>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[9.5px] text-slate-400">Match Time</span>
									<input
										type="text"
										value={matchClock}
										onChange={(e) => setMatchClock(e.target.value)}
										className="bg-[#111319] border border-[#2a2e3b] rounded px-2 py-1 text-[11px] text-emerald-300 font-mono outline-none focus:border-[#00e5ff]"
									/>
								</div>
							</div>
						</div>

						{/* Export Output Profile Card */}
						<div className="bg-[#181a22] border border-[#282c38] rounded-xl p-2.5 flex flex-col gap-2">
							<div className="flex items-center gap-1.5 text-[11px] font-bold text-white">
								<Layers className="w-3.5 h-3.5 text-amber-400" />
								<span>Export Settings</span>
							</div>
							<div className="flex items-center justify-between gap-2">
								<span className="text-[10px] text-slate-400">Resolution</span>
								<div className="flex gap-1">
									{["720p", "1080p", "4K"].map((res) => (
										<button
											key={res}
											type="button"
											onClick={() => setResolution(res)}
											className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
												resolution === res
													? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/50 font-bold"
													: "bg-[#13151b] text-slate-400 border-[#282c38]"
											}`}
										>
											{res}
										</button>
									))}
								</div>
							</div>
							<div className="flex items-center justify-between gap-2">
								<span className="text-[10px] text-slate-400">Frame Rate</span>
								<div className="flex gap-1">
									{[30, 60].map((val) => (
										<button
											key={val}
											type="button"
											onClick={() => setFps(val)}
											className={`px-2.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
												fps === val
													? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/50 font-bold"
													: "bg-[#13151b] text-slate-400 border-[#282c38]"
											}`}
										>
											{val} FPS
										</button>
									))}
								</div>
							</div>
						</div>
					</div>
				</aside>
			</div>
		</div>
	);
}
