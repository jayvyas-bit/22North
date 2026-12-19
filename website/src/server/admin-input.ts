/** Reads a JSON body with a size limit. Returns null for anything too big, empty or not JSON, so the route answers 422 instead of throwing. */
export async function readJson(req: Request, maxBytes = 4000): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) return null;
  try { const t = await req.text(); return t.length > maxBytes ? null : JSON.parse(t); } catch { return null; }
}
