import { spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

/**
 * Local Windows System.Speech offline voice synthesis fallback.
 * Reads speech text from a UTF-8 temp file to prevent ENAMETOOLONG on long scripts.
 */
export async function synthesizeSystemTTS({
	text,
	outputPath,
}) {
	const tempTextPath = path.join(
		os.tmpdir(),
		`sys_tts_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.txt`
	);
	await fs.promises.writeFile(tempTextPath, String(text || "").trim(), "utf-8");

	const cleanupTemp = async () => {
		try {
			await fs.promises.unlink(tempTextPath);
		} catch {}
	};

	return new Promise((resolve, reject) => {
		const safeTxt = tempTextPath.replace(/'/g, "''");
		const safeOut = outputPath.replace(/'/g, "''");
		const psScript = `Add-Type -AssemblyName System.Speech; $t = [System.IO.File]::ReadAllText('${safeTxt}', [System.Text.Encoding]::UTF8); $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SetOutputToWaveFile('${safeOut}'); $s.Speak($t); $s.Dispose()`;
		const encodedCmd = Buffer.from(psScript, "utf16le").toString("base64");
		const child = spawn(
			"powershell.exe",
			["-NoProfile", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encodedCmd],
			{ shell: false }
		);

		let stderr = "";
		child.stderr.on("data", (d) => {
			stderr += d.toString();
		});

		child.on("close", async (code) => {
			await cleanupTemp();
			if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
				resolve({
					success: true,
					provider: "system-tts",
					outputPath,
				});
			} else {
				reject(new Error(`System TTS failed: ${stderr || "Code " + code}`));
			}
		});

		child.on("error", async (err) => {
			await cleanupTemp();
			reject(err);
		});
	});
}
