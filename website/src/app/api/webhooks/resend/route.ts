import { verifySvix } from "../../../../server/svix";
import { optOut } from "../../../../server/carts";

export const dynamic = "force-dynamic";

// Resend -> us. A hard bounce or a spam complaint means that address must not get marketing email again; keep sending and the sender's name suffers.
// Order emails are unaffected (they are not marketing). Set RESEND_WEBHOOK_SECRET to the signing secret from the Resend dashboard.
export async function POST(req: Request) {
  const raw = await req.text();
  const ok = verifySvix(raw, { id: req.headers.get("svix-id"), ts: req.headers.get("svix-timestamp"), sig: req.headers.get("svix-signature") }, process.env.RESEND_WEBHOOK_SECRET ?? "");
  if (!ok) return new Response("bad signature", { status: 400 });
  let ev: { type?: string; data?: { to?: string[]; bounce?: { type?: string } } } = {};
  try { ev = JSON.parse(raw); } catch { return new Response("bad body", { status: 400 }); }
  const hard = ev.type === "email.bounced" && (ev.data?.bounce?.type ?? "").toLowerCase() !== "transient";
  if (hard || ev.type === "email.complained") {
    for (const to of ev.data?.to ?? []) {
      const e = String(to).trim().toLowerCase();
      if (e && e.length <= 120) { try { await optOut(e); } catch (err) { console.error("resend webhook optOut failed", err); return new Response("retry", { status: 500 }); } }
    }
  }
  return new Response("ok");
}
