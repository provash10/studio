import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import os from "node:os";
import { probeVideo } from "@/lib/ffmpeg";
import { buildCharacterVoiceMap, resolveVoiceForSpeaker } from "@/services/voice/characterVoices";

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
function buildUniqueFillerAddition(existingText, minWords, language, usedSet = null) {
	const bank = language === "bn"
		? [
			"প্রতিটি ফ্রেমেই ফুটে উঠছে দৃশ্যের স্বাভাবিক গতি ও ছন্দ।",
			"ক্যামেরার অ্যাঙ্গেল পরিবর্তনের সাথে সাথে পুরো আবহটি আরও জীবন্ত হয়ে ওঠে।",
			"লক্ষ্য করলে দেখা যায় প্রতিটি ছোট ডিটেইল পুরো গল্পকে এগিয়ে নিচ্ছে।",
			"দৃশ্যের এই ধারাবাহিকতা দর্শকের মনোযোগ শেষ পর্যন্ত ধরে রাখে।",
			"সময় গড়ানোর সাথে সাথে পরিস্থিতি এক নতুন মাত্রায় পৌঁছে যাচ্ছে।",
			"পুরো অংশটুকু একসাথে দেখলে এর আসল সৌন্দর্য ও গতি বোঝা যায়।",
			"শেষ মুহূর্ত পর্যন্ত এই ছন্দ বজায় থাকায় ভিডিওটি আরও আকর্ষণীয় লাগছে।",
			"আর ঠিক এইভাবেই পুরো ঘটনাটি তার চূড়ান্ত পরিণতির দিকে এগিয়ে যায়।",
		]
		: [
			"Notice how every single visual transition keeps the natural rhythm moving forward.",
			"As the camera angle shifts, even smaller details start bringing the moment to life.",
			"Each passing frame adds another clear layer to how the whole sequence unfolds.",
			"Watch the timing here—the pacing smoothly carries attention right into the next beat.",
			"Everything builds together step by step as the momentum settles into place.",
			"Seeing the full progression frame by frame makes the contrast stand out even more.",
			"Right toward the finish, the energy balances out cleanly for a satisfying close.",
			"And that brings the entire sequence to a crisp, natural conclusion right on cue.",
		];

	let text = existingText;
	let words = text.split(/\s+/).filter(Boolean);
	for (const line of bank) {
		if (words.length >= minWords) break;
		if (text.includes(line) || (usedSet && usedSet.has(line))) continue;
		text = `${text} ${line}`.trim();
		if (usedSet) usedSet.add(line);
		words = text.split(/\s+/).filter(Boolean);
	}
	return text;
}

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
		return buildUniqueFillerAddition(bnSentences.join(" "), targetWords, "bn");
	}

	const enSentences = [
		`Right from the opening seconds, an incredible scene unfolds before our eyes!`,
		`At first glance, ${cleanTopic} seems calm, but the energy quickly begins to build.`,
		`With every passing second, the action becomes more engaging and impossible to look away from.`,
		`Every frame captures vivid details and motion that keep you completely hooked.`,
		`As we reach the climax, the momentum hits its absolute peak.`,
		`Make sure to watch all the way to the final second to experience the full story!`,
	];
	return buildUniqueFillerAddition(enSentences.join(" "), targetWords, "en");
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

							// If still short, pad with non-repeating sentences once only (no repeated loops)
							text = buildUniqueFillerAddition(text, minWords, language);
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
 * Uses FFmpeg silencedetect to find active non-silent audio intervals across the video.
 * Returns [{ start, end }] of audible speech/sound windows without failing if no audio exists.
 */
