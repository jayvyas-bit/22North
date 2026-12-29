// Product gallery videos go from the browser straight to storage on a one-time signed link, because a video is bigger than the 4.5 MB a serverless request body can carry.
export const VIDEO_MAX_BYTES = 15 * 1024 * 1024;
const TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };

/** Checks what the admin says they are about to upload. The storage path is made here, never taken from the client. */
export function planVideoUpload(type: unknown, size: unknown, id: string = crypto.randomUUID().slice(0, 12)): { ok: true; path: string } | { ok: false; error: "bad_type" | "bad_size" | "too_large" } {
  const ext = typeof type === "string" ? TYPES[type] : undefined;
  if (!ext) return { ok: false, error: "bad_type" };
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) return { ok: false, error: "bad_size" };
  if (size > VIDEO_MAX_BYTES) return { ok: false, error: "too_large" };
  return { ok: true, path: `videos/${Date.now().toString(36)}-${id.replace(/[^a-z0-9]/gi, "").slice(0, 12)}.${ext}` };
}
