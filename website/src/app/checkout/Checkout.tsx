"use client";
import { sfx } from "../../site/sound";
import { inr } from "../../lib/money";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePersistedLines } from "../../site/cart";
import { useShell } from "../Shell";
import { useShop, useCatalog } from "../../site/catalog-context";
import { useLights, NIGHT_PAGE } from "../../site/lights";
import { Button, TextField } from "../../ui";
import Link from "../../site/Link";
import EarnCard from "./EarnCard";
import { starsEarnedPaise } from "../../site/stars-rule";
import { StarMark } from "../../site/NorthStar";
import { useAuth, openAuth } from "../../site/auth";
import { thumbOf } from "../../site/CartDrawer";
import { slugFor } from "../../site/catalog";
import { priceFor } from "../../site/product-data";
import { PAIRS, BUNDLE_PCT, bundleSaving, bundleEligible } from "../../site/bundle";
import { prepaidDiscountPaise } from "../../site/prepaid";
import { fakePhone } from "../../site/phone";
import "./checkout.css";

// Display-only mirror of the server's rules. The server recalculates everything and is the only authority.
const STATES = ["Andhra Pradesh","Assam","Bihar","Chandigarh","Chhattisgarh","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh","Jammu and Kashmir","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Odisha","Puducherry","Punjab","Rajasthan","Tamil Nadu","Telangana","Uttar Pradesh","Uttarakhand","West Bengal","Other"];

type F = { email: string; phone: string; name: string; line1: string; line2: string; city: string; state: string; pincode: string };
// First two digits of a pincode name the state for most of India, so we can still fill the state when the lookup is offline.
const PREFIX_STATE: [RegExp, string][] = [[/^11/, "Delhi"], [/^1[23]/, "Haryana"], [/^1[4-5]/, "Punjab"], [/^17/, "Himachal Pradesh"], [/^3[0-4]/, "Rajasthan"], [/^3[6-9]/, "Gujarat"], [/^403/, "Goa"], [/^4[0-4]/, "Maharashtra"], [/^49/, "Chhattisgarh"], [/^5[6-9]/, "Karnataka"], [/^605/, "Puducherry"], [/^6[0-4]/, "Tamil Nadu"], [/^6[7-9]/, "Kerala"], [/^7[0-4]/, "West Bengal"], [/^7[5-7]/, "Odisha"], [/^78/, "Assam"]];
const empty: F = { email: "", phone: "", name: "", line1: "", line2: "", city: "", state: "", pincode: "" };
// The order the fields appear on the page, so an error always sends the customer to the first one they can see.
const FIELD_ORDER: (keyof F)[] = ["name", "phone", "email", "pincode", "city", "state", "line1", "line2"];
const rules: Record<keyof F, (v: string) => string> = {
  email: (v) => /^\S+@\S+\.\S+$/.test(v) ? "" : "Enter a valid email",
  phone: (v) => !/^[6-9]\d{9}$/.test(v) ? "Enter a 10-digit mobile number" : fakePhone(v) ? "Please check your mobile number" : "",
  name: (v) => v.trim().length >= 2 ? "" : "Enter your full name",
  line1: (v) => v.trim() ? "" : "Enter your flat, house no. or building",
  line2: () => "", // optional: the area or street helps the courier, but line 1 + pincode is enough to deliver
  city: (v) => v.trim() ? "" : "Enter your city",
  state: (v) => v ? "" : "Choose a state",
  pincode: (v) => /^[1-9]\d{5}$/.test(v) ? "" : "Enter a 6-digit pincode",
};

/* A styled list instead of the browser's native menu, which ignores our palette. */
function StatePick({ value, onPick, onBlur, invalid }: { value: string; onPick: (v: string) => void; onBlur: () => void; invalid: boolean }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef<{ s: string; t: number }>({ s: "", t: 0 });
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); onBlur(); } };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open, onBlur]);
  useEffect(() => { if (open) list.current?.children[hi]?.scrollIntoView({ block: "nearest" }); }, [open, hi]);
  const openAt = () => { setHi(Math.max(0, STATES.indexOf(value))); setOpen(true); };
  const pick = (v: string) => { typed.current.s = ""; onPick(v); setOpen(false); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!open) return openAt(); setHi((i) => Math.min(STATES.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open ? pick(STATES[hi]) : openAt(); }
    else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); }
    else if (e.key === "Tab" && open) setOpen(false);
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { window.clearTimeout(typed.current.t); typed.current.s += e.key.toLowerCase(); typed.current.t = window.setTimeout(() => { typed.current.s = ""; }, 700); const q = typed.current.s; const i = STATES.findIndex((s) => s.toLowerCase().startsWith(q)); if (i >= 0) { if (!open) setOpen(true); setHi(i); } }
  };
  return (
    <div className="co-pick" ref={box}>
      <button type="button" id="co-state" className={value ? "" : "ph"} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls="co-state-list" aria-invalid={invalid} onClick={() => (open ? setOpen(false) : openAt())} onKeyDown={key} onBlur={() => { if (!open) onBlur(); }}>{value || "Choose"}</button>
      {open && <ul id="co-state-list" ref={list} role="listbox" aria-label="State">
        {STATES.map((s, i) => <li key={s} role="option" aria-selected={s === value} className={i === hi ? "hi" : ""} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); pick(s); }}>{s}</li>)}
      </ul>}
    </div>
  );
}

/* The quiet reassurance lines under the main button. Delivery time is already stated by the delivery line. */
/** The Razorpay popup constructor, present on `window` once its script has loaded. */
const rzpWindow = () => window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open(): void; on(ev: string, cb: (r: unknown) => void): void } };
// Razorpay's payment popup (Standard Checkout). Loaded on demand, so shoppers who pay by cash never download it.
type RzpPay = { keyId: string; orderId: string; amountPaise: number; timeoutSec: number };
let rzpScript: Promise<void> | null = null;
const loadRazorpay = () => (rzpScript ??= new Promise<void>((ok, no) => {
  if (rzpWindow().Razorpay) return ok();
  const el = document.createElement("script"); el.src = "https://checkout.razorpay.com/v1/checkout.js"; el.async = true;
  el.onload = () => ok(); el.onerror = () => { rzpScript = null; el.remove(); no(new Error("script")); };
  document.head.appendChild(el);
}));
// Resolves with Razorpay's signed receipt when the buyer finishes (the server checks it), or "closed" when they back out.
type RzpProof = { razorpay_order_id?: string; razorpay_payment_id?: string; razorpay_signature?: string };
async function openRazorpay(p: RzpPay, who: { name: string; email: string; phone: string }, orderId: string): Promise<RzpProof | "closed"> {
  await loadRazorpay();
  return new Promise((done) => {
    const rz = new (rzpWindow().Razorpay!)({
      key: p.keyId, order_id: p.orderId, amount: p.amountPaise, currency: "INR",
      name: "22° North", description: `Order ${orderId}`, image: `${window.location.origin}/icon-512.png`,
      prefill: { name: who.name, email: who.email, contact: "+91" + who.phone }, notes: { order: orderId },
      theme: { color: "#241c17" }, timeout: p.timeoutSec,
      handler: (r: RzpProof) => done(r ?? {}),
      modal: { confirm_close: true, ondismiss: () => done("closed") },
    });
    rz.open();
  });
}

function Trust({ cod }: { cod?: boolean }) {
  return <ul className="co-trust">
    <li><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg><span>{cod ? "Nothing to pay now. You pay the courier when it arrives." : "Secure payment by UPI, card or netbanking."}</span></li>
    <li><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/></svg><span>Damaged or wrong item? We replace it or refund you. Tell us within 7 days.</span></li>
  </ul>;
}

