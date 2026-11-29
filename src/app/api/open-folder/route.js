import { NextResponse } from "next/server";
import { exec } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export async function POST() {
	try {
		const studioDocsDir = path.join(os.homedir(), "Documents", "Studio");
		await fs.mkdir(studioDocsDir, { recursive: true });

		// Windows Explorer launch
		exec(`explorer.exe "${studioDocsDir}"`);

		return NextResponse.json({
			success: true,
			path: studioDocsDir,
			message: "Folder opened in Windows Explorer",
		});
	} catch (error) {
		console.error("Open folder error:", error);
		return NextResponse.json({ error: error.message }, { status: 500 });
	}
}
