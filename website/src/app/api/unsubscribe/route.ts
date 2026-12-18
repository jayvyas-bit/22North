import { unsubValid, optOut } from "../../../server/carts";

export const dynamic = "force-dynamic";
const page = (msg: string, status = 200) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>22° North</title><body style="font-family:Georgia,serif;background:#EFE6D3;color:#241C17;display:grid;place-items:center;min-height:100vh;margin:0"><p style="max-width:28rem;padding:24px;font-size:1.2rem;line-height:1.6">${msg}</p>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

const ok = (e: string, t: string) => !!e && e.length <= 120 && unsubValid(e, t);
// Opening the link only shows a button: mail scanners that pre-open links must not unsubscribe anyone by accident.
export async function GET(req: Request) {
  const u = new URL(req.url), e = (u.searchParams.get("e") ?? "").toLowerCase(), t = u.searchParams.get("t") ?? "";
  if (!ok(e, t)) return page("This link is not valid.", 400);
  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return page(`Stop cart reminders for ${esc(e)}?<br><br><form method="post"><input type="hidden" name="e" value="${esc(e)}"><input type="hidden" name="t" value="${esc(t)}"><button style="font:inherit;padding:.6rem 1.2rem;background:#241C17;color:#EFE6D3;border:0;cursor:pointer">Yes, stop them</button></form>`);
}
export async function POST(req: Request) {
  const u = new URL(req.url);
  let e = (u.searchParams.get("e") ?? "").toLowerCase(), t = u.searchParams.get("t") ?? "";
  if (!e) { const f = await req.formData().catch(() => null); e = String(f?.get("e") ?? "").toLowerCase(); t = String(f?.get("t") ?? ""); }
  if (!ok(e, t)) return page("This link is not valid.", 400);
  try { await optOut(e); } catch { return page("Something went wrong. Please try again, or write to us and we will do it for you.", 500); }
  return page("Done. We will not send you cart reminders again. Order emails still reach you, as they should.");
}
