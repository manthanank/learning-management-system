import { NextResponse } from "next/server";
import {
  createMuxDirectUpload,
  isMuxConfigured,
  listMuxAssets,
  MuxAssetSummary,
} from "@/lib/mux";

const FALLBACK_ASSETS: MuxAssetSummary[] = [
  {
    id: "mux_94821a0",
    status: "ready",
    playbackId: "demo-hls-4k-stream",
    playbackUrl: "https://stream.mux.com/demo-hls-4k-stream.m3u8",
    duration: 1320,
  },
];

export async function GET() {
  const configured = isMuxConfigured();
  const liveAssets = configured ? await listMuxAssets() : null;

  return NextResponse.json({
    success: true,
    mode: liveAssets ? "mux" : "simulation",
    configured,
    assets: liveAssets || FALLBACK_ASSETS,
    syncedAt: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const corsOrigin =
      typeof body.corsOrigin === "string" && body.corsOrigin.trim()
        ? body.corsOrigin.trim()
        : process.env.NEXT_PUBLIC_SITE_URL || "*";

    if (isMuxConfigured()) {
      const upload = await createMuxDirectUpload(corsOrigin);
      if (upload) {
        return NextResponse.json({
          success: true,
          mode: "mux",
          uploadId: upload.uploadId,
          uploadUrl: upload.uploadUrl,
        });
      }
    }

    const simId = `mux_upl_${Date.now()}`;
    return NextResponse.json({
      success: true,
      mode: "simulation",
      uploadId: simId,
      uploadUrl: null,
      playbackId: `sim_${Date.now()}`,
    });
  } catch {
    return NextResponse.json({ error: "Failed to create Mux upload session" }, { status: 500 });
  }
}
