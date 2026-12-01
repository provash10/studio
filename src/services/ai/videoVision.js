import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import os from "node:os";
import { probeVideo } from "@/lib/ffmpeg";

const execFileAsync = promisify(execFile);
const BUNDLED_FFMPEG = path.join(process.cwd(), "Docs", "Software", "ffmpeg.exe");

function getFfmpegBin() {
	return fsSync.existsSync(BUNDLED_FFMPEG) ? BUNDLED_FFMPEG : "ffmpeg";
}

/**
 * Dynamically retrieves Gemini API key from environment or m turbo config
 */
export function getGeminiApiKey() {
	if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
	try {
		const configPath = "C:\\Projects\\m turbo\\MoneyPrinterTurbo-main\\config.toml";
		if (fsSync.existsSync(configPath)) {
			const tomlContent = fsSync.readFileSync(configPath, "utf-8");
			const match = tomlContent.match(/gemini_api_key\s*=\s*["']([^"']+)["']/);
			if (match && match[1]) {
				return match[1].trim();
			}
		}
	} catch {}
	return "";
}

/**
 * Extracts keyframes from a video file at chronological intervals.
 * Uses FFmpeg to extract low-res lightweight JPEG frames for AI Vision analysis.
 * Returns both the extracted frames and the exact probed video duration.
 */
export async function extractKeyFrames(
	videoPath,
	customFrameCount = null,
	trimStart = 0,
	trimEnd = null,
	cliffhangerHook = null,
	highlightClips = null
) {
	const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-frames-"));
	const frames = [];
	let duration = 36.0; // default fallback

	try {
		// 1. Get video duration reliably using bundled ffmpeg probeVideo
		try {
			const meta = await probeVideo(videoPath);
			if (meta?.duration > 0) {
				duration = meta.duration;
			}
		} catch (probeErr) {
			console.warn("probeVideo duration check failed, using fallback duration:", probeErr.message);
		}

		const validHighlights = Array.isArray(highlightClips)
			? highlightClips.filter((c) => Number(c.end) > Number(c.start) + 0.4)
			: [];

		const timestamps = [];
		// If Action Cliffhanger Hook is enabled, prepend the peak teaser stunt frame as Frame 0
		if (cliffhangerHook && cliffhangerHook.enabled) {
			const hookMid = ((Number(cliffhangerHook.start) || 40.5) + (Number(cliffhangerHook.end) || 43.0)) / 2;
			timestamps.push(Math.min(duration - 0.5, Math.max(0.5, hookMid)));
		}

		if (validHighlights.length > 0) {
			// Sample frames directly inside the selected highlight segments
			const perClip = validHighlights.length <= 3 ? 2 : 1;
			for (const clip of validHighlights) {
				const s = Math.max(0, Number(clip.start) || 0);
				const e = Math.min(duration, Number(clip.end) || duration);
				for (let k = 1; k <= perClip; k++) {
					timestamps.push(s + ((e - s) * k) / (perClip + 1));
				}
			}
		} else {
			const startTime = Math.max(0, Number(trimStart) || 0);
			const endTime = trimEnd && Number(trimEnd) > startTime ? Math.min(duration, Number(trimEnd)) : duration;
			const effectiveWindow = Math.max(2, endTime - startTime);

			let frameCount = customFrameCount;
			if (!frameCount) {
				if (effectiveWindow < 25) frameCount = 5;
				else if (effectiveWindow < 60) frameCount = 7;
				else if (effectiveWindow < 120) frameCount = 9;
				else frameCount = 12;
			}

			for (let i = 1; i <= frameCount; i++) {
				const ratio = i / (frameCount + 1);
				timestamps.push(startTime + effectiveWindow * ratio);
			}
		}

		// 4. Extract frames using FFmpeg
		const ffmpegBin = getFfmpegBin();
		for (let idx = 0; idx < timestamps.length; idx++) {
			const ts = timestamps[idx];
			const framePath = path.join(tempDir, `frame_${idx}.jpg`);

			try {
				await execFileAsync(ffmpegBin, [
					"-ss", ts.toFixed(2),
					"-i", videoPath,
					"-vframes", "1",
					"-q:v", "3",
					"-vf", "scale=512:-1",
					"-y",
					framePath,
				]);

				const buffer = await fs.readFile(framePath);
				const base64 = buffer.toString("base64");
				frames.push({
					timestamp: ts,
					base64,
				});
			} catch (frameErr) {
				console.warn(`Failed to extract frame at ${ts}s:`, frameErr.message);
			}
		}
	} finally {
		// Cleanup temp dir
		fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
	}

	return { duration, frames };
}

