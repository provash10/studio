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
			imageFilename = "divine_jesus_aura.jpg",
			bannerText = "ONE LIKE ❤️",
			bannerColor = "#E11D48",
			textColor = "#FFFFFF",
			blinkInterval = 0.70,
			bannerHeight = 160,
			fontSize = 64,
			fps = 12,
			animationMode = "bg_rainbow_sparks", // 'bg_rainbow_sparks' (default), 'bg_divine_rays', 'bg_celestial_beams', 'bg_shake', 'full_blink'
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
			path.join(communityDir, "divine_jesus_aura.jpg"),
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

		const scriptPath = path.join(process.cwd(), "src", "scripts", "generate_rays.py");

		// Run Python Generator Script
		const pythonArgs = [
			scriptPath,
			"--image", inputImagePath,
			"--output", outputGifPath,
			"--banner_text", bannerText || "ONE LIKE ❤️",
			"--banner_color", bannerColor || "#E11D48",
			"--text_color", textColor || "#FFFFFF",
			"--banner_height", String(bannerHeight || 160),
			"--font_size", String(fontSize || 64),
			"--interval", String(blinkInterval || 0.70),
			"--fps", String(fps || 12),
			"--mode", animationMode || "bg_rainbow_sparks",
		];

		console.log("Generating Community Rays GIF with python:", pythonArgs.join(" "));

		await new Promise((resolve, reject) => {
			const proc = spawn("python", pythonArgs);
			let stderrLog = "";
			proc.stderr.on("data", (chunk) => {
				stderrLog += chunk.toString();
			});
			proc.on("close", (code) => {
				if (code === 0) {
					resolve();
				} else {
					console.error("Python GIF Generation Error:", stderrLog);
					reject(new Error(`Python generator exited with code ${code}: ${stderrLog}`));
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
		console.error("Community GIF Route Error:", err);
		return NextResponse.json({ error: err.message }, { status: 500 });
	}
}
