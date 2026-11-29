import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import os from "node:os";

const execFileAsync = promisify(execFile);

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
export async function extractKeyFrames(videoPath, customFrameCount = null, trimStart = 0, trimEnd = null, cliffhangerHook = null) {
	const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "studio-frames-"));
	const frames = [];
	let duration = 36.0; // default fallback

	try {
		// 1. Get video duration using ffprobe
		try {
			const { stdout } = await execFileAsync("ffprobe", [
				"-v", "error",
				"-show_entries", "format=duration",
				"-of", "default=noprint_wrappers=1:nokey=1",
				videoPath,
			]);
			const parsed = parseFloat(stdout.trim());
			if (!isNaN(parsed) && parsed > 0) {
				duration = parsed;
			}
		} catch (probeErr) {
			console.warn("ffprobe duration check failed, using fallback duration:", probeErr.message);
		}

		const startTime = Math.max(0, Number(trimStart) || 0);
		const endTime = (trimEnd && Number(trimEnd) > startTime) ? Math.min(duration, Number(trimEnd)) : duration;
		const effectiveWindow = Math.max(2, endTime - startTime);

		// 2. Pick frame count dynamically based on effective window
		let frameCount = customFrameCount;
		if (!frameCount) {
			if (effectiveWindow < 25) frameCount = 5;
			else if (effectiveWindow < 60) frameCount = 7;
			else if (effectiveWindow < 120) frameCount = 9;
			else frameCount = 12;
		}

		// 3. Pick timestamps evenly across the active video window
		const timestamps = [];
		// If Action Cliffhanger Hook is enabled, prepend the peak teaser stunt frame as Frame 0
		if (cliffhangerHook && cliffhangerHook.enabled) {
			const hookMid = ((Number(cliffhangerHook.start) || 40.5) + (Number(cliffhangerHook.end) || 43.0)) / 2;
			timestamps.push(Math.min(duration - 0.5, Math.max(0.5, hookMid)));
		}

		for (let i = 1; i <= frameCount; i++) {
			const ratio = i / (frameCount + 1);
			timestamps.push(startTime + effectiveWindow * ratio);
		}

		// 4. Extract frames using FFmpeg
		for (let idx = 0; idx < timestamps.length; idx++) {
			const ts = timestamps[idx];
			const framePath = path.join(tempDir, `frame_${idx}.jpg`);

			try {
				await execFileAsync("ffmpeg", [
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
	const wordsPerSec = language === "bn" ? 1.6 : 2.2;
	const availableSec = Math.max(3, (Number(duration) || 30) - 1.5);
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
	language = "en",
	apiKey,
	provider = "gemini",
	videoTitle = "",
	fallbackPrompt = "",
	videoType = "shorts",
}) {
	// 1. Extract chronological visual frames across the video and probe exact duration
	let probedDuration = 36.0;
	let frames = [];
	try {
		const extraction = await extractKeyFrames(videoPath, null, trimStart, trimEnd, cliffhangerHook);
		probedDuration = extraction.duration;
		frames = extraction.frames;
	} catch (err) {
		console.warn("Keyframe extraction note:", err.message);
	}

	const isHookActive = Boolean(cliffhangerHook && cliffhangerHook.enabled);
	const hookDuration = isHookActive ? Math.max(0.5, (Number(cliffhangerHook.end) || 3.0) - (Number(cliffhangerHook.start) || 0)) : 0;

	const startTime = Math.max(0, Number(trimStart) || 0);
	const endTime = (trimEnd && Number(trimEnd) > startTime) ? Math.min(probedDuration, Number(trimEnd)) : probedDuration;
	const activeWindow = Math.max(2, endTime - startTime);
	const speedFactor = Math.max(0.5, Math.min(2.0, Number(videoSpeed) || 1.0));
	const effectiveDuration = Math.round((hookDuration + activeWindow) / speedFactor);

	// Audio-to-video timing calculation:
	// In Bangla, words are longer (1.6 wps). In English, natural speech is 2.2 wps.
	const wordsPerSec = language === "bn" ? 1.6 : 2.2;
	const availableSpeechSec = Math.max(3, effectiveDuration - 1.5);
	const targetWords = Math.max(6, Math.round(availableSpeechSec * wordsPerSec));
	const minWords = Math.max(4, Math.round(availableSpeechSec * (wordsPerSec * 0.85)));
	const maxWords = Math.max(8, Math.round(availableSpeechSec * (wordsPerSec * 1.05)));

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

							// If still short, append high-retention outro expansion
							if (words.length < minWords) {
								const extra = language === "bn"
									? " এই যাত্রার প্রতিটি দৃশ্যই অসাধারণ সব মুহূর্ত উপহার দিয়েছে। শেষ পর্যন্ত এই অসাধারণ সফরটি দেখার মতো এক চমৎকার অভিজ্ঞতা ছিল!"
									: " Every single moment of this incredible journey was packed with intrigue. Thank you for watching all the way through to the very end!";
								text = `${text} ${extra}`.trim();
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
