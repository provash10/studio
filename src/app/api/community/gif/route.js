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
			imageFilename = "overlay_sacred_crown.mp4",
			bannerText = "ONE LIKE ❤️",
			bannerColor = "#E11D48",
			textColor = "#FFFFFF",
			blinkInterval = 0.70,
			bannerHeight = 160,
			fontSize = 64,
			fps = 12,
			animationMode = "video_preset",
		} = data;

		const processedDir = path.join(process.cwd(), "public", "processed");
		const uploadsDir = path.join(process.cwd(), "public", "uploads");
		const communityDir = path.join(process.cwd(), "public", "community");
		const overlaysDir = path.join(process.cwd(), "public", "community", "overlays");
		const studioDocsDir = path.join(os.homedir(), "Documents", "Studio");

		await fs.mkdir(processedDir, { recursive: true });
		await fs.mkdir(studioDocsDir, { recursive: true });

		// Locate input file (can be video or image)
		const baseName = path.basename(imageFilename);
		let inputFilePath = null;
		const possiblePaths = [
			path.join(overlaysDir, baseName),
			path.join(communityDir, baseName),
			path.join(uploadsDir, baseName),
			imageFilename,
			path.join(overlaysDir, "overlay_sacred_crown.mp4"),
			path.join(communityDir, "divine_jesus_aura.jpg"),
			path.join(communityDir, "sample_jesus.jpg"),
		];

		for (const p of possiblePaths) {
			if (fsSync.existsSync(p)) {
				inputFilePath = p;
				break;
			}
		}

		if (!inputFilePath) {
			return NextResponse.json(
				{ error: "Media file not found. Please upload or select a media clip." },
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

		const isVideoInput = inputFilePath.toLowerCase().endsWith(".mp4") || inputFilePath.toLowerCase().endsWith(".mov");
		const safeBannerHeight = Math.max(100, Math.min(250, Number(bannerHeight) || 160));
		const imageHeight = 1080 - safeBannerHeight;
		const safeFps = Math.max(8, Math.min(20, Number(fps) || 12));
		const safeFontSize = Math.max(36, Math.min(90, Number(fontSize) || 64));
		const durationSec = Math.max(1.0, Math.min(3.0, (Number(blinkInterval) || 0.70) * 2));

		const cleanBannerColor = (bannerColor || "#E11D48").replace("#", "0x");
		const cleanTextColor = (textColor || "#FFFFFF").replace("#", "");
		const safeText = String(bannerText || "ONE LIKE ❤️")
			.replace(/\\/g, "\\\\")
			.replace(/'/g, "'\\''")
			.replace(/:/g, "\\:")
			.replace(/%/g, "\\%");

		let fontFilePath = "C\\:/Windows/Fonts/seguiemj.ttf";
		if (!fsSync.existsSync("C:/Windows/Fonts/seguiemj.ttf")) {
			fontFilePath = "C\\:/Windows/Fonts/arialbd.ttf";
		}

		if (isVideoInput) {
			// Video Input: Crop 1:1, add banner on top, export GIF
			const filter = [
				`[0:v]scale=1080:${imageHeight}:force_original_aspect_ratio=increase,crop=1080:${imageHeight},fps=${safeFps},setsar=1[vvideo]`,
				`color=c=${cleanBannerColor}:s=1080x${safeBannerHeight}:d=${durationSec}:r=${safeFps},drawtext=fontfile='${fontFilePath}':text='${safeText}':fontcolor=${cleanTextColor}:fontsize=${safeFontSize}:x='(w-text_w)/2':y='(h-text_h)/2'[vbanner]`,
				`[vbanner][vvideo]vstack=inputs=2,split[v1][v2]`,
				`[v1]palettegen=max_colors=128:stats_mode=diff[pal]`,
				`[v2][pal]paletteuse=dither=bayer:bayer_scale=3[vgif]`,
			].join(";");

			const ffmpegArgs = [
				"-ss", "0.5",
				"-t", String(durationSec),
				"-i", inputFilePath,
				"-filter_complex", filter,
				"-map", "[vgif]",
				"-loop", "0",
				"-y", outputGifPath,
			];

			console.log("Running Video Community GIF FFmpeg:", ffmpegArgs.join(" "));

			await new Promise((resolve, reject) => {
				const proc = spawn("ffmpeg", ffmpegArgs);
				let stderrLog = "";
				proc.stderr.on("data", (chunk) => {
					stderrLog += chunk.toString();
				});
				proc.on("close", (code) => {
					if (code === 0) resolve();
					else reject(new Error(`FFmpeg exited with code ${code}: ${stderrLog}`));
				});
			});
		} else {
			// Image Input: Use Python Rays Generator
			const scriptPath = path.join(process.cwd(), "src", "scripts", "generate_rays.py");
			const pythonArgs = [
				scriptPath,
				"--image", inputFilePath,
				"--output", outputGifPath,
				"--banner_text", bannerText || "ONE LIKE ❤️",
				"--banner_color", bannerColor || "#E11D48",
				"--text_color", textColor || "#FFFFFF",
				"--banner_height", String(bannerHeight || 160),
				"--font_size", String(fontSize || 64),
				"--interval", String(blinkInterval || 0.70),
				"--fps", String(safeFps),
				"--mode", animationMode || "bg_rainbow_sparks",
			];

			console.log("Running Python Image Rays GIF:", pythonArgs.join(" "));

			await new Promise((resolve, reject) => {
				const proc = spawn("python", pythonArgs);
				let stderrLog = "";
				proc.stderr.on("data", (chunk) => {
					stderrLog += chunk.toString();
				});
				proc.on("close", (code) => {
					if (code === 0) resolve();
					else reject(new Error(`Python generator exited with code ${code}: ${stderrLog}`));
				});
			});
		}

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
		console.error("Community GIF Route Error:", err);
		return NextResponse.json({ error: err.message }, { status: 500 });
	}
}
