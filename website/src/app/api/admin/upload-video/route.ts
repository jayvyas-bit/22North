import { requireAdmin } from "../../../../server/admin";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { planVideoUpload } from "../../../../server/video-upload";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

// Hands the admin's browser a one-time link to upload one product video straight to storage.
export async function POST(req: Request) {
  if (!(await requireAdmin(req, "products.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ error: "database_not_configured" }, { status: 503, headers: H });
  const body = await req.json().catch(() => null) as { type?: unknown; size?: unknown } | null;
  const plan = planVideoUpload(body?.type, body?.size);
  if (!plan.ok) return Response.json({ error: plan.error }, { status: plan.error === "too_large" ? 413 : 422, headers: H });
  const signed = await supabase().storage.from("product-images").createSignedUploadUrl(plan.path);
  if (signed.error || !signed.data) return Response.json({ error: "upload_failed" }, { status: 502, headers: H });
  return Response.json({ signedUrl: signed.data.signedUrl, url: supabase().storage.from("product-images").getPublicUrl(plan.path).data.publicUrl }, { headers: H });
}
