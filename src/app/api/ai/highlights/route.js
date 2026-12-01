import { NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs";
import { detectVideoHighlights, getGeminiApiKey } from "@/services/ai/videoVision";

export async function POST(request) {
	try {
		const {
			filename,
			targetMode = "long",
			videoTitle = "",
			apiKey = "",
		} = await request.json();

		if (!filename) {
			return NextResponse.json({ error: "No video filename provided" }, { status: 400 });
		}

		const videoPath = path.join(process.cwd(), "public", "uploads", path.basename(filename));
		if (!fs.existsSync(videoPath)) {
			return NextResponse.json({ error: "Uploaded video file not found" }, { status: 404 });
		}

		const result = await detectVideoHighlights({
			videoPath,
			targetMode: targetMode === "short" ? "short" : "long",
			apiKey: apiKey || getGeminiApiKey(),
			videoTitle,
		});

		return NextResponse.json(result);
	} catch (error) {
		console.error("Highlight detection error:", error);
		return NextResponse.json(
			{ error: error.message || "Failed to detect important parts" },
			{ status: 500 }
		);
	}
}
