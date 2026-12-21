// The map of the admin: which screens exist, how they are grouped, and what each is called in plain words.
// Internal tab keys never change (permissions.ts and the screens depend on them); only the labels here do.
// Pure data, no React, so the shell, the palette and the dashboard all read the same names.
import { ChartColumn, ClipboardCheck, History, House, Landmark, Megaphone, MessageSquare, PanelsTopLeft, Package, Settings, ShoppingBag, Truck, Users, ArrowLeftRight, UserCog, type LucideIcon } from "lucide-react";

export type Tab = "dashboard" | "codrisk" | "orders" | "manual" | "pack" | "reports" | "gst" | "settlements" | "returns" | "customers" | "inventory" | "products" | "shipping" | "messages" | "coupons" | "waitlist" | "carts" | "automations" | "reviews" | "activity" | "settings" | "setup" | "team" | "content" | "importexport";

/** A sidebar entry. `tabs` are the screens inside it; when there is more than one they show as a segmented control above the screen. */
export type Section = { id: string; label: string; icon: LucideIcon; tabs: Tab[] };

/** Daily work: always visible in the sidebar, one click away. */
export const PRIMARY: Section[] = [
  { id: "home", label: "Home", icon: House, tabs: ["dashboard"] },
  { id: "orders", label: "Orders", icon: ShoppingBag, tabs: ["orders", "pack", "manual", "returns", "codrisk"] },
  { id: "products", label: "Products", icon: Package, tabs: ["products", "inventory"] },
  { id: "customers", label: "Customers", icon: Users, tabs: ["customers"] },
  { id: "messages", label: "Messages", icon: MessageSquare, tabs: ["messages", "reviews"] },
  { id: "reports", label: "Reports", icon: ChartColumn, tabs: ["reports"] },
];
/** Rare or advanced: found under the collapsible "More" group (and by Cmd-K). */
export const MORE: Section[] = [
  { id: "finance", label: "Finance", icon: Landmark, tabs: ["gst", "settlements"] },
  { id: "shipping", label: "Shipping", icon: Truck, tabs: ["shipping"] },
  { id: "marketing", label: "Marketing", icon: Megaphone, tabs: ["coupons", "carts", "waitlist", "automations"] },
  { id: "content", label: "Site content", icon: PanelsTopLeft, tabs: ["content"] },
  { id: "importexport", label: "Import / export", icon: ArrowLeftRight, tabs: ["importexport"] },
  { id: "team", label: "Team", icon: UserCog, tabs: ["team"] },
  { id: "settings", label: "Settings", icon: Settings, tabs: ["settings"] },
  { id: "activity", label: "Activity", icon: History, tabs: ["activity"] },
  { id: "setup", label: "Setup checklist", icon: ClipboardCheck, tabs: ["setup"] },
];
export const SECTIONS: Section[] = [...PRIMARY, ...MORE];
export const sectionOf = (t: Tab) => SECTIONS.find((s) => s.tabs.includes(t));
export const isMore = (t: Tab) => MORE.some((s) => s.tabs.includes(t));

