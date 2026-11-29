"use client";

import React from "react";
import { Upload, ShieldCheck } from "lucide-react";

export default function CapCutTopNav({
	onExport,
	isExporting = false,
	hasVideo = false,
}) {
	return (
		<div className="h-10 bg-[#121316] border-b border-[#212328] px-4 flex items-center justify-between text-xs text-slate-300 select-none">
			{/* Left: CapCut Geometric Logo & Title */}
			<div className="flex items-center gap-3">
				<div className="flex items-center gap-2 cursor-pointer">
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
						CapCut Video Studio
					</span>
				</div>

				<div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
					<ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
					<span>Auto Anti-Copyright Active</span>
				</div>
			</div>

			{/* Right: Clean Cyan Export Button */}
			<div className="flex items-center gap-2">
				<button
					type="button"
					onClick={onExport}
					disabled={isExporting || !hasVideo}
					className="px-4 py-1.5 bg-[#00e5ff] hover:bg-[#00cce3] text-[#0c0d10] font-black text-[12px] rounded-md shadow flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
				>
					<Upload className="w-3.5 h-3.5 stroke-[2.8]" />
					<span>{isExporting ? "Exporting..." : "Export Video"}</span>
				</button>
			</div>
		</div>
	);
}
