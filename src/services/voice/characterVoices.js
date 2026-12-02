/**
 * Dynamic Multi-Character Neural Voice Allocator
 * Assigns distinct Microsoft Edge-TTS voices + pitch/rate profiles to any number
 * of speaking characters detected in a video, plus an optional narrator fallback.
 */

const VOICE_POOLS = {
	bn: {
		male: [
			{ voice: "bn-BD-PradeepNeural", pitch: "+0Hz", rateOffset: 0.0, tag: "Bangla Male 1" },
			{ voice: "bn-IN-BashkarNeural", pitch: "-6Hz", rateOffset: -0.02, tag: "Bangla Male 2" },
			{ voice: "bn-BD-PradeepNeural", pitch: "+14Hz", rateOffset: 0.04, tag: "Bangla Male Young" },
			{ voice: "bn-IN-BashkarNeural", pitch: "-16Hz", rateOffset: -0.04, tag: "Bangla Male Deep" },
			{ voice: "bn-BD-PradeepNeural", pitch: "-12Hz", rateOffset: 0.0, tag: "Bangla Male 3" },
			{ voice: "bn-IN-BashkarNeural", pitch: "+12Hz", rateOffset: 0.03, tag: "Bangla Male 4" },
		],
		female: [
			{ voice: "bn-BD-NabanitaNeural", pitch: "+0Hz", rateOffset: 0.0, tag: "Bangla Female 1" },
			{ voice: "bn-IN-TanishaaNeural", pitch: "+4Hz", rateOffset: 0.02, tag: "Bangla Female 2" },
			{ voice: "bn-BD-NabanitaNeural", pitch: "+16Hz", rateOffset: 0.05, tag: "Bangla Female Young" },
			{ voice: "bn-IN-TanishaaNeural", pitch: "-10Hz", rateOffset: -0.03, tag: "Bangla Female Mature" },
			{ voice: "bn-BD-NabanitaNeural", pitch: "-12Hz", rateOffset: -0.02, tag: "Bangla Female 3" },
			{ voice: "bn-IN-TanishaaNeural", pitch: "+16Hz", rateOffset: 0.04, tag: "Bangla Female 4" },
		],
	},
	en: {
		male: [
			{ voice: "en-US-ChristopherNeural", pitch: "+0Hz", rateOffset: 0.0, tag: "English Male 1" },
			{ voice: "en-US-BrianNeural", pitch: "+0Hz", rateOffset: 0.02, tag: "English Male 2" },
			{ voice: "en-US-GuyNeural", pitch: "-6Hz", rateOffset: -0.02, tag: "English Male Deep" },
			{ voice: "en-GB-RyanNeural", pitch: "+4Hz", rateOffset: 0.0, tag: "English UK Male" },
			{ voice: "en-US-EricNeural", pitch: "+8Hz", rateOffset: 0.03, tag: "English Male Young" },
			{ voice: "en-US-SteffanNeural", pitch: "-10Hz", rateOffset: -0.02, tag: "English Male 5" },
		],
		female: [
			{ voice: "en-US-JennyNeural", pitch: "+0Hz", rateOffset: 0.0, tag: "English Female 1" },
			{ voice: "en-US-AriaNeural", pitch: "+0Hz", rateOffset: 0.02, tag: "English Female 2" },
			{ voice: "en-US-AvaNeural", pitch: "+4Hz", rateOffset: 0.0, tag: "English Female Warm" },
			{ voice: "en-US-EmmaNeural", pitch: "+6Hz", rateOffset: 0.03, tag: "English Female Cheerful" },
			{ voice: "en-US-AnaNeural", pitch: "+10Hz", rateOffset: 0.04, tag: "English Young/Kid" },
			{ voice: "en-GB-SoniaNeural", pitch: "-6Hz", rateOffset: -0.02, tag: "English UK Female" },
		],
	},
};

