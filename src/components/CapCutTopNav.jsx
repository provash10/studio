"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
	Info,
} from "lucide-react";

export default function CapCutTopNav({
	projectTitle = "1124 (2)",
	onExport = () => {},
	isExporting = false,
	hasVideo = false,
	editMode = "auto",
	setEditMode = () => {},
	aspectRatio = "9:16",
	setAspectRatio = () => {},
	videoType = "shorts",
	setVideoType = () => {},
	onOpenFolder = () => {},
}) {
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const [isInfoOpen, setIsInfoOpen] = useState(false);
	const menuRef = useRef(null);
	const infoRef = useRef(null);
	const pathname = usePathname();

	useEffect(() => {
		const handleClickOutside = (e) => {
			if (menuRef.current && !menuRef.current.contains(e.target)) {
				setIsMenuOpen(false);
			}
			if (infoRef.current && !infoRef.current.contains(e.target)) {
				setIsInfoOpen(false);
			}
		};
		document.addEventListener("mousedown", handleClickOutside);
		return () => document.removeEventListener("mousedown", handleClickOutside);
	}, []);

	const PAGE_GUIDES = {
		autoClipper: {
			title: "✂️ Auto Clipper — এই পেজে কী কী কাজ হয়",
			bullets: [
				"লং ভিডিও থেকে AI দিয়ে গুরুত্বপূর্ণ অংশ খুঁজে 1 Long (16:9) অথবা 3-5 Shorts (9:16) বানায়।",
				"কালার গ্রেডিং, মিরর, ২.৫০s ইনভিজিবল কাট, ১.০৬x+ স্পিড ও মেটাডেটা ক্লিন দিয়ে ভিডিও কপিরাইট-ফ্রি করে।",
				"চরিত্রের সংলাপ (প্রতি চরিত্রের আলাদা কণ্ঠ) বা একক ন্যারেটর দিয়ে সিন-বাই-সিন ভয়েস দেয় (নীরব সিনে ভয়েস দেয় না)।",
				"Original Voice, AI Voice ও Caption ডিফল্ট OFF থাকে—প্রয়োজনমতো অন করে রেন্ডার করা যায়।",
				"বামের Import থেকে ক্লিকে পর্দায় যাবে: ১টি ভিডিও ১০০% নেবে, একাধিক ছবি/ভিডিও নিলে ফ্রি বড়-ছোট ও ওপরে-নিচে সাজানো যাবে।",
				"সব ফাইনাল ভিডিও Documents\\Studio ফোল্ডারে সেভ হয়।",
			],
		},
		sports: {
			title: "⚽ Sports — এই পেজে কী কী কাজ হয়",
			bullets: [
				"লং ম্যাচ থেকে দর্শক/অ্যাকশন স্পাইক দেখে ৩০–৩৫s হাইলাইট ক্লিপ (9:16 বা 16:9) ও গোল মুহূর্ত খুঁজে বের করে।",
				"OpenCV + YOLOv8 দিয়ে প্রতি সেকেন্ডে ফুটবলের ওপর সার্কেল, গতিপথের অ্যারো ও খেলোয়াড়ের নিচে/উপরে আইকন আঁকে।",
				"গোল হলে আনন্দ-উদযাপনের ট্রফি, বল, স্টার ও কনফেটি আইকন দেখায় এবং 0.50x স্লো-মোশন রিপ্লে জুড়ে ভিডিও ~৪০s করে।",
				"মূল অডিও মিউট, কালার গ্রেডিং, ২.৫০s ইনভিজিবল কাট, ১.০৬x+ স্পিড, BGM ও মেটাডেটা ক্লিন করে ভিডিও কপিরাইট-ফ্রি করে (লেখা সোজা রাখতে মিরর বন্ধ থাকে)।",
				"বামের Import থেকে ক্লিকে পর্দায় যাবে: ১টি ভিডিও ১০০% নেবে, একাধিক ছবি/ভিডিও নিলে ফ্রি বড়-ছোট ও ওপরে-নিচে সাজানো যাবে (চাইলে 80%/20% প্রিসেটসহ)।",
				"সব Sports ভিডিও আলাদাভাবে Documents\\Studio\\Sports ফোল্ডারে সেভ হয়।",
			],
		},
		asmr: {
			title: "🎧 ASMR — এই পেজে কী কী কাজ হয়",
			bullets: [
				"ASMR ও রিল্যাক্সিং ক্লিপে মিরর, কালার গ্রেডিং, ২.৫০s ইনভিজিবল কাট, স্পিড ও মেটাডেটা ক্লিন করে ভিডিও কপিরাইট-ফ্রি করে।",
				"অরিজিনাল সাউন্ড, AI ভয়েস ও ক্যাপশন ডিফল্ট OFF থাকে—আপনার ইচ্ছামতো অন/অফ করে মিক্স করা যায়।",
				"বামের Import থেকে ক্লিকে পর্দায় যাবে: ১টি ভিডিও ১০০% নেবে, একাধিক ছবি/ভিডিও নিলে পর্দায় ফ্রি বড়-ছোট ও ওপরে-নিচে সাজানো যায়।",
				"ফাইনাল ভিডিও Documents\\Studio ফোল্ডারে সেভ হয়।",
			],
		},
		magic: {
			title: "🪄 Magic — এই পেজে কী কী কাজ হয়",
			bullets: [
				"মূল ভিডিওর অরিজিনাল কোয়ালিটি ও সাউন্ড ধরে রেখে এডিট করে।",
				"ভিডিওর শেষ অংশে Subscribe/Like/Share CTA ও শেষে Magic Outro ক্লিপ যুক্ত করে।",
				"বামের Import থেকে ক্লিকে পর্দায় যাবে: ১টি ভিডিও ১০০% নেবে, একাধিক ছবি/ভিডিও নিলে পর্দায় ফ্রি বড়-ছোট ও ওপরে-নিচে সাজানো যায়।",
				"ফাইনাল ভিডিও Documents\\Studio ফোল্ডারে সেভ হয়।",
			],
		},
		gifStudio: {
			title: "✨ GIF Studio — এই পেজে কী কী কাজ হয়",
			bullets: [
				"ছবি আপলোড করে Canvas 2D ইফেক্ট, আলোর রশ্মি ও টেক্সট ওভারলে দেওয়া যায়।",
				"কমেন্ট ও সোশ্যাল পোস্টের জন্য অ্যানিমেটেড GIF ও ছোট লুপ তৈরি করে।",
			],
		},
		community: {
			title: "🖼️ Community GIF — এই পেজে কী কী কাজ হয়",
			bullets: [
				"প্রিসেট বা নিজের ছবি/ভিডিওতে ব্যানার, ব্লিঙ্ক ইফেক্ট ও অরা ওভারলে বসানো যায়।",
				"দ্রুত রিয়েকশন GIF তৈরি করে ডাউনলোড বা ব্যবহার করা যায়।",
			],
		},
		main: {
			title: "🎬 Main Menu — এই পেজে কী কী কাজ হয়",
			bullets: [
				"সিঙ্গেল বা Batch ভিডিওতে মিরর, কালার গ্রেডিং, ২.৫০s ইনভিজিবল কাট, ১.০৬x+ স্পিড ও মেটাডেটা ক্লিন দিয়ে কপিরাইট-ফ্রি করে।",
				"Original Voice, AI Voice (সিন-বাই-সিন সংলাপ/ন্যারেটর) ও Caption (Auto/Manual) ডিফল্ট OFF থাকে—ইচ্ছামতো অন করা যায়।",
				"বামের Import থেকে ক্লিকে পর্দায় যাবে: ১টি ভিডিও ১০০% নেবে, একাধিক ছবি/ভিডিও নিলে পর্দায় ফ্রি বড়-ছোট, ওপরে-নিচে (▲/▼) বা 100%/80%/20% করা যায়।",
				"সব ফাইনাল ভিডিও Documents\\Studio ফোল্ডারে সেভ হয়।",
			],
		},
	};

	const activeGuide = pathname?.includes("/auto-clipper") || pathname?.includes("/long")
		? PAGE_GUIDES.autoClipper
		: pathname?.includes("/sports")
		? PAGE_GUIDES.sports
		: pathname?.includes("/asmr")
		? PAGE_GUIDES.asmr
		: pathname?.includes("/magic")
		? PAGE_GUIDES.magic
		: pathname?.includes("/gif-studio")
		? PAGE_GUIDES.gifStudio
		: pathname?.includes("/community")
		? PAGE_GUIDES.community
		: PAGE_GUIDES.main;

	const menuItems = [
		{ name: "Main Menu", path: "/category/main", icon: "🎬" },
		{ name: "Auto Clipper", path: "/category/auto-clipper", icon: "✂️" },
		{ name: "Sports", path: "/category/sports", icon: "⚽" },
		{ name: "ASMR", path: "/category/asmr", icon: "🎧" },
		{ name: "Magic", path: "/category/magic", icon: "🪄" },
		{ name: "GIF Studio (Canvas 2D)", path: "/category/gif-studio", icon: "✨" },
		{ name: "Community GIF", path: "/category/community", icon: "🖼️" },
	];

	return (
		<div className="h-10 bg-[#121316] border-b border-[#212328] px-3 flex items-center justify-between text-xs text-slate-300 select-none">
			{/* Left: Menu Dropdown & Auto Saved Indicator */}
			<div className="flex items-center gap-2.5">
				{/* Menu Dropdown Button (Replaces CapCut Word) */}
				<div className="relative" ref={menuRef}>
					<button
						type="button"
						onClick={() => setIsMenuOpen((prev) => !prev)}
						className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[11.5px] font-bold border transition-all cursor-pointer ${
							isMenuOpen
								? "bg-[#282a31] text-[#00e5ff] border-[#00e5ff]/60 shadow-md shadow-cyan-500/20"
								: "bg-[#1c1e24] hover:bg-[#252831] text-white border-[#2e313d]"
						}`}
					>
						<LayoutGrid className="w-3.5 h-3.5 text-[#00e5ff]" />
						<span>Menu</span>
						<ChevronDown
							className={`w-3 h-3 transition-transform duration-200 ${
								isMenuOpen ? "rotate-180 text-[#00e5ff]" : "text-slate-400"
							}`}
						/>
					</button>

					{/* Dropdown Menu Container */}
					{isMenuOpen && (
						<div className="absolute left-0 mt-1.5 w-44 bg-[#16181f] border border-[#2b2e3a] rounded-lg shadow-2xl py-1 z-50 backdrop-blur-md">
							<div className="px-3 py-1 border-b border-[#242733] text-[9.5px] uppercase tracking-wider text-slate-400 font-bold font-mono">
								Studio Menu
							</div>

							<div className="flex flex-col p-1 gap-0.5">
								{menuItems.map((item) => {
									const isActive =
										item.path === "/category/main"
											? pathname === "/" || pathname?.startsWith("/category/main")
											: pathname?.startsWith(item.path);

									return (
										<Link
											key={item.path}
											href={item.path}
											onClick={() => setIsMenuOpen(false)}
											className={`flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] transition-all ${
												isActive
													? "bg-[#00e5ff]/15 text-[#00e5ff] font-bold border border-[#00e5ff]/30"
													: "text-slate-300 hover:bg-[#20232d] hover:text-white"
											}`}
										>
											<div className="flex items-center gap-2">
												<span>{item.icon}</span>
												<span>{item.name}</span>
											</div>
											{isActive && (
												<span className="w-1.5 h-1.5 rounded-full bg-[#00e5ff] shadow-sm shadow-cyan-400" />
											)}
										</Link>
									);
								})}
							</div>
						</div>
					)}
				</div>

				{/* Auto Saved Status */}
				<div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono ml-1">
					<span className="w-2 h-2 rounded-full bg-[#00e5ff] shadow-sm shadow-cyan-400" />
					<span>Auto saved: 23:02:24</span>
				</div>

				{/* Page Info Button (Right next to Auto saved, shows bullet-point guide for current page) */}
				<div className="relative" ref={infoRef}>
					<button
						type="button"
						onClick={() => setIsInfoOpen((prev) => !prev)}
						className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold border transition-all cursor-pointer ${
							isInfoOpen
								? "bg-[#00e5ff]/20 text-[#00e5ff] border-[#00e5ff]/60 shadow-sm"
								: "bg-[#1a1c23] hover:bg-[#232630] text-slate-300 hover:text-white border-[#2c303c]"
						}`}
						title="এই পেজে কী কী কাজ হয় তা দেখুন"
					>
						<Info className="w-3 h-3 text-[#00e5ff]" />
						<span>এই পেজের কাজ</span>
					</button>

					{isInfoOpen && (
						<div className="absolute left-0 mt-1.5 w-[350px] bg-[#151821] border border-[#00e5ff]/45 rounded-xl shadow-2xl p-3 z-50 backdrop-blur-md">
							<div className="flex items-center justify-between pb-2 mb-2 border-b border-[#252a38]">
								<span className="text-[11.5px] font-bold text-[#00e5ff]">{activeGuide.title}</span>
								<button
									type="button"
									onClick={() => setIsInfoOpen(false)}
									className="text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
								>
									<X className="w-3.5 h-3.5" />
								</button>
							</div>
							<ul className="flex flex-col gap-1.5 text-[10.5px] text-slate-200 leading-relaxed list-disc pl-4">
								{activeGuide.bullets.map((line, i) => (
									<li key={i}>{line}</li>
								))}
							</ul>
						</div>
					)}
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
