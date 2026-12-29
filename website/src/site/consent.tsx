"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "../ui";
import "./consent.css";

// Cookie consent + ad/analytics pixels. Nothing loads until the visitor accepts. With no IDs configured this renders nothing at all.
const META = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
const GA = process.env.NEXT_PUBLIC_GA_ID ?? "";
const KEY = "22n-consent";
type Choice = "yes" | "no" | null;
const read = (): Choice => { try { const v = localStorage.getItem(KEY); return v === "yes" || v === "no" ? v : null; } catch { return null; } };

declare global { interface Window { fbq?: any; gtag?: any; dataLayer?: any[] } }

/** Fire a shop event to whichever pixels are loaded. Safe to call anywhere; does nothing without consent. */
export function track(event: "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase", d: { id?: string; name?: string; value?: number; qty?: number; orderId?: string } = {}) {
  if (typeof window === "undefined") return;
  const meta = { content_ids: d.id ? [d.id] : undefined, content_name: d.name, value: d.value, currency: "INR", num_items: d.qty };
  window.fbq?.("track", event, meta, d.orderId ? { eventID: d.orderId } : undefined);
  const ga = { ViewContent: "view_item", AddToCart: "add_to_cart", InitiateCheckout: "begin_checkout", Purchase: "purchase" }[event];
  window.gtag?.("event", ga, { currency: "INR", value: d.value, transaction_id: d.orderId, items: d.id ? [{ item_id: d.id, item_name: d.name, quantity: d.qty ?? 1 }] : undefined });
}

function load() {
  if (META && !window.fbq) {
    const n: any = (window.fbq = function (...a: any[]) { n.callMethod ? n.callMethod(...a) : n.queue.push(a); });
    n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
    const s = document.createElement("script"); s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js"; document.head.appendChild(s);
    window.fbq("init", META);
  }
  if (GA && !window.gtag) {
    window.dataLayer = window.dataLayer || [];
    // eslint-disable-next-line prefer-rest-params -- Google's gtag snippet must push the real `arguments` object
    window.gtag = function () { window.dataLayer!.push(arguments); };
    const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${GA}`; document.head.appendChild(s);
    window.gtag("js", new Date()); window.gtag("config", GA, { send_page_view: false });
  }
}

export default function Consent() {
  const [c, setC] = useState<Choice>(null), [ready, setReady] = useState(false);
  const path = usePathname();
  const configured = !!(META || GA);
  useEffect(() => { setC(read()); setReady(true); }, []);
  // Report uncaught browser errors to /api/errors (which forwards to Sentry when SENTRY_DSN is set). Capped at 5 per page load.
  useEffect(() => {
    let n = 0;
    const send = (message: string, stack?: string) => { if (n++ >= 5) return; fetch("/api/errors", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: message.slice(0, 400), stack: stack?.slice(0, 3000), url: location.pathname }) }).catch(() => {}); };
    const onErr = (e: ErrorEvent) => send(e.message, e.error?.stack);
    const onRej = (e: PromiseRejectionEvent) => send(String(e.reason?.message ?? e.reason), e.reason?.stack);
    addEventListener("error", onErr); addEventListener("unhandledrejection", onRej);
    return () => { removeEventListener("error", onErr); removeEventListener("unhandledrejection", onRej); };
  }, []);
  useEffect(() => { if (c === "yes" && configured) load(); }, [c, configured]);
  // Page views and the shop events that can be read from the address alone.
  useEffect(() => {
    if (c !== "yes" || !configured) return;
    window.fbq?.("track", "PageView"); window.gtag?.("event", "page_view", { page_path: path });
    const m = path.match(/^\/products\/([^/]+)/);
    if (m) track("ViewContent", { id: m[1], name: m[1].replace(/-/g, " ") });
    if (path === "/checkout") track("InitiateCheckout");
    const o = path.match(/^\/order\/(22N-[0-9A-F]{8})$/);
    if (o) {
      let s: any = null; try { s = JSON.parse(sessionStorage.getItem("22n-last-order") || "null"); } catch { /* ignore */ }
      const sent = (() => { try { return localStorage.getItem("22n-purchased-" + o[1]); } catch { return "1"; } })();
      if (s?.orderId === o[1] && s.email && !sent) {
        fetch(`/api/orders/${o[1]}?email=${encodeURIComponent(s.email)}`).then((r) => r.ok ? r.json() : null).then((d) => {
          if (d && d.status !== "awaiting_payment" && d.status !== "cancelled") { track("Purchase", { value: s.totalPaise / 100, orderId: o[1] }); try { localStorage.setItem("22n-purchased-" + o[1], "1"); } catch { /* ignore */ } }
        }).catch(() => {});
      }
    }
  }, [path, c, configured]);
  // Cart adds are announced with a window event so the cart code needs no pixel knowledge.
  useEffect(() => {
    const h = (e: Event) => { if (c === "yes") track("AddToCart", (e as CustomEvent).detail); };
    window.addEventListener("22n-add", h); return () => window.removeEventListener("22n-add", h);
  }, [c]);
  const pick = (v: "yes" | "no") => { try { localStorage.setItem(KEY, v); } catch { /* blocked */ } setC(v); };
  if (!configured || !ready || c) return null;
  return (
    <div className="ck" role="dialog" aria-label="Cookies">
      <p>We use cookies to understand how the shop is used and to show our work to people who might like it. Nothing is set until you say yes. <a href="/privacy-policy">Privacy policy</a></p>
      <div className="ck-row"><Button size="sm" variant="ghost" onClick={() => pick("no")}>No thanks</Button><Button size="sm" onClick={() => pick("yes")}>Accept</Button></div>
    </div>
  );
}
