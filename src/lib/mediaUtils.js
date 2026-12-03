/**
 * Shared client helper for uploading multi-clip videos & images (and bottom media) cleanly.
 */

export function isVideoFilename(name = "", mime = "") {
	if (mime && mime.startsWith("video/")) return true;
	return /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(name);
}

export async function uploadSingleAsset(file) {
	const formData = new FormData();
	formData.append("file", file);
	const res = await fetch("/api/upload", { method: "POST", body: formData });
	const data = await res.json();
	if (!res.ok || !data.success) {
		throw new Error(data.error || `Upload failed for ${file.name}`);
	}
	const isVid = isVideoFilename(file.name, file.type);
	const dur = isVid ? (Number(data.metadata?.duration) || 10) : 4.0;
	return {
		id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
		filename: data.filename,
		url: data.url,
		title: file.name,
		type: isVid ? "video" : "image",
		duration: Number(dur.toFixed(2)),
		hasAudio: isVid ? Boolean(data.metadata?.hasAudio) : false,
	};
}

export async function uploadMultipleAssets(input) {
	const fileList = input instanceof File ? [input] : Array.from(input || []);
	const uploaded = [];
	for (const f of fileList) {
		if (!f) continue;
		const item = await uploadSingleAsset(f);
		uploaded.push(item);
	}
	return uploaded;
}

export function sumTimelineDuration(clips = []) {
	return clips.reduce((sum, c) => sum + Math.max(0.5, Number(c.duration) || 4), 0);
}

export function createOverlayLayerItem(asset) {
	return {
		id: `ov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
		filename: asset.filename,
		url: asset.url,
		type: asset.type || "image",
		title: asset.title || asset.filename,
		x: 50,
		y: 50,
		scale: 55,
		heightPct: null,
		fit: "contain",
		opacity: 100,
		mute: true,
	};
}