/**
 * Builds dynamic multi-scene script for full video duration if AI is offline
 */
function buildFullDurationFallbackScript({ duration, language, topic }) {
	const wordsPerSec = language === "bn" ? 2.15 : 2.65;
	const availableSec = Math.max(3, (Number(duration) || 30) - 0.5);
	const targetWords = Math.max(8, Math.round(availableSec * wordsPerSec));
	const cleanTopic = topic && !topic.includes("1122") && !topic.includes(".mp4") ? topic : (language === "bn" ? "এই আকর্ষণীয় দৃশ্যটি" : "this compelling scene");

	if (language === "bn") {
		const bnSentences = [
			`ভিডিওটির শুরুতেই লক্ষ্য করুন কি অবিশ্বাস্য এক দৃশ্য ফুটে উঠছে!`,
			`${cleanTopic} প্রথম দেখায় সাধারণ মনে হলেও কিছুক্ষণের মধ্যেই পুরো দৃশ্যপট জীবন্ত হয়ে ওঠে।`,
			`প্রতিটি সেকেন্ডে উত্তেজনা ও আকর্ষণীয় মুহূর্ত ক্রমশ এগিয়ে চলেছে।`,
			`ক্যামেরার প্রতিটি ফ্রেমে থাকা নিখুঁত ভিজ্যুয়াল দর্শকদের চোখ আটকে রাখতে বাধ্য করে।`,
			`ঠিক এই মুহূর্তে দৃশ্যটি আরও আকর্ষণীয় ও রোমাঞ্চকর হয়ে ওঠে।`,
			`শেষ সেকেন্ড পর্যন্ত প্রতিটি মুহূর্ত উপভোগ করার মতো এক অনন্য দৃশ্যপট!`,
		];
		let result = bnSentences.join(" ");
		while (result.split(/\s+/).length < targetWords) {
			result += ` পুরো ভিডিও জুড়েই যেন লুকিয়ে রয়েছে এক দারুণ চমক যা দর্শকদের শেষ পর্যন্ত ধরে রাখে।`;
		}
		return result;
	}

	const enSentences = [
		`Right from the opening seconds, an incredible scene unfolds before our eyes!`,
		`At first glance, ${cleanTopic} seems calm, but the energy quickly begins to build.`,
		`With every passing second, the action becomes more engaging and impossible to look away from.`,
		`Every frame captures vivid details and motion that keep you completely hooked.`,
		`As we reach the climax, the momentum hits its absolute peak.`,
		`Make sure to watch all the way to the final second to experience the full story!`,
	];
	let result = enSentences.join(" ");
	while (result.split(/\s+/).length < targetWords) {
		result += ` Every moment keeps viewers glued to the screen until the very final frame.`;
	}
	return result;
}

/**
 * Analyzes video visual frames using Google Gemini Vision,
 * and writes a contextual, scene-matched viral voiceover script covering the FULL video duration.
 */
