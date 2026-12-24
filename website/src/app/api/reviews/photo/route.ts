import { allow, tooMany } from "../../../../server/ratelimit";
import { reviewTokenValid } from "../../../../server/reviews";
import { orders } from "../../../../server/orders";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const MAX = 4 * 1024 * 1024;

// What the bytes really are, so a renamed file cannot slip through.
function kind(b: Uint8Array): { ext: string; type: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", type: "image/png" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ext: "webp", type: "image/webp" };
  return null;
}

// A buyer's photo for their review. The signed link from the delivery email proves they own the order; nothing is shown until the owner approves the review.
export async function POST(req: Request) {
  if (!(await allow(req, "review-photo", 20, 3600))) return tooMany();
  if (!supabaseConfigured()) return Response.json({ error: "unavailable" }, { status: 503, headers: H });
  const form = await req.formData().catch(() => null);
  const order = String(form?.get("order") ?? ""), token = String(form?.get("token") ?? ""), file = form?.get("file");
  if (!/^22N-[0-9A-F]{8}$/.test(order) || !reviewTokenValid(order, token)) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "review-photo-order", 6, 86400, order))) return tooMany(); // a buyer needs a few photos, not hundreds
  const o = await orders.get(order); // only a real, shipped order may upload
  if (!o || !["delivered", "shipped"].includes(o.status)) return Response.json({ error: "not_bought" }, { status: 403, headers: H });
  if (!(file instanceof File)) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (file.size > MAX) return Response.json({ error: "too_large" }, { status: 413, headers: H });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const k = kind(bytes);
  if (!k) return Response.json({ error: "not_an_image" }, { status: 415, headers: H });
  const path = `reviews/${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${k.ext}`;
  const up = await supabase().storage.from("product-images").upload(path, bytes, { contentType: k.type, cacheControl: "31536000", upsert: false });
  if (up.error) return Response.json({ error: "upload_failed" }, { status: 502, headers: H });
  return Response.json({ url: supabase().storage.from("product-images").getPublicUrl(path).data.publicUrl }, { headers: H });
}
