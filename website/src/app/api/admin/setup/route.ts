import { requireAdmin } from "../../../../server/admin";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

// Each table with the migration that creates it, and each setting with what it turns on. Only yes or no is sent back, never a value.
const TABLES: [string, string, string][] = [
  ["orders", "0001_init", "Orders"], ["inventory", "0001_init", "Stock"], ["notify_requests", "0002_notify", "Back in stock requests"], ["contact_messages", "0003_messages", "Contact messages"],
  ["admin_log", "0004_notes_log", "Activity log"], ["coupons", "0005_coupons", "Coupons"], ["invoice_counters", "0006_invoice_numbers", "Invoice numbers"], ["rate_hits", "0007_rate_limit", "Spam protection"],
  ["products", "0009_products", "Product editor"], ["gift_cards", "0010_gift_cards", "Gift cards"], ["settings", "0011_settings", "Shipping and COD settings"],
  ["reviews", "0012_reviews", "Reviews"], ["return_requests", "0013_returns", "Returns"], ["abandoned_carts", "0014_abandoned_carts", "Abandoned-cart reminders"], ["email_optout", "0014_abandoned_carts", "Email unsubscribes"],
];
const ENV: [string, string, boolean][] = [
  ["NEXT_PUBLIC_SUPABASE_URL", "Database address", true], ["SUPABASE_SERVICE_ROLE_KEY", "Database access", true], ["ADMIN_EMAILS", "Who can open the admin", true], ["STAFF_EMAILS", "Helpers with limited admin access", false],
  ["RAZORPAY_KEY_ID", "Online payments", true], ["RAZORPAY_KEY_SECRET", "Online payments", true], ["RAZORPAY_WEBHOOK_SECRET", "Marking orders paid", true],
  ["RESEND_API_KEY", "Sending emails", true], ["OWNER_EMAIL", "Where new-order alerts go", false],
  ["DELHIVERY_PICKUP_PINCODE", "Delivery charge by zone", false], ["BUSINESS_GSTIN", "GSTIN on invoices", false], ["BUSINESS_ADDRESS", "Seller address on invoices", false],
  ["NEXT_PUBLIC_PHONE", "Phone number on the site", false], ["NEXT_PUBLIC_STUDIO_ADDRESS", "Studio address on the site", false], ["CRON_SECRET", "Scheduled jobs, and signs review and unsubscribe links", true], ["OTP_SECRET", "Phone check for cash on delivery", false], ["DELHIVERY_TOKEN", "Booking courier shipments", false], ["DELHIVERY_PICKUP_NAME", "Pickup location name for Delhivery", false], ["DELHIVERY_WEBHOOK_AUTH", "Delhivery tracking updates (webhook)", false], ["SHADOWFAX_TOKEN", "Booking Shadowfax shipments", false], ["SHADOWFAX_BASE_URL", "Shadowfax server address", false], ["SHADOWFAX_PICKUP_NAME", "Pickup location name for Shadowfax", false], ["SHADOWFAX_PICKUP_PHONE", "Pickup phone for Shadowfax", false], ["SHADOWFAX_PICKUP_ADDRESS", "Pickup address for Shadowfax", false], ["SHADOWFAX_PICKUP_CITY", "Pickup city for Shadowfax", false], ["SHADOWFAX_PICKUP_STATE", "Pickup state for Shadowfax", false], ["SHADOWFAX_WEBHOOK_AUTH", "Shadowfax tracking updates (webhook)", false], ["SENTRY_DSN", "Error reports", false],
];

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "settings.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const tables = await Promise.all(TABLES.map(async ([name, migration, label]) => {
    if (!supabaseConfigured()) return { name, migration, label, ok: false };
    const r = await supabase().from(name).select("*", { head: true, count: "exact" }).limit(1);
    return { name, migration, label, ok: !r.error };
  }));
  const env = ENV.map(([name, label, needed]) => ({ name, label, needed, ok: !!process.env[name]?.trim() }));
  return Response.json({ tables, env }, { headers: H });
}
