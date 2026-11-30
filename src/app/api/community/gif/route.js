import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import fsSync from "fs";
import os from "os";
import { spawn } from "child_process";

export async function POST(req) {
	try {
		const data = await req.json();
		const {
			imageFilename = "sample_jesus.jpg",
			bannerText = "ONE LIKE ❤️",
			bannerColor = "#E11D48",
			textColor = "#FFFFFF",
			blinkInterval = 0.4,
			bannerHeight = 160,
			fontSize = 64,
			fps = 15,
		} = data;

		const processedDir = path.join(process.cwd(), "public", "processed");
		const uploadsDir = path.join(process.cwd(), "public", "uploads");
		const communityDir = path.join(process.cwd(), "public", "community");
		const studioDocsDir = path.join(os.homedir(), "Documents", "Studio");

		await fs.mkdir(processedDir, { recursive: true });
		await fs.mkdir(studioDocsDir, { recursive: true });

		// Locate input image
		let inputImagePath = null;
		const possiblePaths = [
			path.join(communityDir, path.basename(imageFilename)),
			path.join(uploadsDir, path.basename(imageFilename)),
			imageFilename,
			path.join(communityDir, "sample_jesus.jpg"),
		];

		for (const p of possiblePaths) {
			if (fsSync.existsSync(p)) {
				inputImagePath = p;
				break;
			}
		}

		if (!inputImagePath) {
			return NextResponse.json(
				{ error: "Image file not found. Please upload or select an image." },
				{ status: 400 }
			);
		}

		// Calculate sequential number for Documents/Studio
		const existingFiles = await fs.readdir(studioDocsDir).catch(() => []);
		let nextNumber = 1;
		for (const f of existingFiles) {
			const match = f.match(/^(\d+)\./);
			if (match) {
				const num = Number.parseInt(match[1], 10);
				if (num >= nextNumber) nextNumber = num + 1;
			}
		}

		const cleanTextTag = (bannerText || "Community_Post")
			.replace(/[^a-zA-Z0-9_-]/g, "_")
			.substring(0, 30);
		const outFileName = `${nextNumber}. Community_${cleanTextTag}.gif`;
		const outputGifPath = path.join(processedDir, outFileName);
		const localDocPath = path.join(studioDocsDir, outFileName);

		// Clamp interval and dimensions
		const safeInterval = Math.max(0.15, Math.min(2.0, Number(blinkInterval) || 0.4));
		const safeFps = Math.max(10, Math.min(25, Number(fps) || 15));
		const safeBannerHeight = Math.max(100, Math.min(250, Number(bannerHeight) || 160));
		const imageHeight = 1080 - safeBannerHeight;
		const safeFontSize = Math.max(36, Math.min(90, Number(fontSize) || 64));

		// Normalize hex colors for FFmpeg color filter (e.g. #E11D48 -> 0xE11D48)
		const cleanBannerColor = (bannerColor || "#E11D48").replace("#", "0x");
		const cleanTextColor = (textColor || "#FFFFFF").replace("#", "");

		// Safe text escaping for FFmpeg drawtext
		const safeText = String(bannerText || "ONE LIKE ❤️")
			.replace(/\\/g, "\\\\")
			.replace(/'/g, "'\\''")
			.replace(/:/g, "\\:")
			.replace(/%/g, "\\%");

		// Pick font file with emoji support (Segoe UI Emoji) or fallback Arial Bold
		let fontFilePath = "C\\:/Windows/Fonts/seguiemj.ttf";
		if (!fsSync.existsSync("C:/Windows/Fonts/seguiemj.ttf")) {
			fontFilePath = "C\\:/Windows/Fonts/arialbd.ttf";
		}

		const ffmpegFilter = [
			`[0:v]scale=1080:${imageHeight}:force_original_aspect_ratio=decrease,pad=1080:${imageHeight}:(ow-iw)/2:(oh-ih)/2:color=black,fps=${safeFps},setsar=1[vimg]`,
			`color=c=${cleanBannerColor}:s=1080x${safeBannerHeight}:d=${safeInterval}:r=${safeFps},drawtext=fontfile='${fontFilePath}':text='${safeText}':fontcolor=${cleanTextColor}:fontsize=${safeFontSize}:x='(w-text_w)/2':y='(h-text_h)/2'[vbanner]`,
			`[vbanner][vimg]vstack=inputs=2[vframe]`,
			`[1:v]fps=${safeFps},setsar=1[vblack]`,
			`[vframe][vblack]concat=n=2:v=1:a=0,split[v1][v2]`,
			`[v1]palettegen=stats_mode=full[pal]`,
			`[v2][pal]paletteuse=dither=bayer:bayer_scale=3[vgif]`,
		].join(";");

		const ffmpegArgs = [
			"-loop", "1",
			"-t", String(safeInterval),
			"-i", inputImagePath,
			"-f", "lavfi",
			"-i", `color=c=black:s=1080x1080:d=${safeInterval}:r=${safeFps}`,
			"-filter_complex", ffmpegFilter,
			"-map", "[vgif]",
			"-loop", "0",
			"-y",
			outputGifPath,
		];

		console.log("Running Community GIF FFmpeg command:", ffmpegArgs.join(" "));

		await new Promise((resolve, reject) => {
			const proc = spawn("ffmpeg", ffmpegArgs);
			let stderrLog = "";
			proc.stderr.on("data", (chunk) => {
				stderrLog += chunk.toString();
			});
			proc.on("close", (code) => {
				if (code === 0) {
					resolve();
				} else {
					console.error("FFmpeg GIF Error:", stderrLog);
					reject(new Error(`FFmpeg exited with code ${code}`));
				}
			});
		});

		// Copy to Documents/Studio folder
		try {
			await fs.copyFile(outputGifPath, localDocPath);
		} catch (copyErr) {
			console.warn("Could not copy GIF to Documents/Studio:", copyErr.message);
		}

		const fileStats = await fs.stat(outputGifPath).catch(() => ({ size: 0 }));

		return NextResponse.json({
			success: true,
			url: `/processed/${outFileName}`,
			filename: outFileName,
			localDocPath,
			sizeBytes: fileStats.size,
			sizeKb: Math.round(fileStats.size / 1024),
		});
	} catch (err) {
		console.error("Community GIF generation API error:", err);
		return NextResponse.json(
			{ error: err.message || "Failed to generate Community GIF" },
			{ status: 500 }
		);
	}
}