async function detectAudibleWindows(videoPath, ffmpegBin, totalDuration) {
	try {
		const meta = await probeVideo(videoPath);
		if (!meta.hasAudio) {
			return { hasAudio: false, audibleIntervals: [] };
		}
		const silenceStarts = [];
		const silenceEnds = [];
		let stderrText = "";
		try {
			const res = await execFileAsync(ffmpegBin, [
				"-i", videoPath,
				"-af", "silencedetect=noise=-34dB:d=0.45",
				"-f", "null",
				"-",
			], { maxBuffer: 4 * 1024 * 1024 });
			stderrText = res.stderr || "";
		} catch (e) {
			stderrText = e.stderr || "";
		}
		for (const line of stderrText.split(/\r?\n/)) {
			const mStart = line.match(/silence_start:\s*([0-9.]+)/);
			if (mStart) silenceStarts.push(Number.parseFloat(mStart[1]));
			const mEnd = line.match(/silence_end:\s*([0-9.]+)/);
			if (mEnd) silenceEnds.push(Number.parseFloat(mEnd[1]));
		}
		// Invert silence intervals into audible intervals
		const silences = [];
		for (let i = 0; i < silenceStarts.length; i++) {
			const s = silenceStarts[i];
			const e = i < silenceEnds.length ? silenceEnds[i] : totalDuration;
			if (e > s) silences.push([s, e]);
		}
		const audibleIntervals = [];
		let cursor = 0;
		for (const [ss, se] of silences) {
			if (ss > cursor + 0.15) {
				audibleIntervals.push({ start: cursor, end: ss });
			}
			cursor = Math.max(cursor, se);
		}
		if (totalDuration > cursor + 0.15) {
			audibleIntervals.push({ start: cursor, end: totalDuration });
		}
		return { hasAudio: true, audibleIntervals };
	} catch {
		return { hasAudio: false, audibleIntervals: [] };
	}
}

function getClipAudioSummary(audibleInfo, start, end) {
	const span = Math.max(0.5, end - start);
	if (!audibleInfo?.hasAudio) {
		return { audibleRatio: 0, hint: "Original video has no audio track (infer from visual lip/action cues)" };
	}
	let covered = 0;
	for (const iv of audibleInfo.audibleIntervals || []) {
		const ovStart = Math.max(start, iv.start);
		const ovEnd = Math.min(end, iv.end);
		if (ovEnd > ovStart) covered += ovEnd - ovStart;
	}
	const ratio = Math.min(1, covered / span);
	if (ratio < 0.12) {
		return { audibleRatio: ratio, hint: `Almost silent audio (${Math.round(ratio * 100)}% sound) - check if characters speak or use narrator if silent` };
	}
	return { audibleRatio: ratio, hint: `Active audio detected (${Math.round(ratio * 100)}% of clip has sound/speech)` };
}

/**
 * Generates per-clip voiceover scripts aligned strictly to each clip's duration.
 * - In 'long' mode: scripts flow seamlessly from Clip 1 -> Clip 2 -> ... as one continuous connected story.
 * - In 'short' mode: each clip gets a self-contained viral hook + commentary matching its own duration.
 * - When voiceMode === 'dialogue': detects all speaking characters and generates multi-character dialogue turns.
 */