export async function generateScriptWithVideoVision({
	videoPath,
	duration: clientDuration,
	videoSpeed = 1.0,
	trimStart = 0,
	trimEnd = null,
	cliffhangerHook = null,
	highlightClips = null,
	language = "en",
	apiKey,
	provider = "gemini",
	videoTitle = "",
	fallbackPrompt = "",
	videoType = "shorts",
}) {
	// 1. Extract chronological visual frames across the video and probe exact duration
	let probedDuration = Number(clientDuration) || 36.0;
	let frames = [];
	try {
		const extraction = await extractKeyFrames(
			videoPath,
			null,
			trimStart,
			trimEnd,
			cliffhangerHook,
			highlightClips
		);
		probedDuration = extraction.duration;
		frames = extraction.frames;
	} catch (err) {
		console.warn("Keyframe extraction note:", err.message);
	}

	const isHookActive = Boolean(cliffhangerHook && cliffhangerHook.enabled);
	const hookDuration = isHookActive ? Math.max(0.5, (Number(cliffhangerHook.end) || 3.0) - (Number(cliffhangerHook.start) || 0)) : 0;

	const validHighlights = Array.isArray(highlightClips)
		? highlightClips.filter((c) => Number(c.end) > Number(c.start) + 0.4)
		: [];

	let activeWindow = 0;
	if (validHighlights.length > 0) {
		activeWindow = validHighlights.reduce(
			(sum, c) => sum + Math.max(0.5, Math.min(probedDuration, Number(c.end)) - Math.max(0, Number(c.start))),
			0
		);
	} else {
		const startTime = Math.max(0, Number(trimStart) || 0);
		const endTime = (trimEnd && Number(trimEnd) > startTime) ? Math.min(probedDuration, Number(trimEnd)) : probedDuration;
		activeWindow = Math.max(2, endTime - startTime);
	}
	const speedFactor = Math.max(0.5, Math.min(2.0, Number(videoSpeed) || 1.0));
	const effectiveDuration = Math.round((hookDuration + activeWindow) / speedFactor);

	// Audio-to-video timing calculation calibrated to Edge-TTS neural speaking pace:
	// Bangla averages ~2.15 words/sec; English averages ~2.65 words/sec.
	const wordsPerSec = language === "bn" ? 2.15 : 2.65;
	const availableSpeechSec = Math.max(3, effectiveDuration - 0.5);
	const targetWords = Math.max(6, Math.round(availableSpeechSec * wordsPerSec));
	const minWords = Math.max(5, Math.round(availableSpeechSec * (wordsPerSec * 0.92)));
	const maxWords = Math.max(8, Math.round(availableSpeechSec * (wordsPerSec * 1.08)));

	const promptText = `You are an expert viral video commentator and narrator watching chronological scene frames extracted from this video.

CRITICAL TIMELINE & DURATION REQUIREMENT:
- Exact total video duration: ${effectiveDuration} seconds.
- Spoken narration duration: MUST comfortably finish within ~${availableSpeechSec} seconds (at least 1.5 seconds BEFORE video ends).
- Target word count: EXACTLY around ${targetWords} spoken words (minimum ${minWords} words, maximum ${maxWords} words).
- Language: ${language === "bn" ? "Natural, captivating Bangla viral commentary (প্রাকৃতিক আকর্ষণীয় বাংলা ধারাভাষ্য)" : "Energetic, engaging English viral commentary"}.

SCENE-MATCHING RULES (EXACT VISUAL ALIGNMENT):
1. Carefully observe the REAL visual subjects, actions, colors, expressions, objects, and environment shown in the chronological frames.
2. Tell a continuous, captivating story matching what is actually happening on screen from start to finish.
3. DO NOT hallucinate or mention parkour, rooftop flips, trains, or stunts unless they are genuinely visible in the provided image frames!
4. Match your sentences to the timeline:
   - Beginning: Opening hook describing what starts the scene.
   - Middle: The development, key actions, and details visible in the middle frames.
   - Ending: The final resolution and satisfying conclusion.

STRICT FORMAT RULES:
- Output ONLY the clean spoken words of the voiceover.
- DO NOT output timestamps, frame labels, markdown headers, bullet points, or quotation marks.
- Every sentence must be ready to be spoken aloud by text-to-speech.`;

	const effectiveKey = apiKey || getGeminiApiKey();

	// 2. Call Google Gemini Vision with Image Frames
	if (provider === "gemini" || provider === "auto") {
		const modelCandidates = [
			"gemini-3.5-flash-lite",
			"gemini-3-flash-preview",
			"gemini-flash-lite-latest",
			"gemini-flash-latest",
		];

		const parts = [];
		for (const frame of frames) {
			parts.push({
				inline_data: {
					mime_type: "image/jpeg",
					data: frame.base64,
				},
			});
		}
		parts.push({
			text: `${promptText}\n\nVideo Context: ${videoTitle || fallbackPrompt || "Dramatic scene"}`,
		});

		for (const model of modelCandidates) {
			try {
				const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${effectiveKey}`;
				const res = await fetch(geminiUrl, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						contents: [{ parts }],
						generationConfig: {
							temperature: 0.7,
							maxOutputTokens: 8192,
						},
					}),
				});

				if (res.ok) {
					const data = await res.json();
					let text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
					if (text) {
						// Clean any markdown formatting or frame headers
						text = text
							.replace(/^(\*\*|##|#).+$/gm, "")
							.replace(/^Phase\s*\d+[:\-].*$/gmi, "")
							.replace(/^Section\s*\d+[:\-].*$/gmi, "")
							.replace(/^Frame\s*\d+[:\-].*$/gmi, "")
							.replace(/^\d+[:\-].*$/gm, "")
							.replace(/[\*\_\#]/g, "")
							.replace(/\s+/g, " ")
							.trim();

						// Check word count and ensure it covers the full video duration
						let words = text.split(/\s+/).filter(Boolean);
						if (words.length < minWords) {
							const needed = minWords - words.length;
							// Request continuation to guarantee full length
							try {
								const contRes = await fetch(geminiUrl, {
									method: "POST",
									headers: { "Content-Type": "application/json" },
									body: JSON.stringify({
										contents: [{
											parts: [
												...parts.slice(0, -1),
												{
													text: `The previous voiceover section ended with: "${text.slice(-250)}"\n\nThe video is ${effectiveDuration} seconds long and needs another ${needed} words to cover the remaining scenes up to the end of the video.\nWrite the continuation of the narration for the remaining scenes (${needed} words).\nOutput ONLY clean spoken continuation text.`
												}
											]
										}],
										generationConfig: {
											temperature: 0.7,
											maxOutputTokens: 4096,
										}
									})
								});
								if (contRes.ok) {
									const contData = await contRes.json();
									const contText = contData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
									if (contText) {
										const cleanCont = contText
											.replace(/^(\*\*|##|#).+$/gm, "")
											.replace(/^Phase\s*\d+[:\-].*$/gmi, "")
											.replace(/^Frame\s*\d+[:\-].*$/gmi, "")
											.replace(/[\*\_\#]/g, "")
											.replace(/\s+/g, " ")
											.trim();
										text = `${text} ${cleanCont}`.trim();
										words = text.split(/\s+/).filter(Boolean);
									}
								}
							} catch (cErr) {
								console.warn("Continuation request note:", cErr.message);
							}

							// If still short, pad with varied high-retention narration until reaching targetWords
							const extraLines = language === "bn"
								? [
									"এই দৃশ্যের প্রতিটি মুহূর্তেই যেন বাড়তে থাকে চরম উত্তেজনা ও কৌতূহল।",
									"দেখুন কীভাবে পুরো পরিস্থিতি দ্রুত বদলে গিয়ে এক দারুণ ক্লাইম্যাক্সের দিকে এগিয়ে যাচ্ছে।",
									"শেষ সেকেন্ড পর্যন্ত নজর রাখুন, কারণ সামনেই অপেক্ষা করছে আসল চমক!",
								]
								: [
									"Every single second keeps building up even more tension and visual excitement.",
									"Watch closely as the entire situation shifts rapidly toward an unforgettable climax.",
									"Stay tuned right up to the final frame because the biggest surprise happens at the very end!",
								];
							let extraIdx = 0;
							while (words.length < minWords && extraIdx < 12) {
								text = `${text} ${extraLines[extraIdx % extraLines.length]}`.trim();
								words = text.split(/\s+/).filter(Boolean);
								extraIdx++;
							}
						}

						return {
							success: true,
							script: text,
							source: `Google Gemini Vision (${model}, ${frames.length} frames, ${effectiveDuration}s full video)`,
							framesAnalyzed: frames.length,
							duration: effectiveDuration,
							wordCount: text.split(/\s+/).filter(Boolean).length,
						};
					}
				} else {
					console.warn(`Gemini model ${model} error:`, await res.text());
				}
			} catch (gErr) {
				console.warn(`Gemini ${model} request failed:`, gErr.message);
			}
		}
	}

	// 3. Fallback: Full Duration Dynamic Script Generator (Zero Cost)
	const fallbackScript = buildFullDurationFallbackScript({
		duration: effectiveDuration,
		language,
		topic: videoTitle || fallbackPrompt,
	});

	return {
		success: true,
		script: fallbackScript,
		source: `Studio Smart Commentary Engine (${effectiveDuration}s full video duration)`,
		framesAnalyzed: frames.length,
		duration: effectiveDuration,
		wordCount: fallbackScript.split(/\s+/).filter(Boolean).length,
	};
}

/**
 * Normalizes, sorts, clamps, and merges overlapping highlight segments.
 */
function normalizeHighlightClips(rawClips, duration) {
	if (!Array.isArray(rawClips) || duration <= 0) return [];

	const cleaned = rawClips
		.map((c, idx) => {
			const s = Math.max(0, Math.min(duration - 1, Number(c.start) || 0));
			const rawE = Number(c.end) || s + 6;
			const e = Math.min(duration, Math.max(s + 2, rawE));
			return {
				id: `clip_${idx}_${Math.round(s * 10)}`,
				start: Number(s.toFixed(1)),
				end: Number(e.toFixed(1)),
				label: String(c.label || `Highlight ${idx + 1}`).slice(0, 60),
				reason: String(c.reason || "Key visual moment").slice(0, 120),
				enabled: true,
			};
		})
		.filter((c) => c.end - c.start >= 1.5)
		.sort((a, b) => a.start - b.start);

	const merged = [];
	for (const clip of cleaned) {
		const prev = merged[merged.length - 1];
		if (prev && clip.start <= prev.end + 0.5) {
			prev.end = Number(Math.max(prev.end, clip.end).toFixed(1));
			if (clip.label && !prev.label.includes(clip.label)) {
				prev.label = `${prev.label} + ${clip.label}`.slice(0, 60);
			}
		} else {
			merged.push(clip);
		}
	}
	return merged;
}

/**
 * Deterministic smart fallback segments when AI Vision is unavailable or offline.
 */
function buildFallbackHighlights(duration, targetMode = "long") {
	if (duration <= 12) {
		return [
			{
				id: "clip_0",
				start: 0,
				end: Number(duration.toFixed(1)),
				label: "Full Key Scene",
				reason: "Short clip preserved in full",
				enabled: true,
			},
		];
	}

	if (targetMode === "short") {
		// Pick 3 to 5 distinct standalone Short clips depending on source video length
		const desiredCount = duration >= 150 ? 5 : duration >= 75 ? 4 : 3;
		const clipLen = Math.min(35, Math.max(8, (duration * 0.72) / desiredCount));
		const shortLabels = [
			"Viral Opening Moment",
			"Turning Point",
			"High Tension Peak",
			"Dramatic Climax",
			"Shocking Finale",
		];
		const clips = [];
		for (let i = 0; i < desiredCount; i++) {
			const ratio = i / desiredCount + 0.03;
			const s = Math.max(0, Math.min(duration - clipLen, duration * ratio));
			const e = Math.min(duration, s + clipLen);
			if (e - s >= 3) {
				clips.push({
					id: `clip_${i}`,
					start: Number(s.toFixed(1)),
					end: Number(e.toFixed(1)),
					label: shortLabels[i] || `Short Clip ${i + 1}`,
					reason: "Standalone viral Short highlight",
					enabled: true,
				});
			}
		}
		return normalizeHighlightClips(clips, duration).slice(0, 5);
	}

	// Long highlight mode: pick 4 evenly spaced key chapters (~45-55% of full video)
	const segmentLen = Math.min(45, Math.max(8, duration * 0.13));
	const anchors = [
		{ ratio: 0.02, label: "Intro Hook" },
		{ ratio: 0.28, label: "Key Development" },
		{ ratio: 0.56, label: "Climax Scene" },
		{ ratio: 0.82, label: "Final Resolution" },
	];
	const clips = anchors.map((a, i) => {
		const s = Math.max(0, Math.min(duration - segmentLen, duration * a.ratio));
		return {
			id: `clip_${i}`,
			start: Number(s.toFixed(1)),
			end: Number(Math.min(duration, s + segmentLen).toFixed(1)),
			label: a.label,
			reason: "Key story chapter",
			enabled: true,
		};
	});
	return normalizeHighlightClips(clips, duration);
}

/**
 * Uses Gemini Vision on evenly sampled timestamped frames to automatically identify
 * the most important parts (highlights) of a video for either 16:9 Long or 9:16 Short compilation.
 */
export async function detectVideoHighlights({
	videoPath,
	targetMode = "long",
	apiKey = "",
	videoTitle = "",
}) {
	const frameCount = targetMode === "short" ? 15 : 16;
	const { duration, frames } = await extractKeyFrames(videoPath, frameCount, 0, null, null, null);
	const effectiveKey = apiKey || getGeminiApiKey();

	if (effectiveKey && frames.length > 0) {
		const targetSummary =
			targetMode === "short"
				? `Select 3 to 5 distinct, standalone viral highlight clips from across the ${duration.toFixed(1)}s video (each clip will become its OWN separate 9:16 Short video, ideally 10 to 40 seconds each depending on source duration).`
				: `Select 3 to 6 sequential, story-connected important segments whose combined duration is around 35% to 65% of the ${duration.toFixed(1)}s video (flowing smoothly in chronological order for 1 compiled 16:9 Long highlight video).`;

		const frameIndexDesc = frames
			.map((f, idx) => `Image ${idx + 1} = ${f.timestamp.toFixed(1)}s`)
			.join(", ");

		const prompt = `You are a master video editor analyzing chronological frames from a ${duration.toFixed(1)}-second video (${videoTitle || "Uploaded Video"}).
Frame timestamps: ${frameIndexDesc}.

TASK:
${targetSummary}

RULES:
- Every clip must have 0 <= start < end <= ${duration.toFixed(1)} and duration >= 3 seconds.
- Segments must be in chronological order and MUST NOT overlap.
- Use real observed visual moments (action, turning points, emotional expressions, reveals) from the frames.
- Return ONLY a valid JSON array with no markdown or extra prose, formatted like:
[{"start": 2.0, "end": 14.5, "label": "Dramatic Intro", "reason": "Strong visual hook"}]`;

		const modelCandidates = [
			"gemini-3.5-flash-lite",
			"gemini-3-flash-preview",
			"gemini-flash-lite-latest",
			"gemini-flash-latest",
		];

		const parts = frames.map((f) => ({
			inline_data: {
				mime_type: "image/jpeg",
				data: f.base64,
			},
		}));
		parts.push({ text: prompt });

		for (const model of modelCandidates) {
			try {
				const res = await fetch(
					`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${effectiveKey}`,
					{
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							contents: [{ parts }],
							generationConfig: {
								temperature: 0.3,
								maxOutputTokens: 2048,
							},
						}),
					}
				);

				if (res.ok) {
					const data = await res.json();
					const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
					const jsonMatch = rawText.match(/\[[\s\S]*\]/);
					if (jsonMatch) {
						const parsed = JSON.parse(jsonMatch[0]);
						const normalized = normalizeHighlightClips(parsed, duration);
						if (normalized.length > 0) {
							return {
								success: true,
								duration,
								clips: normalized,
								source: `Google Gemini Vision (${model}, ${frames.length} frames analyzed)`,
							};
						}
					}
				}
			} catch (err) {
				console.warn(`Highlight detection note (${model}):`, err.message);
			}
		}
	}

	// Fallback if Gemini key missing or unreachable
	return {
		success: true,
		duration,
		clips: buildFallbackHighlights(duration, targetMode),
		source: `Studio Smart Pacing Analyzer (${frames.length} frames sampled)`,
	};
}

/**
 * Generates per-clip voiceover scripts aligned strictly to each clip's duration.
 * - In 'long' mode: scripts flow seamlessly from Clip 1 -> Clip 2 -> ... as one continuous connected story.
 * - In 'short' mode: each clip gets a self-contained viral hook + commentary matching its own duration.
 */
export async function generateConnectedClipScripts({
	videoPath,
	clips = [],
	language = "en",
	apiKey = "",
	videoTitle = "",
	videoSpeed = 1.0,
	mode = "long",
}) {
	if (!Array.isArray(clips) || clips.length === 0) {
		return { success: false, scripts: [], error: "No clips provided" };
	}

	const speedFactor = Math.max(0.5, Math.min(2.0, Number(videoSpeed) || 1.0));
	const wordsPerSec = language === "bn" ? 2.1 : 2.6;
	const effectiveKey = apiKey || getGeminiApiKey();
	const ffmpegBin = getFfmpegBin();
	const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-clip-frames-"));
	const allFrames = [];
	const clipSpecs = [];

	try {
		for (let i = 0; i < clips.length; i++) {
			const c = clips[i];
			const s = Math.max(0, Number(c.start) || 0);
			const e = Math.max(s + 1, Number(c.end) || s + 6);
			const clipPlayDur = (e - s) / speedFactor;
			const speechWindow = Math.max(1.8, clipPlayDur - 0.25);
			const targetWords = Math.max(5, Math.round(speechWindow * wordsPerSec));
			const minWords = Math.max(4, Math.round(targetWords * 0.9));
			const maxWords = Math.max(6, Math.round(targetWords * 1.12));

			clipSpecs.push({
				index: i,
				id: c.id || `clip_${i}`,
				start: s,
				end: e,
				playDuration: Number(clipPlayDur.toFixed(2)),
				label: c.label || `Clip ${i + 1}`,
				targetWords,
				minWords,
				maxWords,
			});

			// Extract 2 frames inside this clip (25% and 75% into clip)
			const sampleOffsets = [s + (e - s) * 0.25, s + (e - s) * 0.72];
			for (let fIdx = 0; fIdx < sampleOffsets.length; fIdx++) {
				const ts = sampleOffsets[fIdx];
				const outImg = path.join(tempDir, `c${i}_f${fIdx}.jpg`);
				try {
					await execFileAsync(ffmpegBin, [
						"-ss", ts.toFixed(2),
						"-i", videoPath,
						"-vframes", "1",
						"-q:v", "4",
						"-vf", "scale=480:-1",
						"-y",
						outImg,
					]);
					const buf = await fs.readFile(outImg);
					allFrames.push({
						clipIndex: i,
						timestamp: ts,
						base64: buf.toString("base64"),
					});
				} catch (err) {
					console.warn(`Clip ${i} frame extract note:`, err.message);
				}
			}
		}
	} finally {
		fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
	}

	if (effectiveKey && allFrames.length > 0) {
		const clipRulesDesc = clipSpecs
			.map((spec, idx) => {
				const frameCountForClip = allFrames.filter((f) => f.clipIndex === idx).length;
				return `- Clip ${idx + 1} ("${spec.label}", ${spec.start.toFixed(1)}s to ${spec.end.toFixed(1)}s, play length ${spec.playDuration}s, ${frameCountForClip} frames): write ${spec.minWords}-${spec.maxWords} spoken words (target ~${spec.targetWords} words).`;
			})
			.join("\n");

		const continuityRule =
			mode === "short"
				? `Each clip will become its OWN separate standalone 9:16 Short video, so each script must have its own catchy opening hook and satisfying ending.`
				: `All clips belong to ONE single continuous 16:9 story video played back-to-back (${clipSpecs.length} connected parts). Clip 1 opens with a hook; Clip 2..${clipSpecs.length - 1} MUST smoothly continue from the previous clip's storyline ("Next...", "Right after that...", etc. naturally matching the new scene); the final clip delivers the climax resolution!`;

		const prompt = `You are a master viral video narrator writing per-clip voiceover scripts for ${clipSpecs.length} clips from "${videoTitle || "this video"}".
Language: ${language === "bn" ? "Natural, engaging Bangla commentary (প্রাকৃতিক আকর্ষণীয় বাংলা ধারাভাষ্য)" : "Energetic, engaging English commentary"}.

CONTINUITY RULE:
${continuityRule}

STRICT PER-CLIP TIMING & WORD COUNT:
${clipRulesDesc}

OUTPUT FORMAT:
Return ONLY a valid JSON array of ${clipSpecs.length} objects with NO markdown fences or extra text:
[{"clipIndex": 0, "script": "clean spoken words only"}, ...]`;

		const modelCandidates = [
			"gemini-3.5-flash-lite",
			"gemini-3-flash-preview",
			"gemini-flash-lite-latest",
			"gemini-flash-latest",
		];

		const parts = allFrames.map((f) => ({
			inline_data: {
				mime_type: "image/jpeg",
				data: f.base64,
			},
		}));
		parts.push({ text: prompt });

		for (const model of modelCandidates) {
			try {
				const res = await fetch(
					`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${effectiveKey}`,
					{
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							contents: [{ parts }],
							generationConfig: {
								temperature: 0.55,
								maxOutputTokens: 4096,
							},
						}),
					}
				);

				if (res.ok) {
					const data = await res.json();
					const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
					const jsonMatch = rawText.match(/\[[\s\S]*\]/);
					if (jsonMatch) {
						const parsed = JSON.parse(jsonMatch[0]);
						if (Array.isArray(parsed) && parsed.length > 0) {
							const scripts = clipSpecs.map((spec, idx) => {
								const found = parsed.find((p) => Number(p.clipIndex) === idx) || parsed[idx];
								let text = String(found?.script || "")
									.replace(/[\*\_\#]/g, "")
									.replace(/\s+/g, " ")
									.trim();
								if (!text) {
									text = buildSingleClipFallback(spec, idx, clipSpecs.length, language, mode);
								} else {
									let wList = text.split(/\s+/).filter(Boolean);
									const padPool = language === "bn"
										? [
											"প্রতিটি মুহূর্তেই দৃশ্যটি আরও আকর্ষণীয় হয়ে উঠছে!",
											"দেখুন কীভাবে পরের ঘটনাটির দিকে সব এগিয়ে যাচ্ছে।",
											"শেষ পর্যন্ত প্রতিটি সেকেন্ডই রোমাঞ্চে ভরা!",
										]
										: [
											"Every passing second makes the action even more intense!",
											"Watch how the momentum builds right into the next moment.",
											"Don't miss a single second of what happens next!",
										];
									let pIdx = 0;
									while (wList.length < spec.minWords && pIdx < 6) {
										text = `${text} ${padPool[pIdx % padPool.length]}`.trim();
										wList = text.split(/\s+/).filter(Boolean);
										pIdx++;
									}
								}
								return {
									clipIndex: idx,
									id: spec.id,
									start: spec.start,
									end: spec.end,
									playDuration: spec.playDuration,
									script: text,
								};
							});

							return {
								success: true,
								scripts,
								source: `Google Gemini Vision Connected Scripts (${model}, ${clipSpecs.length} clips)`,
							};
						}
					}
				}
			} catch (err) {
				console.warn(`Per-clip script note (${model}):`, err.message);
			}
		}
	}

	// Deterministic connected fallback scripts
	const fallbackScripts = clipSpecs.map((spec, idx) => ({
		clipIndex: idx,
		id: spec.id,
		start: spec.start,
		end: spec.end,
		playDuration: spec.playDuration,
		script: buildSingleClipFallback(spec, idx, clipSpecs.length, language, mode),
	}));

	return {
		success: true,
		scripts: fallbackScripts,
		source: `Studio Connected Clip Script Engine (${clipSpecs.length} clips)`,
	};
}

function buildSingleClipFallback(spec, idx, total, language, mode) {
	const isFirst = idx === 0;
	const isLast = idx === total - 1;
	let base = "";

	if (language === "bn") {
		if (mode === "short") {
			base = `দেখুন এই মুহূর্তে কী অসাধারণ এক দৃশ্য ঘটে! প্রতিটি সেকেন্ডেই উত্তেজনা বাড়ছে, যা শেষ পর্যন্ত না দেখলে বিশ্বাসই করবেন না!`;
		} else if (isFirst) {
			base = `ভিডিওর শুরুতেই লক্ষ্য করুন দারুণ এক মুহূর্ত! দৃশ্যটি সাধারণ মনে হলেও সামনে যা ঘটছে তা আপনাকে অবাক করবে।`;
		} else if (isLast) {
			base = `এবং ঠিক শেষ মুহূর্তে এসে পুরো ঘটনাটির চূড়ান্ত পরিণতি দেখা যায়, যা সত্যিই অসাধারণ একটি সমাপ্তি!`;
		} else {
			base = `এরপরই দৃশ্যপট আরও রোমাঞ্চকর হয়ে ওঠে! লক্ষ্য করুন ঠিক এই মুহূর্তে পরিস্থিতি কীভাবে বদলে যাচ্ছে।`;
		}
	} else {
		if (mode === "short") {
			base = `Watch closely what unfolds right here in this incredible moment! Every second builds up to an unforgettable payoff!`;
		} else if (isFirst) {
			base = `Right from the opening scene, something remarkable begins to unfold—watch closely as the momentum starts building.`;
		} else if (isLast) {
			base = `And finally, everything comes together in this dramatic conclusion that brings the whole story to a thrilling finish!`;
		} else {
			base = `Right after that moment, the action steps up even further! Watch how the scene shifts in the next instant.`;
		}
	}

	const words = base.split(/\s+/).filter(Boolean);
	if (words.length > spec.maxWords) {
		return words.slice(0, spec.maxWords).join(" ");
	}
	return base;
}
