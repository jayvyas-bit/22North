import "server-only";
import { supabase, supabaseConfigured } from "./supabase";
import { sendEmail } from "./email";
import { report } from "./errors";
import { lowStockAt } from "./order-flow";

const AT = () => lowStockAt(); // same line the admin screens use (LOW_STOCK_AT, default 5)

/** After an order takes stock: if any tracked item just dropped to the low mark (or sold out), tell the owner once.
 *  "Once" needs no stored state: it only fires when this order is the one that carried the count across the line. */
export async function alertLowStock(orderId: string) {
  try {
    const to = process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
    if (!to || !supabaseConfigured()) return;
    const lines = (await supabase().from("order_lines").select("line_key,name,option,qty").eq("order_id", orderId)).data ?? [];
    if (!lines.length) return;
    const inv = (await supabase().from("inventory").select("line_key,on_hand").in("line_key", lines.map((l) => l.line_key))).data ?? [];
    const now = new Map(inv.map((r) => [r.line_key as string, r.on_hand as number]));
    const crossed = lines.filter((l) => { const n = now.get(l.line_key); return n !== undefined && n <= AT() && n + l.qty > AT(); });
    if (!crossed.length) return;
    const row = (l: (typeof crossed)[number]) => { const n = now.get(l.line_key)!; return `${l.name}${l.option ? ", " + l.option : ""}: ${n === 0 ? "SOLD OUT" : n + " left"}`; };
    const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app").replace(/\/$/, "");
    const text = `Running low after order ${orderId}:\n\n${crossed.map(row).join("\n")}\n\nUpdate stock: ${site}/admin`;
    await sendEmail({ to, subject: `Low stock: ${crossed.map((l) => l.name).slice(0, 2).join(", ")}${crossed.length > 2 ? " and more" : ""}`, text, html: `<p>Running low after order ${orderId}:</p><ul>${crossed.map((l) => `<li>${row(l).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</li>`).join("")}</ul><p><a href="${site}/admin">Open the admin to update stock</a></p>` });
  } catch (e) { await report(e, { where: "lowstock" }); }
}