/** Plain name, one-line description, optional one-line hint, and old names people may still type in Cmd-K. */
export type Meta = { label: string; desc: string; hint?: string; aka?: string[] };
export const META: Record<Tab, Meta> = {
  dashboard: { label: "Today", desc: "What needs you right now, and how sales are going.", aka: ["home", "dashboard", "to do", "todo"] },
  orders: { label: "All orders", desc: "Search, filter and ship every order.", aka: ["orders", "order list"] },
  pack: { label: "Pack list", desc: "What to pick and pack for orders that are ready to go.", aka: ["packing", "slips", "pick"] },
  manual: { label: "New order", desc: "Take an order by phone or WhatsApp and add it to the list.", aka: ["manual order", "phone order", "create order"] },
  returns: { label: "Returns", desc: "Customers asking to send something back.", aka: ["refund requests", "exchange"] },
  codrisk: { label: "Failed deliveries", desc: "Orders that did not reach the customer, and who to stop offering cash on delivery.", aka: ["cod & rto", "cod and rto", "rto", "ndr", "cod risk", "undelivered", "returned to origin", "cod"] },
  products: { label: "Products", desc: "What you sell: prices, photos, collections and fragrances.", aka: ["catalog", "catalogue", "collections", "fragrances", "items"] },
  inventory: { label: "Stock", desc: "How many of each piece you have, and what is running low.", aka: ["inventory", "low stock", "sold out"] },
  messages: { label: "Messages", desc: "Questions from the contact form that still need an answer.", aka: ["contact", "inbox", "enquiries"] },
  reviews: { label: "Reviews", desc: "Approve what customers wrote before it shows on the site.", aka: ["ratings", "testimonials"] },
  customers: { label: "Customers", desc: "Everyone who has ordered, and what they have spent.", aka: ["buyers", "clients"] },
  reports: { label: "Reports", desc: "Sales, best sellers and trends over time.", aka: ["analytics", "sales", "revenue", "profit"] },
  gst: { label: "GST", desc: "Tax collected, split the way your accountant needs it.", hint: "GST is the tax already inside your prices; pick a month and export it for filing.", aka: ["tax", "invoice", "hsn", "cgst", "sgst", "igst"] },
  settlements: { label: "Payouts", desc: "Money paid out to your bank, and what is still on its way.", aka: ["settlements", "razorpay", "bank", "remittance"] },
  shipping: { label: "Shipping and COD", desc: "Delivery charges, the free-shipping level and cash on delivery rules.", aka: ["shipping", "delivery", "delhivery", "courier", "cod", "charges"] },
  coupons: { label: "Coupons", desc: "Discount codes and gift cards.", aka: ["discount", "promo", "gift cards", "voucher", "offers"] },
  carts: { label: "Carts", desc: "People who filled a bag but did not order, and a reminder to send them.", aka: ["abandoned", "abandoned carts", "bags"] },
  waitlist: { label: "Waiting list", desc: "People waiting for a sold-out piece to come back.", aka: ["back in stock", "notify", "waitlist"] },
  automations: { label: "Automations", desc: "Helpers that work by themselves each morning: cart reminders, a daily summary, weekly backup, review requests.", aka: ["auto", "cron", "reminders", "backup", "daily summary", "schedule"] },
  activity: { label: "Activity", desc: "A record of who changed what, and when.", aka: ["audit", "log", "history"] },
  team: { label: "Team", desc: "Who can open the admin, and what each person may do.", aka: ["staff", "users", "roles", "permissions", "admins"] },
  content: { label: "Site content", desc: "The words and pictures on the shop pages.", aka: ["cms", "pages", "banner", "homepage", "copy"] },
  importexport: { label: "Import / export", desc: "Bring products in from a spreadsheet, or take your data out.", aka: ["csv", "upload", "download", "backup", "spreadsheet"] },
  settings: { label: "Settings", desc: "Your sign-in, security and shop details.", aka: ["account", "password", "2fa", "mfa", "security", "profile"] },
  setup: { label: "Setup checklist", desc: "Check that payments, email and the database are connected.", aka: ["setup check", "health", "env", "config", "status"] },
};
/** Every tab in menu order: what the old TABS list was, with plain labels. */
export const TAB_ORDER: Tab[] = SECTIONS.flatMap((s) => s.tabs);
export const TABS: [Tab, string][] = TAB_ORDER.map((t) => [t, META[t].label]);
export const isTab = (v: unknown): v is Tab => typeof v === "string" && v in META;

/** Words typed in Cmd-K match a screen if they appear in its name, its old names or its group. Starts-with ranks higher. */
export function matchScore(t: Tab, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const names = [META[t].label, ...(META[t].aka ?? []), sectionOf(t)?.label ?? ""].map((x) => x.toLowerCase());
  if (names[0].startsWith(q)) return 4;
  if (names.slice(1, -1).some((n) => n === q || n.startsWith(q))) return 3;
  if (names.some((n) => n.includes(q))) return 2;
  return 0;
}

/** Open a screen. `q` pre-fills the Orders search; `filter` picks an Orders chip ("cod_confirm", "packed", "awaiting_payment"...). */
export type Go = (t: Tab, o?: { q?: string; filter?: string }) => void;
