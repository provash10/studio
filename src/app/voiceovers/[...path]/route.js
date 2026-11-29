import path from "node:path";
import { streamLocalFile } from "@/lib/mediaStream";
import { NextResponse } from "next/server";

export async function GET(request, { params }) {
	try {
		const resolvedParams = await params;
		const rawPath = resolvedParams?.path;
		const segments = Array.isArray(rawPath) ? rawPath : [rawPath];
		const subPath = segments.map((s) => decodeURIComponent(s)).join(path.sep);

		const baseDir = path.join(process.cwd(), "public", "voiceovers");
		const fullPath = path.resolve(baseDir, subPath);

		// Security: prevent directory traversal
		if (!fullPath.startsWith(path.resolve(baseDir))) {
			return new NextResponse("Access Denied", { status: 403 });
		}

		return streamLocalFile(fullPath, request);
	} catch (err) {
		console.error("Stream voiceovers error:", err);
		return new NextResponse("Server Error", { status: 500 });
	}
}