function adjustPitchByAgeTone(basePitch, ageTone) {
	const m = String(basePitch || "+0Hz").match(/^([+-]?\d+)/);
	const current = m ? Number.parseInt(m[1], 10) : 0;
	let delta = 0;
	if (ageTone === "child") delta = 18;
	else if (ageTone === "young") delta = 6;
	else if (ageTone === "elder") delta = -12;
	const next = Math.max(-35, Math.min(35, current + delta));
	return next >= 0 ? `+${next}Hz` : `${next}Hz`;
}

/**
 * Resolves a distinct voice profile for every speaker ID in `characters` or `lines`.
 * Ensures speaker consistency across all clips of a video.
 */
export function buildCharacterVoiceMap({
	characters = [],
	language = "en",
	narratorVoice = "",
}) {
	const langKey = language === "bn" ? "bn" : "en";
	const pool = VOICE_POOLS[langKey];
	const map = new Map();

	const defaultNarrator =
		narratorVoice && narratorVoice.includes("Neural")
			? narratorVoice
			: langKey === "bn"
				? "bn-BD-PradeepNeural"
				: "en-US-ChristopherNeural";

	map.set("narrator", {
		speakerId: "narrator",
		speakerName: langKey === "bn" ? "ন্যারেটর" : "Narrator",
		gender: "narrator",
		voice: defaultNarrator,
		pitch: "+0Hz",
		rateOffset: 0,
		isNarrator: true,
	});

	let maleIdx = 0;
	let femaleIdx = 0;

	for (const rawChar of characters) {
		if (!rawChar) continue;
		const id = String(rawChar.id || rawChar.speakerId || "").trim();
		if (!id || id === "narrator" || map.has(id)) continue;

		const genderRaw = String(rawChar.gender || "").toLowerCase();
		const isFemale =
			genderRaw.includes("female") ||
			genderRaw.includes("woman") ||
			genderRaw.includes("girl") ||
			genderRaw.includes("মেয়ে") ||
			genderRaw.includes("নারী") ||
			rawChar.ageTone === "child";

		const ageTone = String(rawChar.ageTone || "adult").toLowerCase();
		const targetPool = isFemale ? pool.female : pool.male;
		const usedCount = isFemale ? femaleIdx++ : maleIdx++;
		const slot = targetPool[usedCount % targetPool.length];
		const loopWrap = Math.floor(usedCount / targetPool.length);

		let pitch = adjustPitchByAgeTone(slot.pitch, ageTone);
		if (loopWrap > 0) {
			const cur = Number.parseInt(pitch, 10) || 0;
			const shifted = Math.max(-35, Math.min(35, cur + (loopWrap % 2 === 0 ? 10 : -10)));
			pitch = shifted >= 0 ? `+${shifted}Hz` : `${shifted}Hz`;
		}

		map.set(id, {
			speakerId: id,
			speakerName: rawChar.name || rawChar.speakerName || id,
			gender: isFemale ? "female" : "male",
			ageTone,
			voice: rawChar.voice || slot.voice,
			pitch: rawChar.pitch || pitch,
			rateOffset: Number(slot.rateOffset) || 0,
			isNarrator: false,
		});
	}

	return map;
}

export function resolveVoiceForSpeaker(voiceMap, line, language = "en", narratorVoice = "") {
	const id = String(line?.speakerId || "narrator").trim();
	if (voiceMap && voiceMap.has(id)) {
		return voiceMap.get(id);
	}
	// If an unseen speakerId appears dynamically, allocate deterministically from pool
	if (id && id !== "narrator" && voiceMap) {
		const updated = buildCharacterVoiceMap({
			characters: [{ id, name: line?.speakerName || id, gender: line?.gender || "male", ageTone: line?.ageTone || "adult" }],
			language,
			narratorVoice,
		});
		const created = updated.get(id);
		if (created) {
			voiceMap.set(id, created);
			return created;
		}
	}
	return voiceMap?.get("narrator") || {
		speakerId: "narrator",
		speakerName: language === "bn" ? "ন্যারেটর" : "Narrator",
		gender: "narrator",
		voice: narratorVoice || (language === "bn" ? "bn-BD-PradeepNeural" : "en-US-ChristopherNeural"),
		pitch: "+0Hz",
		rateOffset: 0,
		isNarrator: true,
	};
}