export async function generateConnectedClipScripts({
	videoPath,
	clips = [],
	language = "en",
	apiKey = "",
	videoTitle = "",
	videoSpeed = 1.0,
	mode = "long",
	voiceMode = "narrator", // 'narrator' | 'dialogue'
	narratorVoice = "",
}) {
	if (!Array.isArray(clips) || clips.length === 0) {
		return { success: false, scripts: [], error: "No clips provided" };
	}

	const isDialogueMode = voiceMode === "dialogue";
	const speedFactor = Math.max(0.5, Math.min(2.0, Number(videoSpeed) || 1.0));
	const wordsPerSec = language === "bn" ? 2.1 : 2.6;
	const effectiveKey = apiKey || getGeminiApiKey();
	const ffmpegBin = getFfmpegBin();
	const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-clip-frames-"));
	const allFrames = [];
	const clipSpecs = [];

	let totalVidDur = 60;
	try {
		const m = await probeVideo(videoPath);
		if (m?.duration > 0) totalVidDur = m.duration;
	} catch {}

	const audibleInfo = isDialogueMode
		? await detectAudibleWindows(videoPath, ffmpegBin, totalVidDur)
		: null;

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
			const audioSummary = isDialogueMode ? getClipAudioSummary(audibleInfo, s, e) : null;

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
				audioHint: audioSummary?.hint || "",
				audibleRatio: audioSummary?.audibleRatio ?? 1,
			});

			// Sample 3 frames in dialogue mode so expressions & multiple speakers are clear, else 2
			const sampleFractions = isDialogueMode ? [0.18, 0.5, 0.82] : [0.25, 0.72];
			for (let fIdx = 0; fIdx < sampleFractions.length; fIdx++) {
				const ts = s + (e - s) * sampleFractions[fIdx];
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

	const modelCandidates = [
		"gemini-3.5-flash-lite",
		"gemini-3-flash-preview",
		"gemini-flash-lite-latest",
		"gemini-flash-latest",
	];

	// === BRANCH A: MULTI-CHARACTER DYNAMIC DIALOGUE MODE ===
	if (isDialogueMode) {
		if (effectiveKey && allFrames.length > 0) {
			const clipRulesDesc = clipSpecs
				.map((spec, idx) => {
					const frameCountForClip = allFrames.filter((f) => f.clipIndex === idx).length;
					return `- Clip ${idx + 1} ("${spec.label}", ${spec.start.toFixed(1)}s to ${spec.end.toFixed(1)}s, play length ${spec.playDuration}s, ${frameCountForClip} frames, ${spec.audioHint}): total spoken words across all dialogue lines MUST be ${spec.minWords}-${spec.maxWords} words (~${spec.targetWords} words).`;
				})
				.join("\n");

			const continuityRule =
				mode === "short"
					? `Each clip becomes its own standalone Short video, so dialogue in each clip should hook viewers quickly and feel complete.`
					: `All clips connect sequentially into ONE continuous story (${clipSpecs.length} connected scenes). Dialogue between characters should continue naturally from Clip 1 through Clip ${clipSpecs.length}.`;

			const langLabel =
				language === "bn"
					? "Natural, conversational spoken Bangla (স্বাভাবিক কথ্য বাংলা ডায়ালগ — চরিত্ররা একে অপরের সাথে যেভাবে কথা বলে)"
					: "Natural, expressive spoken English dialogue";

			const prompt = `You are a master dubbing & multi-character dialogue writer analyzing ${clipSpecs.length} clips from "${videoTitle || "this video"}".
Language: ${langLabel}.

CRITICAL CHARACTER & VOICE RULES:
1. Identify EVERY distinct character in the video who actually has a speaking role / vocal presence across these clips ("char_1", "char_2", "char_3", "char_4", etc. — NO fixed 2-person cap; include as many speaking characters as actually talk!).
2. ONLY give dialogue lines to characters who actually appear to speak, react vocally, or converse in a clip. Do NOT invent dialogue for silent bystanders or background people who do not talk.
3. Write DIRECT 1st-person spoken dialogue in each character's own mouth (NOT 3rd-person "He says..." narration).
4. If a clip has NO speaking characters at all (pure scenery/silent action with no speaker), use speakerId "narrator" for a brief narrator line so audio continuity is preserved.
5. ${continuityRule}

STRICT PER-CLIP TIMING & TOTAL WORD COUNT:
${clipRulesDesc}

OUTPUT FORMAT:
Return ONLY valid JSON with NO markdown fences or extra text:
{
  "characters": [
    { "id": "char_1", "name": "${language === "bn" ? "ছেলে" : "Man"}", "gender": "male", "ageTone": "young" },
    { "id": "char_2", "name": "${language === "bn" ? "মেয়ে" : "Woman"}", "gender": "female", "ageTone": "adult" }
  ],
  "clips": [
    {
      "clipIndex": 0,
      "lines": [
        { "speakerId": "char_1", "text": "clean spoken dialogue" },
        { "speakerId": "char_2", "text": "clean spoken reply" }
      ]
    }
  ]
}`;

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
						const jsonMatch = rawText.match(/\{[\s\S]*\}/);
						if (jsonMatch) {
							const parsed = JSON.parse(jsonMatch[0]);
							const rawChars = Array.isArray(parsed.characters) ? parsed.characters : [];
							const rawClips = Array.isArray(parsed.clips) ? parsed.clips : [];

							if (rawClips.length > 0) {
								const voiceMap = buildCharacterVoiceMap({
									characters: rawChars,
									language,
									narratorVoice,
								});

								const usedClipPads = new Set();
								const scripts = clipSpecs.map((spec, idx) => {
									const found = rawClips.find((c) => Number(c.clipIndex) === idx) || rawClips[idx];
									let lines = Array.isArray(found?.lines)
										? found.lines
											.map((l) => {
												const sp = resolveVoiceForSpeaker(voiceMap, l, language, narratorVoice);
												const cleanTxt = String(l?.text || "")
													.replace(/[\*\_\#]/g, "")
													.replace(/\s+/g, " ")
													.trim();
												if (!cleanTxt) return null;
												return {
													speakerId: sp.speakerId,
													speakerName: l.speakerName || sp.speakerName,
													gender: sp.gender,
													voice: sp.voice,
													pitch: sp.pitch,
													rateOffset: sp.rateOffset,
													isNarrator: Boolean(sp.isNarrator),
													text: cleanTxt,
												};
											})
											.filter(Boolean)
										: [];

									if (lines.length === 0) {
										lines = buildDialogueClipFallback(spec, idx, clipSpecs.length, language, mode, voiceMap);
									} else {
										const totalWords = lines.reduce((sum, l) => sum + l.text.split(/\s+/).filter(Boolean).length, 0);
										// Only top up genuinely under-length dialogue (>18% short) with unique non-repeating lines
										if (totalWords < spec.minWords * 0.82) {
											const uniqueDialogueExtras = language === "bn"
												? [
													"তুমি ঠিকই বলেছো, সামনে কী হচ্ছে চলো কাছ থেকে দেখি!",
													"একদম চুপ করে দেখো, পুরো ব্যাপারটা এখনি পরিষ্কার হবে।",
													"সময় নষ্ট না করে দ্রুত পরের পদক্ষেপ নাও!",
													"এই মুহূর্তটা সত্যিই সবার ধারণার বাইরে ছিল।",
												]
												: [
													"Look right over there—something unexpected is unfolding fast!",
													"Stay focused, the next few seconds decide everything!",
													"Nobody around here expected things to turn like this.",
													"Hold tight, watch how this whole moment resolves right now!",
												];
											const lastLine = lines[lines.length - 1];
											for (const cand of uniqueDialogueExtras) {
												if (usedClipPads.has(cand) || lastLine.text.includes(cand)) continue;
												lastLine.text = `${lastLine.text} ${cand}`.trim();
												usedClipPads.add(cand);
												break;
											}
										}
									}

									const combinedDisplay = lines
										.map((l) => `${l.speakerName}: ${l.text}`)
										.join("\n");

									return {
										clipIndex: idx,
										id: spec.id,
										start: spec.start,
										end: spec.end,
										playDuration: spec.playDuration,
										lines,
										script: combinedDisplay,
									};
								});

								const characters = Array.from(voiceMap.values()).filter((c) => !c.isNarrator);
								return {
									success: true,
									voiceMode: "dialogue",
									characters,
									scripts,
									source: `Google Gemini Vision Multi-Character Dialogue (${model}, ${characters.length} speaking characters)`,
								};
							}
						}
					}
				} catch (err) {
					console.warn(`Per-clip dialogue note (${model}):`, err.message);
				}
			}
		}

		// Deterministic Multi-Character Dialogue Fallback
		const fallbackChars = [
			{ id: "char_1", name: language === "bn" ? "চরিত্র ১ (ছেলে)" : "Character 1 (Male)", gender: "male", ageTone: "young" },
			{ id: "char_2", name: language === "bn" ? "চরিত্র ২ (মেয়ে)" : "Character 2 (Female)", gender: "female", ageTone: "adult" },
			{ id: "char_3", name: language === "bn" ? "চরিত্র ৩ (গম্ভীর)" : "Character 3 (Deep)", gender: "male", ageTone: "elder" },
		];
		const fallbackMap = buildCharacterVoiceMap({
			characters: fallbackChars,
			language,
			narratorVoice,
		});
		const fallbackScripts = clipSpecs.map((spec, idx) => {
			const lines = buildDialogueClipFallback(spec, idx, clipSpecs.length, language, mode, fallbackMap);
			return {
				clipIndex: idx,
				id: spec.id,
				start: spec.start,
				end: spec.end,
				playDuration: spec.playDuration,
				lines,
				script: lines.map((l) => `${l.speakerName}: ${l.text}`).join("\n"),
			};
		});

		return {
			success: true,
			voiceMode: "dialogue",
			characters: Array.from(fallbackMap.values()).filter((c) => !c.isNarrator),
			scripts: fallbackScripts,
			source: `Studio Multi-Character Dialogue Engine (${clipSpecs.length} clips)`,
		};
	}

	// === BRANCH B: SINGLE NARRATOR CONNECTED MODE (EXISTING BEHAVIOR) ===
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
							const usedNarratorPads = new Set();
							const scripts = clipSpecs.map((spec, idx) => {
								const found = parsed.find((p) => Number(p.clipIndex) === idx) || parsed[idx];
								let text = String(found?.script || "")
									.replace(/[\*\_\#]/g, "")
									.replace(/\s+/g, " ")
									.trim();
								if (!text) {
									text = buildSingleClipFallback(spec, idx, clipSpecs.length, language, mode);
								} else if (text.split(/\s+/).filter(Boolean).length < spec.minWords * 0.85) {
									text = buildUniqueFillerAddition(text, spec.minWords, language, usedNarratorPads);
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
								voiceMode: "narrator",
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
		voiceMode: "narrator",
		scripts: fallbackScripts,
		source: `Studio Connected Clip Script Engine (${clipSpecs.length} clips)`,
	};
}

function buildDialogueClipFallback(spec, idx, total, language, mode, voiceMap) {
	const c1 = resolveVoiceForSpeaker(voiceMap, { speakerId: "char_1" }, language);
	const c2 = resolveVoiceForSpeaker(voiceMap, { speakerId: "char_2" }, language);
	const c3 = resolveVoiceForSpeaker(voiceMap, { speakerId: "char_3" }, language);

	const templates = language === "bn"
		? [
			[
				{ sp: c1, text: "এই দেখো, ঠিক সামনেই কী যেন ঘটতে চলেছে!" },
				{ sp: c2, text: "সাবধানে থাকো, পরিস্থিতি কিন্তু মুহূর্তেই বদলে যাচ্ছে!" },
			],
			[
				{ sp: c2, text: "তুমি কি খেয়াল করেছো, এখন সব কিছু কত দ্রুত হচ্ছে?" },
				{ sp: c3, text: "হ্যাঁ, কেউই ভাবেনি এই মুহূর্তটা এমন মোড় নেবে!" },
			],
			[
				{ sp: c1, text: "এখনই আসল সময়, দেখো শেষ পর্যন্ত কী হয়!" },
				{ sp: c2, text: "সত্যিই দারুণ, পুরো দৃশ্যটাই অবিশ্বাস্য লাগছে!" },
			],
		]
		: [
			[
				{ sp: c1, text: "Hey look closely, something huge is about to happen right here!" },
				{ sp: c2, text: "Stay sharp, things are shifting faster than anyone expected!" },
			],
			[
				{ sp: c2, text: "Did you see how quickly everything just changed in this scene?" },
				{ sp: c3, text: "Yeah, nobody saw this turning point coming right now!" },
			],
			[
				{ sp: c1, text: "Watch right till the end, this is the moment we waited for!" },
				{ sp: c2, text: "Unbelievable, that finish tied the whole story together!" },
			],
		];

	const pair = templates[idx % templates.length];
	return pair.map((item) => ({
		speakerId: item.sp.speakerId,
		speakerName: item.sp.speakerName,
		gender: item.sp.gender,
		voice: item.sp.voice,
		pitch: item.sp.pitch,
		rateOffset: item.sp.rateOffset,
		isNarrator: false,
		text: item.text,
	}));
}

function buildSingleClipFallback(spec, idx, total, language, mode) {
	const isFirst = idx === 0;
	const isLast = idx === total - 1;
	let base = "";

	if (language === "bn") {
		const midBn = [
			`এরপরই দৃশ্যপট আরও রোমাঞ্চকর হয়ে ওঠে—লক্ষ্য করুন পরিস্থিতি কীভাবে বদলে যাচ্ছে।`,
			`ঠিক এই অংশে গতির পরিবর্তন ও নতুন মোড় পুরো ঘটনাকে অন্য উচ্চতায় নিয়ে যায়।`,
			`প্রতিটি পদক্ষেপেই এখন উত্তেজনা বাড়ছে, চোখ সরানো দায়!`,
		];
		if (mode === "short") {
			const shortBn = [
				`দেখুন এই মুহূর্তে কী অসাধারণ এক দৃশ্য ঘটে—যা শেষ পর্যন্ত না দেখলে বিশ্বাসই করবেন না!`,
				`এই কয়েক সেকেন্ডের ভেতরেই এমন এক চমক আছে যা পুরো দৃশ্য বদলে দেয়!`,
				`লক্ষ্য করুন ঠিক এখানেই কীভাবে সব হিসাব পাল্টে যায়!`,
			];
			base = shortBn[idx % shortBn.length];
		} else if (isFirst) {
			base = `ভিডিওর শুরুতেই লক্ষ্য করুন দারুণ এক মুহূর্ত! দৃশ্যটি সাধারণ মনে হলেও সামনে যা ঘটছে তা আপনাকে অবাক করবে।`;
		} else if (isLast) {
			base = `এবং ঠিক শেষ মুহূর্তে এসে পুরো ঘটনাটির চূড়ান্ত পরিণতি দেখা যায়, যা সত্যিই অসাধারণ একটি সমাপ্তি!`;
		} else {
			base = midBn[(idx - 1) % midBn.length];
		}
	} else {
		const midEn = [
			`Right after that moment, the action steps up even further as the scene shifts rapidly.`,
			`Here is where the momentum turns and changes the direction of the entire sequence.`,
			`Look at how every subtle movement builds directly toward the next big reveal!`,
		];
		if (mode === "short") {
			const shortEn = [
				`Watch closely what unfolds right here—every second builds up to an unforgettable payoff!`,
				`In just a few seconds, this exact moment shifts everything you thought would happen!`,
				`Keep your eyes right here because the turning point hits out of nowhere!`,
			];
			base = shortEn[idx % shortEn.length];
		} else if (isFirst) {
			base = `Right from the opening scene, something remarkable begins to unfold—watch closely as the momentum starts building.`;
		} else if (isLast) {
			base = `And finally, everything comes together in this dramatic conclusion that brings the whole story to a thrilling finish!`;
		} else {
			base = midEn[(idx - 1) % midEn.length];
		}
	}

	const words = base.split(/\s+/).filter(Boolean);
	if (words.length > spec.maxWords) {
		return words.slice(0, spec.maxWords).join(" ");
	}
	return base;
}
