import { unsubValid, optOut } from "../../../server/carts";

export const dynamic = "force-dynamic";
const page = (msg: string, status = 200) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>22° North</title><body style="font-family:Georgia,serif;background:#EFE6D3;color:#241C17;display:grid;place-items:center;min-height:100vh;margin:0"><p style="max-width:28rem;padding:24px;font-size:1.2rem;line-height:1.6">${msg}</p>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

export async function GET(req: Request) {
  const u = new URL(req.url), e = (u.searchParams.get("e") ?? "").toLowerCase(), t = u.searchParams.get("t") ?? "";
  if (!e || e.length > 120 || !unsubValid(e, t)) return page("This link is not valid.", 400);
  await optOut(e).catch(() => {});
  return page("Done. We will not send you cart reminders again. Order emails still reach you, as they should.");
}
