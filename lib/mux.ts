export interface MuxAssetSummary {
  id: string;
  status: string;
  playbackId: string | null;
  playbackUrl: string | null;
  duration: number | null;
}

function isUsableSecret(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return Boolean(trimmed && !trimmed.includes("your_") && !trimmed.includes("placeholder"));
}

export const isMuxConfigured = (): boolean => {
  return (
    isUsableSecret(process.env.MUX_TOKEN_ID) &&
    isUsableSecret(process.env.MUX_TOKEN_SECRET)
  );
};

function getMuxAuthHeader(): string {
  const token = Buffer.from(
    `${process.env.MUX_TOKEN_ID}:${process.env.MUX_TOKEN_SECRET}`
  ).toString("base64");
  return `Basic ${token}`;
}

export async function listMuxAssets(): Promise<MuxAssetSummary[] | null> {
  if (!isMuxConfigured()) return null;
  try {
    const res = await fetch("https://api.mux.com/video/v1/assets?limit=25", {
      headers: {
        Authorization: getMuxAuthHeader(),
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const payload = await res.json();
    const assets = Array.isArray(payload?.data) ? payload.data : [];
    return assets.map((asset: any) => {
      const playbackId = asset?.playback_ids?.[0]?.id || null;
      return {
        id: String(asset.id),
        status: String(asset.status || "ready"),
        playbackId,
        playbackUrl: playbackId ? `https://stream.mux.com/${playbackId}.m3u8` : null,
        duration: typeof asset.duration === "number" ? asset.duration : null,
      };
    });
  } catch {
    return null;
  }
}

export async function createMuxDirectUpload(
  corsOrigin = "*"
): Promise<{ uploadId: string; uploadUrl: string } | null> {
  if (!isMuxConfigured()) return null;
  try {
    const res = await fetch("https://api.mux.com/video/v1/uploads", {
      method: "POST",
      headers: {
        Authorization: getMuxAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        cors_origin: corsOrigin,
        new_asset_settings: {
          playback_policy: ["public"],
        },
      }),
    });
    if (!res.ok) return null;
    const payload = await res.json();
    if (!payload?.data?.id || !payload?.data?.url) return null;
    return {
      uploadId: String(payload.data.id),
      uploadUrl: String(payload.data.url),
    };
  } catch {
    return null;
  }
}
