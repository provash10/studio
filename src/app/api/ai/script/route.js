import { NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs";
import { probeVideo } from "@/lib/ffmpeg";
import {
	generateScriptWithVideoVision,
	generateConnectedClipScripts,
	getGeminiApiKey,
} from "@/services/ai/videoVision";

export async function POST(request) {
	try {
		const {
			prompt,
			style = "dramatic",
			language = "en",
			provider = "auto",
			apiKey,
			videoTitle = "",
			videoFilename = "",
			videoType = "shorts",
			duration = 36,
			videoSpeed = 1.0,
			trimStart = 0,
			trimEnd = 0,
			cliffhangerHook = null,
			highlightClips = null,
			perClip = false,
			voiceMode = "narrator",
			narratorVoice = "",
		} = await request.json();

		// Auto-detect Gemini API Key if none was passed
		const effectiveApiKey = apiKey || getGeminiApiKey();

		// 0. Per-clip connected script generation for Auto Clipper (each clip gets its own matched script)
		if (perClip && videoFilename && Array.isArray(highlightClips) && highlightClips.length > 0) {
			const videoPath = path.join(process.cwd(), "public", "uploads", videoFilename);
			if (fs.existsSync(videoPath)) {
				const perClipRes = await generateConnectedClipScripts({
					videoPath,
					clips: highlightClips,
					language,
					apiKey: effectiveApiKey,
					videoTitle,
					videoSpeed: Number(videoSpeed) || 1.0,
					mode: videoType === "shorts" ? "short" : "long",
					voiceMode,
					narratorVoice,
				});
				if (perClipRes.success && Array.isArray(perClipRes.scripts)) {
					const combinedScript = perClipRes.scripts
						.map((s) => (s.script || "").trim())
						.filter(Boolean)
						.join(voiceMode === "dialogue" ? "\n\n" : " ");
					return NextResponse.json({
						success: true,
						perClip: true,
						voiceMode: perClipRes.voiceMode || voiceMode,
						characters: perClipRes.characters || [],
						scripts: perClipRes.scripts,
						script: combinedScript,
						source: perClipRes.source,
					});
				}
			}
		}

		// 1. If a video file exists, use AI Video Vision (Gemini watches the real video scenes!)
		if (videoFilename) {
			const videoPath = path.join(process.cwd(), "public", "uploads", videoFilename);
			if (fs.existsSync(videoPath)) {
				// Multi-character dialogue mode on single Main / ASMR video: divide into chronological scenes
				if (voiceMode === "dialogue") {
					let probedDur = Number(duration) || 36;
					try {
						const meta = await probeVideo(videoPath);
						if (meta?.duration > 0) probedDur = meta.duration;
					} catch {}
					const sWin = Math.max(0, Number(trimStart) || 0);
					const eWin = (trimEnd && Number(trimEnd) > sWin) ? Math.min(probedDur, Number(trimEnd)) : probedDur;
					const spanWin = Math.max(2, eWin - sWin);
					// Split single video cleanly scene-by-scene (~6-10s scenes up to 10 scenes) so voice locks to each scene window
					const sceneCount = spanWin >= 10 ? Math.min(10, Math.max(2, Math.round(spanWin / 8))) : 1;
					const sceneLen = spanWin / sceneCount;
					const sceneClips = Array.from({ length: sceneCount }, (_, idx) => ({
						id: `scene_${idx}`,
						start: Number((sWin + idx * sceneLen).toFixed(2)),
						end: Number((sWin + (idx + 1) * sceneLen).toFixed(2)),
						label: `Scene ${idx + 1}`,
					}));

					const dlgRes = await generateConnectedClipScripts({
						videoPath,
						clips: sceneClips,
						language,
						apiKey: effectiveApiKey,
						videoTitle,
						videoSpeed: Number(videoSpeed) || 1.06,
						mode: videoType === "shorts" ? "short" : "long",
						voiceMode: "dialogue",
						narratorVoice,
					});

					if (dlgRes.success && Array.isArray(dlgRes.scripts)) {
						const combinedScript = dlgRes.scripts
							.map((sc) => (sc.script || "").trim())
							.filter(Boolean)
							.join("\n\n");
						const flatLines = dlgRes.scripts.flatMap((sc) => (Array.isArray(sc.lines) ? sc.lines : []));
						return NextResponse.json({
							success: true,
							voiceMode: "dialogue",
							sceneSynced: true,
							characters: dlgRes.characters || [],
							lines: flatLines,
							scripts: dlgRes.scripts,
							script: combinedScript,
							source: dlgRes.source,
						});
					}
				}

				const visionResult = await generateScriptWithVideoVision({
					videoPath,
					duration: Number(duration) || 36,
					videoSpeed: Number(videoSpeed) || 1.0,
					trimStart: Number(trimStart) || 0,
					trimEnd: Number(trimEnd) || 0,
					cliffhangerHook,
					highlightClips,
					language,
					apiKey: effectiveApiKey,
					provider: provider === "auto" ? "gemini" : provider,
					videoTitle,
					fallbackPrompt: prompt,
					videoType,
				});

				if (visionResult.success && visionResult.script) {
					return NextResponse.json({
						success: true,
						script: visionResult.script,
						source: visionResult.source,
						framesAnalyzed: visionResult.framesAnalyzed,
						duration: visionResult.duration,
						wordCount: visionResult.wordCount,
					});
				}
			}
		}

		// 2. Full-duration text generation
		const videoDuration = Math.round(Number(duration) || 36);
		const availableSpeechTime = Math.max(3, videoDuration - 0.5);
		const wordsPerSec = language === "bn" ? 2.15 : 2.65;
		const targetWords = Math.max(6, Math.round(availableSpeechTime * wordsPerSec));
		const minWords = Math.max(5, Math.round(availableSpeechTime * (wordsPerSec * 0.92)));

		const systemInstruction = `You are a viral YouTube commentary scriptwriter specializing in high-retention narration.
CRITICAL DURATION RULE: The video is ${videoDuration} seconds long.
You MUST write a voiceover narration that comfortably fits within the video duration (~${availableSpeechTime} seconds) without running past the end.
TARGET WORDS: Around ${targetWords} words (minimum ${minWords} words, maximum ${Math.round(availableSpeechTime * (wordsPerSec * 1.05))} words).
Language: ${language === "bn" ? "Bangla (natural viral commentary)" : "English (viral narration)"}.
Output ONLY the clean spoken script words. No timestamps, no headers, no quotation marks.`;

		// (A) Gemini Text Generation
		if (effectiveApiKey && (provider === "gemini" || provider === "auto")) {
			const models = [
				"gemini-3.5-flash-lite",
				"gemini-3-flash-preview",
				"gemini-flash-lite-latest",
				"gemini-flash-latest",
			];
			for (const model of models) {
				try {
					const geminiRes = await fetch(
						`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${effectiveApiKey}`,
						{
							method: "POST",
							headers: { "Content-Type": "application/json" },
							body: JSON.stringify({
								contents: [
									{
										parts: [
											{
												text: `${systemInstruction}\n\nTask: Write a ${videoDuration}-second viral voiceover script for this video: ${prompt || videoTitle || "Exciting video"}. Style: ${style}. Output ONLY the script text.`,
											},
										],
									},
								],
								generationConfig: {
									temperature: 0.7,
									maxOutputTokens: 4096,
								},
							}),
						},
					);
					if (geminiRes.ok) {
						const gData = await geminiRes.json();
						let text = gData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
						if (text) {
							text = text.replace(/^(\*\*|##|#).+$/gm, "").replace(/[\*\_\#]/g, "").replace(/\s+/g, " ").trim();
							return NextResponse.json({
								success: true,
								script: text,
								source: `Google Gemini (${model}, ${videoDuration}s full video)`,
								duration: videoDuration,
								wordCount: text.split(/\s+/).length,
							});
						}
					}
				} catch (gErr) {
					console.warn(`Gemini text call note (${model}):`, gErr.message);
				}
			}
		}

		// (B) Built-in High-Retention Template Fallback (Full Video Length, Zero Repetition)
		const topic = prompt || videoTitle || "এই অবিশ্বাস্য মুহূর্তটি";
		let generatedScript = "";

		if (language === "bn") {
			const bnExtras = [
				`ভিডিওর শুরুতেই লক্ষ্য করুন কি অবিশ্বাস্য এক দৃশ্য ফুটে উঠছে!`,
				`${topic} প্রথম দেখায় নিতান্তই সাধারণ মনে হলেও কিছুক্ষণের মধ্যেই পুরো আবহ পাল্টে যায়।`,
				`দৃশ্যের গতি ক্রমশ বাড়তে থাকে এবং এক অভাবনীয় নাটকীয় মোড় নেয়!`,
				`চারপাশের পরিবর্তন ও প্রতিটি ফ্রেমের নিখুঁত ডিটেইল দর্শকের নজর আটকে রাখে।`,
				`একটু পরই এমন এক মুহূর্ত আসে যা পুরো পরিস্থিতিকে আরও রোমাঞ্চকর করে তোলে।`,
				`লক্ষ্য করলে দেখা যায় প্রতিটি সেকেন্ডেই গল্পটি দারুণভাবে এগিয়ে যাচ্ছে।`,
				`শেষের দিকে এসে সব মিলিয়ে তৈরি হয় এক দারুণ চমক ও চূড়ান্ত পরিণতি!`,
			];
			for (const line of bnExtras) {
				if (generatedScript.split(/\s+/).filter(Boolean).length >= targetWords) break;
				generatedScript = `${generatedScript} ${line}`.trim();
			}
		} else {
			const enExtras = [
				`Right from the opening seconds, something completely gripping begins to unfold!`,
				`At first glance, ${topic} looks like an ordinary moment, but tension quickly starts building up.`,
				`Watch closely as the pace accelerates and takes a surprising turn frame by frame.`,
				`Notice every small shift in motion that carries the energy deeper into the scene.`,
				`Right around the middle, the atmosphere peaks into an intense turning point.`,
				`As we head into the final stretch, everything aligns for the main reveal.`,
				`Stay tuned through the very last second for a crisp, memorable finish!`,
			];
			for (const line of enExtras) {
				if (generatedScript.split(/\s+/).filter(Boolean).length >= targetWords) break;
				generatedScript = `${generatedScript} ${line}`.trim();
			}
		}

		return NextResponse.json({
			success: true,
			script: generatedScript,
			source: `Studio AI Engine (${videoDuration}s full video)`,
			duration: videoDuration,
			wordCount: generatedScript.split(/\s+/).length,
		});
	} catch (error) {
		console.error("Script generation error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}
