import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";

const MIME_MAP = {
	".mp4": "video/mp4",
	".m4v": "video/mp4",
	".webm": "video/webm",
	".mov": "video/quicktime",
	".avi": "video/x-msvideo",
	".mkv": "video/x-matroska",
	".mp3": "audio/mpeg",
	".wav": "audio/wav",
	".ogg": "audio/ogg",
	".m4a": "audio/mp4",
	".aac": "audio/aac",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".png": "image/png",
	".webp": "image/webp",
};

/**
 * High-performance streaming handler for video/audio with full HTTP 206 Range support.
 * Works seamlessly in Next.js App Router in both dev and production modes.
 */
export function streamLocalFile(filePath, request) {
	if (!fs.existsSync(filePath)) {
		return new NextResponse("File Not Found", { status: 404 });
	}

	const stat = fs.statSync(filePath);
	if (!stat.isFile()) {
		return new NextResponse("Not a file", { status: 400 });
	}

	const fileSize = stat.size;
	const ext = path.extname(filePath).toLowerCase();
	const contentType = MIME_MAP[ext] || "application/octet-stream";

	const range = request.headers.get("range");

	if (range) {
		const parts = range.replace(/bytes=/, "").split("-");
		const start = Number.parseInt(parts[0], 10) || 0;
		const end = parts[1] ? Number.parseInt(parts[1], 10) : fileSize - 1;

		if (start >= fileSize || end >= fileSize || start > end) {
			return new NextResponse(null, {
				status: 416,
				headers: {
					"Content-Range": `bytes */${fileSize}`,
				},
			});
		}

		const chunkSize = end - start + 1;
		const fileStream = fs.createReadStream(filePath, { start, end });
		const webStream = Readable.toWeb(fileStream);

		return new NextResponse(webStream, {
			status: 206,
			headers: {
				"Content-Range": `bytes ${start}-${end}/${fileSize}`,
				"Accept-Ranges": "bytes",
				"Content-Length": chunkSize.toString(),
				"Content-Type": contentType,
				"Cache-Control": "public, max-age=3600, no-transform",
			},
		});
	}

	// Full content delivery
	const fileStream = fs.createReadStream(filePath);
	const webStream = Readable.toWeb(fileStream);

	return new NextResponse(webStream, {
		status: 200,
		headers: {
			"Content-Length": fileSize.toString(),
			"Content-Type": contentType,
			"Accept-Ranges": "bytes",
			"Cache-Control": "public, max-age=3600, no-transform",
		},
	});
}
