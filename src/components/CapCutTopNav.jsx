"use client";

import React from "react";
import {
	ChevronDown,
	Download,
	Minus,
	Square,
	X,
	Upload,
	Command,
	LayoutGrid,
	FolderOpen,
} from "lucide-react";

export default function CapCutTopNav({
	projectTitle = "1124 (2)",
	onExport,
	isExporting = false,
	hasVideo = false,
	editMode = "auto",
	setEditMode,
	aspectRatio = "9:16",
	setAspectRatio,
	videoType = "shorts",
	setVideoType,
	onOpenFolder,
}) {
	return (
		<div className="h-10 bg-[#121316] border-b border-[#212328] px-3 flex items-center justify-between text-xs text-slate-300 select-none">
			{/* Left: CapCut Geometric Logo, Menu & Auto Saved Indicator */}
			<div className="flex items-center gap-2.5">
				{/* CapCut Logo Icon */}
				<div className="flex items-center gap-1.5 cursor-pointer">
					<svg
						className="w-5 h-5 text-white"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2.5"
						strokeLinecap="round"
						strokeLinejoin="round"
					>
						<polygon points="5 3 19 12 5 21 5 3" fill="white" />
						<polygon points="19 3 5 12 19 21 19 3" fill="white" opacity="0.4" />
					</svg>
					<span className="font-extrabold text-[13px] tracking-tight text-white">
						CapCut
					</span>
				</div>

				{/* Menu Pill Dropdown */}
				<button
					type="button"
					className="flex items-center gap-1 bg-[#1f2025] hover:bg-[#282a31] text-slate-200 px-2.5 py-1 rounded-md text-[11px] font-medium border border-[#2b2d35] transition-colors"
				>
					<span>Menu</span>
					<ChevronDown className="w-3 h-3 text-slate-400" />
				</button>

				{/* Auto Saved Status */}
				<div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono ml-1">
					<span className="w-2 h-2 rounded-full bg-[#00e5ff] shadow-sm shadow-cyan-400" />
					<span>Auto saved: 23:02:24</span>
				</div>
			</div>

			{/* Center: Project Title (Clean Authentic CapCut TopNav) */}
			<div className="flex items-center gap-2.5">
				<span className="text-[12px] font-semibold text-slate-200 hidden md:inline font-mono px-3 py-0.5 rounded bg-[#1a1b20] border border-[#2d2f37]">
					{projectTitle}
				</span>
			</div>

			{/* Right: Layout, Shortcut, Cyan Export Button & Window Controls */}
			<div className="flex items-center gap-2">
				{/* Two-Pane Layout Icon */}
				<button
					type="button"
					className="p-1.5 rounded hover:bg-[#1f2025] text-slate-400 hover:text-white transition-colors"
					title="Layout options"
				>
					<LayoutGrid className="w-3.5 h-3.5" />
				</button>

				{/* Output Folder Button */}
				<button
					type="button"
					onClick={onOpenFolder}
					title="Open Output Folder (Documents/Studio)"
					className="flex items-center gap-1.5 bg-[#1a1c22] hover:bg-[#252832] text-slate-300 hover:text-[#00e5ff] px-2.5 py-1 rounded text-[11px] font-medium border border-[#2b2d35] transition-all cursor-pointer shadow-sm"
				>
					<FolderOpen className="w-3.5 h-3.5 text-[#00e5ff]" />
					<span>Folder</span>
				</button>

				{/* The Real CapCut Cyan Export Button with Upload Tray Arrow */}
				<button
					type="button"
					onClick={onExport}
					disabled={isExporting || !hasVideo}
					className="px-3.5 py-1 bg-[#00e5ff] hover:bg-[#00cce3] text-[#0c0d10] font-black text-[12px] rounded-md shadow flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
				>
					<Upload className="w-3.5 h-3.5 stroke-[2.8]" />
					<span>{isExporting ? "Exporting..." : "Export"}</span>
				</button>

				{/* Standard Desktop Window Controls */}
				<div className="flex items-center text-slate-400 ml-1">
					<button
						type="button"
						className="p-1 hover:text-white hover:bg-[#1f2025] rounded"
					>
						<Minus className="w-3.5 h-3.5" />
					</button>
					<button
						type="button"
						className="p-1 hover:text-white hover:bg-[#1f2025] rounded"
					>
						<Square className="w-3 h-3" />
					</button>
					<button
						type="button"
						className="p-1 hover:text-white hover:bg-rose-600 rounded"
					>
						<X className="w-3.5 h-3.5" />
					</button>
				</div>
			</div>
		</div>
	);
}