// Mobile reassurance: three icons with short labels, in place of sentences.
function TrustRow({ cod, freeAt }: { cod?: boolean; freeAt: number }) {
  return <ul className="co-trustrow">
    <li><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg><span>{cod ? "Pay on delivery" : "Secure payment"}</span></li>
    <li><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/></svg><span>7-day replacement</span></li>
    <li><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7"/><circle cx="7.5" cy="17" r="1.6"/><circle cx="17" cy="17" r="1.6"/></svg><span>Free shipping over {inr(freeAt)}</span></li>
  </ul>;
}

// Why Cash on delivery is not offered, in plain words (the server sends a short reason).
const COD_WHY: Record<string, string> = { over_cap: "Cash on delivery is for smaller orders.", first_order_cap: "Cash on delivery is for smaller first orders.", busy: "Cash on delivery is very busy right now.", blocked_pincode: "Cash on delivery is not available for this pincode.", blocked_customer: "Cash on delivery is not available for this order.", too_many_returns: "Cash on delivery is not available for this order." };

// Anonymous funnel events (step reached, field left from). Never carries what the customer typed.
/** The email campaign this visitor arrived from in the last 7 days (set by EmailSource), so the order can be credited to it. Name only, nothing personal. */
const src = (): string | undefined => { try { const v = JSON.parse(localStorage.getItem("22n-src") ?? "null"); return v && /^[a-z0-9-]{1,40}$/.test(v.c) && Date.now() - v.t < 7 * 86400000 ? v.c : undefined; } catch { return undefined; } };
const evt = (e: string, x?: string) => { try { navigator.sendBeacon("/api/events", new Blob([JSON.stringify(x ? { e, x } : { e })], { type: "application/json" })); } catch { /* blocked */ } };
const DETAILS_KEY = "22n-details", DRAFT_KEY = "22n-draft";
// Why a discount code was refused, in plain words. The server sends a short reason; anything unknown falls back to "not valid".
const CODE_WHY: Record<string, string> = {
  ended: "That code has ended.", used_up: "That code has been used up.", not_started: "That code is not active yet.",
  first_order_only: "That code is for a first order only.", already_used: "You have already used that code.", not_applicable: "That code does not apply to anything in your bag.",
};

export default function Checkout() {
  const shop = useShop(), FREE_AT = shop.freeShippingRupees, SHIP_DEFAULT = shop.zoneRupees.A, COD_FEE = shop.codFeeRupees;
  const { go } = useShell();
  const router = useRouter();
  const [lit] = useLights();
  const [lines, setLines] = usePersistedLines(true, []);
  // Remaining units per tracked line (capped at 10). A line that is not listed is made to order and always available.
  const [stock, setStock] = useState<Record<string, number>>({});
  const loadStock = () => fetch("/api/stock", { cache: "no-store" }).then((r) => r.ok ? r.json() : {}).then(setStock).catch(() => {});
  useEffect(() => { loadStock(); }, []);
  const short = (l: { key: string; qty: number; bundle?: boolean }) => (l.bundle ? undefined : stock[l.key]) !== undefined && stock[l.key] < l.qty;
  const blocked = lines.filter(short);
  const catalog = useCatalog();
  // A link from a reminder email (?bag=...) opens the saved bag on any device, but never replaces a bag already in this browser.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search), bag = q.get("bag"), again = q.get("again"); // ?again= is a refill email: that order's items
    if ((!bag && !again) || !catalog.length) return;
    const keep = new URLSearchParams(); q.forEach((v, k) => { if (k.startsWith("utm_")) keep.set(k, v); }); // the campaign tags stay, so analytics still sees where the visit came from
    window.history.replaceState(null, "", "/checkout" + (keep.size ? "?" + keep : ""));
    fetch(bag ? `/api/cart-restore?bag=${encodeURIComponent(bag)}` : `/api/reorder?o=${encodeURIComponent(again!)}`, { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((d: { items: { key: string; qty: number }[] } | null) => {
      if (!d?.items?.length) return;
      const built = d.items.flatMap((it) => {
        const m = /^(p\d+)-(\d+)-0$/.exec(it.key), p = m && catalog.find((x) => x.id === m[1]);
        if (!m || !p) return [];
        const sc = Number(m[2]);
        return [{ key: it.key, name: p.name, type: p.type, option: [p.scents.length ? shop.fragrances[sc]?.name : p.colour, p.size].filter(Boolean).join(", "), price: priceFor(p, sc), img: p.cartImg, contain: p.cartContain, qty: it.qty }];
      });
      if (built.length) setLines((ls) => ls.length ? ls : built);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog.length]);
  // First scent of a suggestion that is still in stock (an unknown count counts as in stock); null when every scent is sold out, so it is never offered.
  const sugScent = (p: (typeof catalog)[number]) => { const all = p.scents.length ? p.scents : [0]; const i = all.find((sc) => stock[`${p.id}-${sc}-0`] !== 0); return i === undefined ? null : i; };
  // Up to two things from other families that go with what is in the bag, so adding one is a single tap.
  const sug = useMemo(() => {
    const inBag = new Set(lines.map((l) => l.key.split("-")[0]));
    const lead = lines[0] && catalog.find((p) => p.id === lines[0].key.split("-")[0]);
    return lead ? (PAIRS[lead.type] ?? []).flatMap((t) => catalog.filter((p) => p.type === t && !inBag.has(p.id) && sugScent(p) !== null)).slice(0, 2) : [];
  }, [lines, catalog, stock]);
  const sugThumb = (p: (typeof catalog)[number]) => thumbOf({ key: `${p.id}-0-0`, img: p.cartImg, contain: p.cartContain }); // the same product pictures the bag uses
  const addSug = (p: (typeof catalog)[number]) => {
    const sc = sugScent(p);
    if (sc === null) return;
    setLines((ls) => ls.some((x) => x.key.startsWith(`${p.id}-`)) ? ls : [...ls, { key: `${p.id}-${sc}-0`, name: p.name, type: p.type, option: [p.scents.length ? shop.fragrances[sc]?.name : p.colour, p.size].filter(Boolean).join(", "), price: priceFor(p, sc), img: p.cartImg, contain: p.cartContain, qty: 1, bundle: true }]);
  };
  // One page: the bag, details and payment together, so nothing is lost and there is no second screen to reach.
  const hasLines = lines.length > 0;
  useEffect(() => { if (hasLines) evt("pay_view"); }, [hasLines]);
  useEffect(() => {
    const gone = () => { if (document.visibilityState === "hidden" && !placed.current) evt("leave_pay", lastField.current || "none"); };
    document.addEventListener("visibilitychange", gone);
    return () => document.removeEventListener("visibilitychange", gone);
  }, []);
  // Instagram, Facebook and similar apps open links in their own browser, where UPI and payment apps often fail to open: say so and offer the link.
  const [inApp, setInApp] = useState(""), [copied, setCopied] = useState(false);
  useEffect(() => { const m = navigator.userAgent.match(/Instagram|FBAN|FBAV|FB_IAB/i); if (m) setInApp(/instagram/i.test(m[0]) ? "Instagram" : "Facebook"); }, []);
  const copyLink = () => { const u = window.location.origin + window.location.pathname; (navigator.clipboard?.writeText(u) ?? Promise.reject()).then(() => setCopied(true)).catch(() => { window.prompt("Copy this link", u); }); };
  const [bagOpen, setBagOpen] = useState(false); // phones: the bag folds to one row so the form is the first thing they see
  const [f, setF] = useState<F>(empty);
  const { user, profile, token, sb: authSb } = useAuth();
  const firstName = (profile.name || "").trim().split(/\s+/)[0];
  const prefilled = useRef(false);
  // Signed-in customers get their saved default address (and email) filled in once, only into empty fields.
  useEffect(() => {
    if (!user || prefilled.current) return;
    prefilled.current = true;
    const a = profile.addresses?.[0];
    setF((p) => ({ ...p, email: p.email || user.email || "", name: p.name || a?.name || profile.name || "", phone: p.phone || a?.phone || profile.phone || "", line1: p.line1 || a?.line1 || "", line2: p.line2 || a?.line2 || "", city: p.city || a?.city || "", state: p.state || a?.state || "", pincode: a?.pincode || p.pincode }));
  }, [user, profile]);
  // Name and phone from the last order fill in when the profile has none.
  useEffect(() => {
    if (!token) return;
    fetch("/api/account/orders", { headers: { authorization: `Bearer ${token}` }, cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => {
      const c = j?.contact; if (!c) return;
      setF((p) => ({ ...p, name: p.name || c.name || "", phone: p.phone || c.phone || "" }));
    }).catch(() => {});
  }, [token]);
  // The pincode typed on a product page ("Delivery to") carries over, so the shopper does not enter it twice.
  useEffect(() => { try { const v = localStorage.getItem("22n-pin"); if (v && /^[1-9]\d{5}$/.test(v)) setF((p) => ({ ...p, pincode: p.pincode || v })); } catch {} }, []);
  // Details from the last order on this device, filled into empty fields only. The pincode from a product page wins over the saved one.
  const [remembered, setRemembered] = useState(false);
  // Saving details on this device is opt-in and needs a clear yes.
  const [saveHere, setSaveHere] = useState(false);
  // A draft of what is being typed, kept for this tab only, so a refresh or a trip to a product page and Back does not wipe the form. It is cleared when the order is placed.
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
      if (d && typeof d === "object") setF((p) => { const n = { ...p }; (Object.keys(empty) as (keyof F)[]).forEach((k) => { if (!p[k] && typeof d[k] === "string") n[k] = d[k].slice(0, 200); }); return n; });
    } catch { /* storage blocked or corrupt */ }
  }, []);
  useEffect(() => { if (!Object.values(f).some(Boolean)) return; try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(f)); } catch { /* storage blocked */ } }, [f]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DETAILS_KEY) || "null");
      if (!saved || typeof saved !== "object") return;
      setF((p) => { const n = { ...p }; (Object.keys(empty) as (keyof F)[]).forEach((k) => { if (!p[k] && typeof saved[k] === "string") n[k] = saved[k]; }); return n; });
      setRemembered(true);
    } catch { /* storage blocked or corrupt */ }
  }, []);
  const forget = () => { try { localStorage.removeItem(DETAILS_KEY); sessionStorage.removeItem(DRAFT_KEY); } catch { /* storage blocked */ } setF(empty); auto.current = { city: true, state: true }; setErr({}); setLandmark(""); setRemembered(false); };
  const lastField = useRef(""), placed = useRef(false);
  const [err, setErr] = useState<Partial<Record<keyof F, string>>>({});
  // Phones: the form runs as three short steps (contact, delivery, payment). Desktop still shows everything at once, so these only drive the mobile CSS and button.
  const [step, setStep] = useState(0), [isM, setIsM] = useState(false), stepLocked = useRef(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 900px)"), on = () => setIsM(q.matches);
    on(); q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  useEffect(() => { if (!bagOpen) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setBagOpen(false); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [bagOpen]);
  const STEP_FIELDS: (keyof F)[][] = [["pincode", "city", "state", "line1", "line2"], ["name", "phone", "email"], []]; // delivery first: the pincode settles whether we can deliver and what shipping costs before anything else is asked
  const stepOf = (k: keyof F) => Math.max(0, STEP_FIELDS.findIndex((g) => g.includes(k)));
  const stepBad = (n: number) => STEP_FIELDS[n].some((k) => rules[k](f[k]));
  const seeded = useRef(false);
  // Saved details (account, last order, product-page pincode) land the shopper on the first step still missing something, until they touch the form themselves.
  useEffect(() => {
    if (!isM || stepLocked.current || lastField.current) return;
    const target = stepBad(0) ? 0 : stepBad(1) ? 1 : 2;
    // Landing on a later step with saved details: add the earlier steps to history once, so Back walks Payment, Contact, Delivery instead of leaving checkout.
    if (target > 0 && !seeded.current) { seeded.current = true; if (typeof window.history.state?.coStep !== "number") try { for (let i = 1; i <= target; i++) window.history.pushState({ coStep: i }, ""); } catch { /* history blocked */ } }
    setStep(target);
  }, [isM, f]); // eslint-disable-line react-hooks/exhaustive-deps
  // Each step forward is a history entry (same URL), so the phone's Back button goes to the previous step instead of leaving checkout.
  useEffect(() => {
    if (!isM) return;
    const back = (e: PopStateEvent) => { stepLocked.current = true; setFail(""); setFix(null); setStep(typeof e.state?.coStep === "number" ? e.state.coStep : 0); window.scrollTo(0, 0); };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [isM]);
  const goStep = (n: number) => {
    stepLocked.current = true; setFail(""); setFix(null);
    if (n > step) { try { window.history.pushState({ coStep: n }, ""); } catch { /* history blocked */ } }
    setStep(n); window.scrollTo({ top: 0, behavior: "smooth" });
    // Moving forward puts the cursor in the first empty field of the new step, so the shopper can just type.
    if (n > step) setTimeout(() => { const k = STEP_FIELDS[n].find((x) => !f[x] && document.getElementById(`co-${x}`)); if (k) document.getElementById(`co-${k}`)?.focus({ preventScroll: true }); }, 60);
  };
  const advance = () => {
    const bad = STEP_FIELDS[step].filter((k) => rules[k](f[k]));
    if (bad.length) {
      setErr((x) => ({ ...x, ...Object.fromEntries(bad.map((k) => [k, rules[k](f[k])])) }));
      evt("field_error", bad[0]);
      if (bad[0] === "city" || bad[0] === "state") setEditArea(true);
      setTimeout(() => document.getElementById(`co-${bad[0]}`)?.focus(), 0);
      return;
    }
    evt("step_next", String(step));
    goStep(step + 1);
  };
  const [method, setMethod] = useState<"online" | "cod">("online");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const [fix, setFix] = useState<{ label: string; run: () => void } | null>(null);
  const keyRef = useRef(""); if (!keyRef.current) keyRef.current = crypto.randomUUID(); // one key per attempt; renewed when the cart or a failure changes what we would send
  const [moreAddr, setMoreAddr] = useState(false);
  const [landmark, setLandmark] = useState(""); // joined onto the second address line when the order is sent
  const addrOpen = !isM || moreAddr || !!f.line2 || !!landmark;
  const [editArea, setEditArea] = useState(false); // city and state are filled from the pincode; "Change" opens them
  const wa = false; // WhatsApp order updates are off for now (the service is paid). To bring them back: make this useState(false) and restore the opt-in checkbox ("co-check") in the contact fieldset.
  const [looking, setLooking] = useState(false);
  const [miss, setMiss] = useState(false);
  const auto = useRef({ city: true, state: true }); // only fill what the customer has not typed themselves

  // Six digits is enough to know the city and state: fill them so the customer types less.
  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(f.pincode)) return;
    const ctl = new AbortController();
    setLooking(true); setMiss(false);
    const hop = (city: boolean) => { // the pincode is done: carry the customer to the next thing they must type, only if they have not moved on
      const cur = document.activeElement as HTMLElement | null;
      if (cur?.id !== "co-pincode") return;
      if (!window.matchMedia?.("(pointer: coarse)").matches) return; // a keyboard user presses Tab themselves; moving focus for them would make that Tab skip the next field
      document.getElementById(city ? "co-line1" : "co-city")?.focus();
    };
    const early = PREFIX_STATE.find(([re]) => re.test(f.pincode))?.[1]; // show the state at once; the lookup then confirms it
    if (early && auto.current.state) setF((x) => ({ ...x, state: early }));
    const guess = () => { // lookup failed or found nothing: still fill the state from the prefix and ask for the city
      const st = PREFIX_STATE.find(([re]) => re.test(f.pincode))?.[1];
      if (st && auto.current.state) { setF((x) => ({ ...x, state: st })); setErr((x) => ({ ...x, state: "" })); }
      if (auto.current.city) setF((x) => ({ ...x, city: "" })); // a city left over from the previous pincode must not ride along with a pincode we could not find
      setMiss(true); hop(false);
    };
    fetch(`/api/pincode?pin=${f.pincode}`, { signal: ctl.signal })
      .then((r) => { if (!r.ok) throw new Error("lookup unavailable"); return r.json(); })
      .then((d) => {
        const po = d?.[0]?.PostOffice?.[0];
        if (!po) return guess();
        const st = STATES.find((s) => s.toLowerCase() === String(po.State).toLowerCase().replace(" & ", " and ")) || "Other";
        setF((x) => ({ ...x, city: auto.current.city ? po.District : x.city, state: auto.current.state ? st : x.state }));
        setErr((x) => ({ ...x, pincode: "", ...(auto.current.city ? { city: "" } : {}), ...(auto.current.state ? { state: "" } : {}) }));

        hop(true);
      })
      .catch((e) => { if (e?.name !== "AbortError") guess(); })
      .finally(() => setLooking(false));
    return () => ctl.abort();
  }, [f.pincode]);

  // Delivery depends on the pincode's zone and the parcel's weight. We show no figure until the real rate for THIS pincode is in, so the price never appears and then changes under the shopper.
  const [rate, setRate] = useState(SHIP_DEFAULT);
  const [rateReady, setRateReady] = useState(false); // true once the shown rate matches the current pincode, not a placeholder
  const [how, setHow] = useState<string>(""); // one plain sentence on where the delivery price came from
  const bagKey = lines.map((l) => `${l.key}:${l.qty}`).join(","); // the parcel's weight sets the courier price, so the charge follows the bag
  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(f.pincode)) { setRate(SHIP_DEFAULT); setRateReady(false); setHow(""); return; }
    setRateReady(false); setHow("");
    const ctl = new AbortController();
    fetch(`/api/shipping?pincode=${f.pincode}&items=${encodeURIComponent(bagKey)}`, { signal: ctl.signal }).then((r) => r.ok ? r.json() : null).then((d) => {
      if (d?.shippingPaise) {
        setRate(d.shippingPaise / 100);
        const kg = d.grams ? `${d.grams >= 1000 ? (d.grams / 1000).toFixed(1).replace(/\.0$/, "") + " kg" : d.grams + " g"}` : "";
        setHow(d.source === "courier"
          ? `Priced by ${d.courier === "shadowfax" ? "Shadowfax" : "Delhivery"} for your ${kg ? kg + " " : ""}parcel to ${f.pincode}, including GST, rounded up to the next rupee.`
          : "Standard delivery rate for your area.");
      } else { setRate(SHIP_DEFAULT); setHow(""); }
      setRateReady(true); // settled: either the real rate, or the zone estimate the server also falls back to
    }).catch((e) => { if (e?.name !== "AbortError") { setRate(SHIP_DEFAULT); setHow(""); setRateReady(true); } });
    return () => ctl.abort();
  }, [f.pincode, bagKey]);
  const sub = lines.reduce((n, l) => n + l.price * l.qty, 0);
  const freeShip = sub >= FREE_AT;
  const pinOk = /^[1-9]\d{5}$/.test(f.pincode), areaOpen = editArea || miss || !!err.city || !!err.state || (pinOk && !looking && !(f.city && f.state)), place = [f.city, f.state].filter(Boolean).join(", ");
  const shipSettled = freeShip || (pinOk && rateReady); // the shipping figure is final — safe to fold into the total
  const ship = freeShip ? 0 : rate;
  const dlvEl = pinOk && !looking && miss && !f.city ? <p className="co-dlv" role="alert"><b>We could not find that pincode</b><span>Check the six digits, or type your city and state below and we will check delivery when you place the order.</span></p> : pinOk && !looking ? <p className="co-dlv" role="status"><b>{place ? `Delivering to ${place}` : "Delivering to your pincode"}</b><span>Dispatched in 2 to 3 working days. {freeShip ? "Shipping is free." : rateReady ? `Shipping ${inr(ship)}.` : "Delivery is priced below."}</span>{!areaOpen && <button type="button" className="co-add co-chg" onClick={() => { setEditArea(true); setTimeout(() => document.getElementById("co-city")?.focus(), 0); }}>Change city</button>}</p> : null;
  const cod = method === "cod" ? COD_FEE : 0;

  // Discount code. The server decides what it is worth, both here and again at checkout.
  const [otpAsk, setOtpAsk] = useState(false), [otpToks, setOtpToks] = useState<Record<string, string>>({}), [otpIn, setOtpIn] = useState(""), [otpMsg, setOtpMsg] = useState("");
  // A phone code proves one number. Keep it per number, so correcting a typo in the phone and going back does not ask for a new code.
  const otpTok = otpToks[f.phone] ?? "", setOtpTok = (tok: string) => setOtpToks((m) => ({ ...m, [f.phone]: tok }));
  const sendOtp = async () => { setOtpMsg("Sending the code…"); const r = await fetch("/api/otp/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: f.phone }) }); const j = r.ok ? await r.clone().json().catch(() => ({})) : {}; if (j.required === false) { setOtpAsk(false); setOtpMsg(""); return; } setOtpMsg(r.ok ? `We sent a 6-digit code to +91 ${f.phone}.` : r.status === 429 ? "Too many codes requested. Please wait a little." : "We could not send the code. Please try again, or pay online."); };
  const checkOtp = async () => { const r = await fetch("/api/otp/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: f.phone, code: otpIn }) }); if (r.ok) { setOtpTok((await r.json()).token); setOtpAsk(false); setFail(""); setOtpMsg(""); } else setOtpMsg(r.status === 429 ? "Too many tries. Please wait a few minutes." : "That code is not right."); };
  // Ask for the code as soon as Cash on delivery is chosen and the number looks right, so Place order does not fail the first time. Once per number.
  const otpAuto = useRef("");
  useEffect(() => {
    if (method !== "cod" || rules.phone(f.phone) || otpTok || otpAuto.current === f.phone) return;
    const t = window.setTimeout(() => { otpAuto.current = f.phone; setOtpAsk(true); sendOtp(); }, 2500); // a pause, so fixing the last digit or switching to online does not send a code
    return () => clearTimeout(t);
  }, [method, f.phone, otpTok]);  // eslint-disable-line react-hooks/exhaustive-deps
  // A message about the order lands at the bottom of the form, so bring it into view when it appears.
  useEffect(() => { if (fail) document.querySelector(".co-fail")?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [fail]);
  // North Rituals: the signed-in customer's live balance (paise) and whether this order spends it. Not combined with a code.
  const [starBal, setStarBal] = useState(0), [starNext, setStarNext] = useState<{ remainingPaise: number; expiresAt: string } | null>(null), [useStars, setUseStars] = useState(false), starAuto = useRef(false); // on by default once, then the customer decides
  useEffect(() => { if (!token) { setStarBal(0); setStarNext(null); return; } fetch("/api/account/stars", { headers: { authorization: `Bearer ${token}` }, cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((d) => { const b = d?.balancePaise ?? 0; setStarBal(b); setStarNext(d?.lots?.[0] ?? null); if (b > 0 && !starAuto.current) { starAuto.current = true; setUseStars(true); } }).catch(() => {}); }, [token]);
  const [code, setCode] = useState(""), [off, setOff] = useState<{ code: string; paise: number } | null>(null), [codeMsg, setCodeMsg] = useState(""), [codeBusy, setCodeBusy] = useState(false), [codeOpen, setCodeOpen] = useState(false);
  async function applyCode(raw: string, quiet = false) {
    const c = raw.trim(); if (!c) return;
    setCodeBusy(true); if (!quiet) setCodeMsg("");
    try {
      // The email and pincode let "first order only" and "once per customer" codes be judged now, not only when the order is placed.
      const r = await fetch("/api/coupon", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: c, items: lines.map((l) => ({ key: l.key, qty: l.qty })), ...(!rules.email(f.email) ? { email: f.email.trim() } : {}), ...(/^[1-9]\d{5}$/.test(f.pincode) ? { pincode: f.pincode } : {}) }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) { setUseStars(false); setOff({ code: d.code, paise: d.discountPaise }); setCode(""); setCodeMsg(""); }
      else if (r.status === 429) setCodeMsg("Too many tries. Please wait a few minutes and try again.");
      else { setOff(null); setCodeMsg(d.error === "min_not_met" ? `This code needs an order of at least ${inr(d.minRupees)}.` : CODE_WHY[d.reason as string] ?? "That code is not valid."); }
    } catch { setCodeMsg("Could not check the code. Try again."); }
    setCodeBusy(false);
  }
  const lineSig = lines.map((l) => `${l.key}:${l.qty}`).join(",");
  useEffect(() => { keyRef.current = crypto.randomUUID(); }, [lineSig, method, off?.code, useStars]);
  useEffect(() => { if (off) applyCode(off.code, true); }, [lineSig]); // eslint-disable-line react-hooks/exhaustive-deps
  // Bundle saving: 5% off one unit of an add-on while something it pairs with is in the bag. A discount code replaces it.
  const typeOf = (l: (typeof lines)[number]) => catalog.find((p) => p.id === l.key.split("-")[0])?.type ?? l.type;
  const bundleOff = lines.reduce((n, l) => l.bundle && bundleEligible(typeOf(l), lines.filter((o) => o.key !== l.key).map(typeOf)) ? n + bundleSaving(l.price) : n, 0);
  const starOff = useStars && !off ? Math.min(starBal / 100, sub) : 0;
  const disc = off ? off.paise / 100 : starOff || bundleOff;
  const codOk = shop.codEnabled && (shop.codMaxRupees === 0 || sub - disc <= shop.codMaxRupees);
  // Ask the server now (not when the button is pressed) whether Cash on delivery is allowed for this customer and total. Unknown or an error means allowed; the real checkout still decides.
  const [codNo, setCodNo] = useState("");
  const goods = Math.max(0, sub - disc), codTotal = goods + ship + COD_FEE, askCod = codOk && !rules.phone(f.phone) && !rules.email(f.email) && /^[1-9]\d{5}$/.test(f.pincode);
  useEffect(() => {
    if (!askCod) { setCodNo(""); return; }
    const ctl = new AbortController();
    const t = window.setTimeout(() => { fetch("/api/cod-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: f.phone, email: f.email.trim(), pincode: f.pincode, goodsRupees: goods, totalRupees: codTotal }), signal: ctl.signal }).then((r) => r.ok ? r.json() : null).then((d) => setCodNo(d && d.ok === false ? String(d.reason) : "")).catch(() => {}); }, 450);
    return () => { window.clearTimeout(t); ctl.abort(); };
  }, [askCod, f.phone, f.email, f.pincode, Math.round(goods), Math.round(codTotal)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if ((!codOk || codNo) && method === "cod") setMethod("online"); }, [codOk, codNo, method]);
  // Pay-online saving: the same function the server prices with. Not combined with a code or North Rituals.
  const payOff = !off && !useStars ? prepaidDiscountPaise(shop, Math.round((sub - disc) * 100)) / 100 : 0, onlineOff = method === "online" ? payOff : 0;
  const total = sub - disc - onlineOff + (shipSettled ? ship : 0) + cod;

  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    // A pasted "+91 98765 43210" or "098765-43210" keeps all ten digits: strip the formatting and the country code first, then cap.
    const v = k === "phone" ? e.target.value.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "").slice(0, 10) : k === "pincode" ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value;
    if (k === "city" || k === "state") auto.current[k] = false;
    setF((x) => ({ ...x, [k]: v }));
    // The phone is judged the moment all ten digits are in, so a typo is caught on the spot and not a step later.
    if (err[k] || (k === "phone" && v.length === 10)) setErr((x) => ({ ...x, [k]: rules[k](v) }));
  };
  const blur = (k: keyof F) => () => setErr((x) => ({ ...x, [k]: rules[k](f[k]) }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (isM && step < 2) return advance(); // on a phone the first two steps just move forward
    const e2 = Object.fromEntries((Object.keys(rules) as (keyof F)[]).map((k) => [k, rules[k](f[k])])) as Record<keyof F, string>;
    setErr(e2);
    const first = FIELD_ORDER.find((k) => e2[k]);
    if (first) { evt("field_error", first); if (first === "city" || first === "state") setEditArea(true); if (isM) setStep(stepOf(first)); setTimeout(() => document.getElementById(`co-${first}`)?.focus(), 0); return; }
    if (typeof navigator !== "undefined" && navigator.onLine === false) { setFail("You look to be offline. Your details and bag are safe. Reconnect and try again."); return; }
    setBusy(true); setFail(""); setFix(null); evt("order_try", method);
    const pressed = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    if (pressed) { const r = pressed.getBoundingClientRect(); try { sessionStorage.setItem("22n-pay-origin", `${Math.round(r.left + r.width / 2)},${Math.round(r.top + r.height / 2)}`); } catch { /* storage blocked */ } }
    let redirecting = false;
    try {
      const r = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ ...f, line2: [f.line2.trim(), landmark.trim() && (/^(near|opp\b|opposite|behind|beside|next to|in front of|above|below)/i.test(landmark.trim()) ? landmark.trim() : `Near ${landmark.trim()}`)].filter(Boolean).join(", ").slice(0, 120), whatsapp: wa, method, idempotencyKey: keyRef.current, items: lines.map((l) => ({ key: l.key, qty: l.qty, ...(l.bundle ? { bundle: true } : {}) })), ...(off ? { coupon: off.code } : useStars && starBal > 0 ? { stars: true } : {}), ...(method === "cod" && otpTok ? { otp: otpTok } : {}), ...(src() ? { src: src() } : {}) }) });
      const d = await r.json();
      if (!r.ok) {
        evt("order_fail", String(d.error ?? "unknown").replace(/[^\w-]/g, "").slice(0, 40));
        keyRef.current = crypto.randomUUID(); // a failed attempt must not be replayed as the same order
        const gone = (key?: string) => () => { setLines((ls) => (key ? ls.filter((x) => x.key !== key) : [])); setFail(""); setFix(null); };
        if (d.error === "phone_unverified") { setOtpTok(""); setOtpAsk(true); setFail("To place a cash on delivery order we need to confirm your phone number."); sendOtp(); }
        else if (d.error === "out_of_stock") {
          loadStock();
          const name = lines.find((l) => l.key === d.lineKey)?.name;
          setFail(`Sorry, ${name ?? "one of your items"} just sold out.`);
          setFix({ label: name ? `Remove ${name} and continue` : "Review my bag", run: name ? gone(d.lineKey) : () => go("Collections", "/collections") });
        } else if (["unknown_item", "unknown_option", "bad_quantity"].includes(d.error)) {
          setFail("Something in your bag is no longer available or has changed.");
          setFix({ label: "Empty my bag and start again", run: () => { gone()(); go("Collections", "/collections"); } });
        } else if (d.error === "invalid" && Array.isArray(d.fields)) {
          const bad = (d.fields as string[]).filter((k): k is keyof F => k in rules);
          setErr((x) => ({ ...x, ...Object.fromEntries(bad.map((k) => [k, rules[k](f[k]) || "Please check this"])) }));
          if (!bad.length) { setFail("Something in your bag is no longer available or has changed."); setFix({ label: "Empty my bag and start again", run: () => { gone()(); go("Collections", "/collections"); } }); }
          else { setFail("Please check the highlighted fields."); if (isM) setStep(stepOf(bad[0])); setTimeout(() => document.getElementById(`co-${bad[0]}`)?.focus(), 0); }
        } else if (d.error === "stars_changed" || d.error === "stars_none" || d.error === "stars_sign_in") { setUseStars(false); setFail("Your North Rituals balance has changed, so the total is different. Please review it and place the order again.");
        } else if (d.error === "coupon_invalid") { setOff(null); setCodeMsg("That code can no longer be used."); setFail("Your discount code is no longer valid, so the total has changed. Please review it and place the order again.");
        } else if (d.error === "empty_cart") { setFail("Your bag is empty."); setFix({ label: "Back to the shop", run: () => go("Collections", "/collections") }); }
        else if (d.error === "cod_unavailable" && d.reason === "first_order_cap") { setFail(`Cash on delivery is available up to ${inr(shop.codFirstMaxRupees)} for first orders. Pay online to continue.`); setFix({ label: "Pay online instead", run: () => { setMethod("online"); setFail(""); setFix(null); } }); }
        else if (d.error === "cod_unavailable") {
          setCodNo(String(d.reason ?? "unavailable"));
          setFail(`${COD_WHY[String(d.reason)] ?? "Cash on delivery is not available for this order."} We switched you to online payment, your details are saved.`);
          setMethod("online");
        }
        else if (d.error === "online_payments_unavailable") { setFail("Online payment is not available right now."); setFix({ label: "Pay with cash on delivery", run: () => { setMethod("cod"); setFail(""); setFix(null); } }); }
        else if (d.error === "cod_limit") { setFail("You have reached the limit for cash on delivery orders today. Please pay online, or write to us and we will help."); setFix({ label: "Pay online instead", run: () => { setMethod("online"); setFail(""); setFix(null); } }); }
        else setFail(d.error === "rate_limited" ? "Too many attempts. Please wait a minute and try again."
          : d.error === "cod_unavailable" ? "Cash on delivery is not available for this order. Please pay online."
          : d.error === "payment_unavailable" ? "The payment page could not be opened. Nothing was charged. Please try again."
          : "Something went wrong. Your bag is safe. Please try again.");
        return;
      }
      placed.current = true; evt("order_ok", method); sfx.bell();
      try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* storage blocked */ }
      try { if (saveHere) localStorage.setItem(DETAILS_KEY, JSON.stringify(f)); else localStorage.removeItem(DETAILS_KEY); } catch { /* storage blocked */ }
      try { sessionStorage.setItem("22n-last-order", JSON.stringify({ ...d, email: f.email, to: { name: f.name, line1: f.line1, line2: f.line2, city: f.city, state: f.state, pincode: f.pincode }, pics: Object.fromEntries(lines.map((l) => [l.name, thumbOf(l)])) })); if (!d.redirectUrl && !d.razorpay) localStorage.removeItem("22n-cart"); /* online: the cart is cleared once the payment is confirmed */ } catch { /* storage blocked */ }
      if (d.razorpay) {
        let outcome: RzpProof | "closed";
        try { outcome = await openRazorpay(d.razorpay, { name: f.name, email: f.email, phone: f.phone }, d.orderId); }
        catch { placed.current = false; setFail("The payment window could not be opened. Nothing was charged. Check your connection and try again."); return; }
        if (outcome === "closed") { placed.current = false; setFail("Payment was not completed. Nothing was charged and your bag is saved. Press the button to try again."); return; }
        // Hand Razorpay's signed receipt to the server so the order is confirmed before the next page opens. If this fails the webhook still confirms it and the order page waits.
        try { await fetch("/api/checkout/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: d.orderId, ...outcome }), signal: AbortSignal.timeout(8000) }); } catch { /* the webhook is the backup */ }
        redirecting = true; router.push(`/order/${d.orderId}`); return;
      }
      if (d.redirectUrl) { redirecting = true; window.location.href = d.redirectUrl; return; } // hosted payment page; the button stays disabled until the browser leaves
      router.push(`/order/${d.orderId}`);
    } catch { setFail("We could not reach the server. Your bag is safe. Please try again."); }
    finally { if (!redirecting) setBusy(false); }
  }

  const field = (k: keyof F, label: React.ReactNode, props: React.InputHTMLAttributes<HTMLInputElement> = {}, pre?: string, hint?: string) => {
    // Same ceilings the server enforces (line 2 leaves room for the landmark that is joined onto it), so a long entry is stopped while typing instead of failing at the end.
    const cap = ({ name: 80, line1: 120, line2: 70, city: 60 } as Partial<Record<keyof F, number>>)[k];
    const input = <input id={`co-${k}`} name={k} value={f[k]} onChange={set(k)} onBlur={blur(k)} aria-invalid={!!err[k]} aria-describedby={err[k] ? `co-${k}-e` : undefined} enterKeyHint="next" maxLength={cap} {...props} />;
    return (
      <div className={`cx-f co-f${err[k] ? " bad" : rules[k](f[k]) === "" && f[k] ? " ok" : ""}`}>
        <label htmlFor={`co-${k}`}>{label}</label>
        {pre ? <div className="co-pre"><span aria-hidden="true">{pre}</span>{input}</div> : input}
        {err[k] ? <small id={`co-${k}-e`} role="alert" className="cx-err">{err[k]}</small> : hint ? <small className="co-hint">{hint}</small> : null}
      </div>
    );
  };

  const sugEl = sug.length > 0 ? (
    <section className="co-sug" aria-labelledby="co-sug-h">
      <h2 id="co-sug-h">Complete the ritual</h2>
      {!off && <p className="co-sug-sub">{BUNDLE_PCT}% off when added to this order</p>}
      <ul>{sug.map((p0) => { const p = { ...p0, price: priceFor(p0, sugScent(p0) ?? 0) }; return <li key={p.id}>
        <span className={`co-th${sugThumb(p).contain ? " co-contain" : ""}`}><img src={sugThumb(p).src} alt="" decoding="async" /></span>
        <span className="co-it"><b>{p.name}</b><span className="co-px">{!off && <s>{inr(p.price)}</s>}<strong>{inr(p.price - (off ? 0 : bundleSaving(p.price)))}</strong></span><small>{!freeShip && sub + p.price >= FREE_AT ? "Adds free shipping · " : ""}+{starsEarnedPaise(Math.round((p.price - (off ? 0 : bundleSaving(p.price))) * 100)) / 100} North Rituals</small></span>
        <button type="button" className="co-sug-add" onClick={() => addSug(p)} aria-label={`Add ${p.name} to your order`}>Add</button>
      </li>; })}</ul>
    </section>
  ) : null;

  const toShop = (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); go("Collections", "/collections"); };
  const pdp = (l: { key: string }) => `/products/${slugFor(l.key.split("-")[0])}`;
  const toPdp = (path: string) => (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); go("Products", path); };

  return (
    <main className={`co${lit ? "" : " co-night"}`} style={lit ? undefined : NIGHT_PAGE}>
      <header className="co-top">
        <button type="button" className="co-hback" aria-label={isM && step > 0 ? "Back to previous step" : "Back to shop"} onClick={(e) => { if (isM && step > 0) { if (window.history.state?.coStep === step) window.history.back(); else goStep(step - 1); } else toShop(e); }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <a href="/collections" className="co-logo" onClick={toShop}>22° North</a>
        <span className="co-htitle" aria-hidden="true">Checkout</span>
      </header>
      {lines.length === 0 ? (
        <section className="co-empty"><h1>Your bag is empty</h1><p>Add something from the shop and come back.</p><a href="/collections" onClick={(e) => { e.preventDefault(); go("Collections", "/collections"); }}>Continue shopping</a></section>
      ) : (
        <>
        <form className="co-grid co-steps" data-step={step} onSubmit={submit} onFocusCapture={(e) => { const id = (e.target as HTMLElement).id; if (id.startsWith("co-")) lastField.current = id.slice(3).replace(/[^\w-]/g, ""); }} noValidate>
                    <div className="co-main">
            <a href="/collections" className="co-add co-tobag" onClick={toShop}>← Continue shopping</a>
            <ol className="co-prog" aria-label="Checkout steps">{["Delivery", "Contact", "Payment"].map((s, i) => <li key={s} className={i < step ? "done" : i === step ? "cur" : ""} aria-current={i === step ? "step" : undefined}><i aria-hidden="true" /><span>{s}</span></li>)}</ol>
            <h1>Checkout</h1>
            <div className="co-recap">
              <button type="button" className="co-rc co-rc0" onClick={() => goStep(0)}><svg className="co-rci" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg><span><small>Deliver to</small><b>{[f.line1, place, f.pincode].filter(Boolean).join(", ")}</b></span><u>Change address</u></button>
              <button type="button" className="co-rc co-rc1" onClick={() => goStep(1)}><svg className="co-rci" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/></svg><span><small>Contact</small><b>{f.name} · +91 {f.phone}</b></span><u>Change</u></button>
            </div>
            <p className="co-guest">{user ? `Signed in as ${user.email}. We use your details to deliver this order. Anything else is your choice, below.` : "No account needed. We use your details to deliver this order. Anything else is your choice, below."}</p>
            {inApp && <p className="co-guest co-inapp" role="note">You are in {inApp}&apos;s built-in browser, where payment apps can fail to open. If paying does not work, open this page in Chrome or Safari. <button type="button" className="co-add" onClick={copyLink}>{copied ? "Link copied" : "Copy link"}</button></p>}
            {remembered && <p className="co-guest co-back">Welcome back. We filled in your details from last time. <button type="button" className="co-add" onClick={forget}>Not you? Clear them</button></p>}
            <fieldset className="co-s co-s1"><legend>Contact</legend>
              {field("name", "Full name", { autoComplete: "name", autoCapitalize: "words" })}
              <div className="co-row2">
                {field("phone", "Mobile number", { type: "tel", autoComplete: "tel-national", inputMode: "numeric", placeholder: "10-digit number" }, "+91", "For delivery updates and cash on delivery confirmation.")}
                {field("email", "Email", { type: "email", autoComplete: "email", inputMode: "email", autoCapitalize: "off", spellCheck: false }, undefined, "For your order receipt.")}
              </div>
            </fieldset>
            <fieldset className="co-s co-s0"><legend>Delivery</legend>
              <div className={areaOpen ? "co-row3" : "co-row1"}>
                {field("pincode", looking ? "Pincode, finding city" : miss ? "Pincode, we could not find the city, please enter it" : "Pincode", { inputMode: "numeric", maxLength: 6, autoComplete: "postal-code" })}
                {!areaOpen && dlvEl}
                {areaOpen && field("city", "City", { autoComplete: "address-level2", autoCapitalize: "words" })}
                {areaOpen && <div className={`co-f cx-f${err.state ? " bad" : ""}`}>
                  <label htmlFor="co-state">State</label>
                  <StatePick value={f.state} onPick={(v) => { setF((x) => ({ ...x, state: v })); auto.current.state = false; setErr((x) => ({ ...x, state: rules.state(v) })); }} onBlur={blur("state")} invalid={!!err.state} />
                  {err.state && <small role="alert" className="cx-err">{err.state}</small>}
                </div>}
              </div>
              {areaOpen && dlvEl}
              {field("line1", "Flat, house no., building", { autoComplete: "address-line1", autoCapitalize: "words", maxLength: 100, placeholder: "e.g. 402, Sunrise Apartments" })}
              {addrOpen ? (
              <div className="co-row2">
                {field("line2", <>Area, street, sector, village <span className="co-opt">(optional)</span></>, { autoComplete: "address-line2", autoCapitalize: "words", maxLength: 70, placeholder: "e.g. Hiranandani Estate, Ghodbunder Rd" })}
                <div className="cx-f co-f"><label htmlFor="co-landmark">Landmark <span className="co-opt">(optional)</span></label><input id="co-landmark" name="landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} autoComplete="off" autoCapitalize="words" maxLength={40} placeholder="e.g. Near Apollo Hospital" enterKeyHint="next" /></div>
              </div>
              ) : <button type="button" className="co-add co-moreaddr" onClick={() => setMoreAddr(true)}><u>+ Add area or landmark</u> <span className="co-opt">Helps the courier find you</span></button>}
            </fieldset>
            <div className="co-opts co-s co-s1">
              <label><input type="checkbox" checked={saveHere} onChange={(e) => setSaveHere(e.target.checked)} /> <span>Remember my details on this device for next time</span></label>
            </div>
            <fieldset className="co-s co-s2"><legend>Payment</legend>
              <div className="co-pays">
                <label className={`co-pay${method === "online" ? " on" : ""}`}><input type="radio" name="m" checked={method === "online"} onChange={() => { setMethod("online"); setFail(""); setFix(null); }} /><svg className="co-pi" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h3" /></svg><span><b>Pay by UPI, cards, netbanking</b><small>{payOff > 0 ? <>Pay online and save <b>{inr(payOff)}</b>.</> : codOk && COD_FEE > 0 ? "No extra fee" : "Secure payment page"}</small></span><i className="co-dot" aria-hidden="true" /></label>
                {codOk && <label className={`co-pay${method === "cod" ? " on" : ""}${codNo ? " off" : ""}`} aria-disabled={codNo ? true : undefined}><input type="radio" name="m" disabled={!!codNo} checked={method === "cod"} onChange={() => { setMethod("cod"); setFail(""); setFix(null); }} /><svg className="co-pi" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6.5" width="18" height="11" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6.5 12h.01M17.5 12h.01" /></svg><span><b>Cash on delivery</b><small>{codNo ? <>{COD_WHY[codNo] ?? "Not available for this order."} Pay online to continue.</> : <>{inr(COD_FEE)} extra, paid to the courier.{shop.codFirstMaxRupees > 0 ? <span className={!askCod && goods > shop.codFirstMaxRupees ? " co-capwarn" : undefined}> {!askCod && goods > shop.codFirstMaxRupees ? `First orders: up to ${inr(shop.codFirstMaxRupees)}, this one is ${inr(goods)}.` : `First orders: up to ${inr(shop.codFirstMaxRupees)}.`}</span> : null}</>}</small></span><i className="co-dot" aria-hidden="true" /></label>}
              </div>
              {shop.codEnabled && !codOk && shop.codMaxRupees > 0 && <p className="co-note">Cash on delivery is for orders up to {inr(shop.codMaxRupees)}. This one is paid online.</p>}
              {lines.some((l) => l.qty >= 20) && <p className="co-note">Need more than 20 of one item, or ordering for a wedding or festival? Write to <a href="mailto:gifts@22north.in">gifts@22north.in</a> and we will quote you.</p>}
            </fieldset>
            {otpAsk && method === "cod" && <div className="co-otp"><TextField label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otpIn} onChange={(e) => setOtpIn(e.target.value.replace(/\D/g, ""))} hint={otpMsg} /><Button size="sm" disabled={otpIn.length !== 6} onClick={checkOtp}>Verify</Button> <Button size="sm" variant="ghost" onClick={sendOtp}>Send again</Button></div>}
            {fail && <p className="co-fail" role="alert">{fail}{fix && <> <button type="button" className="co-add" onClick={fix.run}>{fix.label}</button></>}</p>}
            <div className="co-paydock">
              <button type="button" className="co-dock-bill" onClick={() => setBagOpen(true)} aria-label="View bill details">
                <span className="co-dock-txt"><span className="co-dock-amt">{inr(total)}</span>
                <span className="co-dock-cap">{lines.reduce((n, l) => n + l.qty, 0)} {lines.reduce((n, l) => n + l.qty, 0) === 1 ? "item" : "items"} · {method === "cod" && COD_FEE > 0 ? `incl. ${inr(COD_FEE)} COD fee` : "View bill"}</span></span>
              </button>
              <Button type="submit" size="lg" className="co-paybar" disabled={busy || blocked.length > 0}>{busy ? (method === "cod" ? "Placing order…" : "Opening secure payment…") : isM && step < 2 ? (step === 0 ? "Next: your details" : "Next: payment") : method === "cod" ? "Place order" : "Proceed to Pay"}</Button>
            </div>
            <div className="co-trust-m"><TrustRow cod={method === "cod"} freeAt={FREE_AT} /></div>
          </div>
          <div className="co-side">
          {bagOpen && <div className="co-scrim" onClick={() => setBagOpen(false)} aria-hidden="true" />}
          <aside className={`co-sum${bagOpen || blocked.length > 0 ? " open" : ""}`} aria-label="Order summary">
            <h2><button type="button" className="co-bagtog" aria-expanded={bagOpen || blocked.length > 0} onClick={() => setBagOpen((v) => !v)}>Your bag <span className="co-bagn">{lines.reduce((n, l) => n + l.qty, 0)} {lines.reduce((n, l) => n + l.qty, 0) === 1 ? "item" : "items"}</span><span className="co-bagtot">{inr(total)}</span><svg className="co-bagchev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button></h2>
            {blocked.length > 0 && <p className="co-shortbar" role="status">{blocked.length === 1 ? "One item in your bag is not available in that quantity." : "Some items in your bag are not available in that quantity."} Fix it below to continue. Your details are saved. {blocked.some((l) => stock[l.key] === 0) && <><button type="button" className="co-add" onClick={() => setLines((ls) => ls.filter((x) => stock[x.key] !== 0))}>Remove sold-out items</button>{" "}</>}<Link to="/collections" label="Collections" className="co-add">See what is in stock</Link></p>}
            <div className="co-bagl">
            <ul>{lines.map((l) => <li key={l.key}><a href={pdp(l)} onClick={toPdp(pdp(l))} tabIndex={-1} aria-hidden="true" className={`co-th${thumbOf(l).contain ? " co-contain" : ""}`}><img src={thumbOf(l).src} alt="" /><i aria-hidden="true">{l.qty}</i></a><span className="co-it"><b><a href={pdp(l)} onClick={toPdp(pdp(l))}>{l.name}</a></b><small>{l.option}{l.qty > 1 && <span className="co-each">{inr(l.price)} each</span>}</small>
              {short(l) && <small className="co-short" role="alert">{stock[l.key] === 0 ? "Sold out right now." : `Only ${stock[l.key]} left.`}{stock[l.key] > 0 && <button type="button" className="co-rm" onClick={() => setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, qty: stock[l.key] } : x))}>Take {stock[l.key]}</button>}</small>}
              <span className="co-qty">
                <span className="co-stepper" hidden={stock[l.key] === 0} role="group" aria-label={`Quantity of ${l.name}`}>
                  <button type="button" aria-label={`Decrease quantity of ${l.name}`} disabled={l.qty <= 1} onClick={() => setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, qty: Math.max(1, x.qty - 1) } : x))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg></button>
                  <span aria-live="polite">{l.qty}</span>
                  <button type="button" aria-label={`Increase quantity of ${l.name}`} disabled={l.qty >= 20} onClick={() => setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, qty: Math.min(20, x.qty + 1) } : x))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg></button>
                </span>
                <button type="button" className="co-rm" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>Remove<span className="co-sr"> {l.name}</span></button>
              </span></span><span className="co-price">{inr(l.price * l.qty)}</span></li>)}</ul>
            </div>
            <div className="co-rail">
            <div className="co-bagr">
            <EarnCard hide={blocked.length > 0} stars={starsEarnedPaise(Math.round(sub * 100), Math.round(disc * 100)) / 100} />
            <dl>
              <div><dt>Subtotal</dt><dd>{inr(sub)}</dd></div>
              {disc > 0 && <div><dt>{off ? `Discount (${off.code})` : starOff ? "North Rituals" : "Bundle saving"}</dt><dd>-{inr(disc)}</dd></div>}
              <div><dt>Shipping</dt><dd>{freeShip ? "Free" : !pinOk ? "Enter pincode" : !rateReady ? "Calculating…" : ship ? inr(ship) : "Free"}</dd></div>
              {onlineOff > 0 && <div><dt>Online payment saving</dt><dd>-{inr(onlineOff)}</dd></div>}
              {cod > 0 && <div><dt>Cash on delivery</dt><dd>{inr(cod)}</dd></div>}
              <div className="co-total"><dt>Total</dt><dd>{inr(total)}</dd></div>
            </dl>
            {!freeShip && rateReady && how && <p className="co-note">{how}</p>}
            {!freeShip && <p className="co-note">Add {inr(FREE_AT - sub)} more for free shipping.</p>}
            <div className={`cx-f co-code${!off && !codeOpen && !code && !codeMsg ? " co-code-links" : ""}`}>
              {(off || codeOpen || code || codeMsg) && <label htmlFor="co-code">Discount code</label>}
              {off ? <p className="co-applied"><b>{off.code}</b> applied <button type="button" className="co-add" onClick={() => setOff(null)}>Remove</button></p>
                : !codeOpen && !code && !codeMsg ? <button type="button" className="co-add co-havecode" onClick={() => setCodeOpen(true)}>Have a code?</button>
                : <div className="co-code-row"><input id="co-code" autoFocus={codeOpen && !code} value={code} autoComplete="off" autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode(code); } }} aria-describedby={codeMsg ? "co-code-e" : undefined} />
                  <Button type="button" variant="ghost" disabled={codeBusy || !code.trim()} onClick={() => applyCode(code)}>Apply</Button></div>}
              {starBal > 0 && !off && <label className="co-stars"><input type="checkbox" checked={useStars} onChange={(e) => setUseStars(e.target.checked)} /> <StarMark size={16} /> <span>Use my North Rituals <b>({inr(Math.min(starBal / 100, sub))})</b><small>Goods only, not shipping or fees{method === "online" && prepaidDiscountPaise(shop, Math.round((sub - bundleOff) * 100)) > 0 ? `. Using them replaces the ${inr(prepaidDiscountPaise(shop, Math.round((sub - bundleOff) * 100)) / 100)} online payment saving` : ""}{starBal / 100 > sub ? `. ${inr(starBal / 100 - sub)} stays for next time` : ""}.{starNext && Date.parse(starNext.expiresAt) - Date.now() < 7 * 864e5 ? ` ${starNext.remainingPaise / 100} expire ${new Date(starNext.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}.` : ""}</small></span></label>}
              {starBal > 0 && off && <p className="co-stars"><StarMark size={16} /> <span>A code is applied, and it can’t be combined with North Rituals ({inr(Math.min(starBal / 100, sub))}).</span> <button type="button" className="co-add" onClick={() => { setOff(null); setCode(""); setUseStars(true); }}>Use Rituals instead</button></p>}
              {!token && authSb && <p className="co-stars"><StarMark size={16} /> <button type="button" className="co-add" onClick={() => openAuth("in", undefined, { email: f.email })}>Use North Rituals</button></p>}
              {codeMsg && <small id="co-code-e" role="alert" className="cx-err">{codeMsg}</small>}
            </div>
            {isM && sugEl}
            <Button type="submit" size="lg" block className="co-paysum" disabled={busy || blocked.length > 0}>{busy ? (method === "cod" ? "Placing order…" : "Opening secure payment…") : method === "cod" ? `Place order for ${inr(total)}` : `Pay ${inr(total)}`}</Button>
            <Trust cod={method === "cod"} />
            </div>
            </div>
          </aside>
          {!isM && sugEl}
          </div>
        </form>
        </>
      )}
    </main>
  );
}
