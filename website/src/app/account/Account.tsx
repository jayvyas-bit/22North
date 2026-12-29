"use client";
import { Button, TextField } from "../../ui";
import { inrPaise } from "../../lib/money";
import { priceFor } from "../../site/product-data";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PageChrome from "../../site/PageChrome";
import { useCatalog, useShop } from "../../site/catalog-context";
import Link from "../../site/Link";
import { useAuth, openAuth, type Addr } from "../../site/auth";
import { ENV } from "../../site/env";
import "./account.css";

// The shop asked for a fuller address and the order is still one the customer can change.
const needsAddress = (o: { addressRequested?: boolean; status: string; shipping?: boolean }) => !!o.addressRequested && ["placed", "paid"].includes(o.status) && !o.shipping;
// Plain-words note for a parcel the courier could not deliver (same wording as the Track page).
const issueNote = (o: any) => o.issue === "ndr" && o.status === "shipped" ? `The courier could not deliver${o.attempts > 1 ? ` on ${o.attempts} attempts` : " on the first attempt"}. They usually try again the next working day, so please keep your phone on.` : o.issue === "rto_initiated" ? "The courier could not deliver this parcel and is sending it back to us. Write to us and we will resend it or refund you." : o.issue === "rto_delivered" ? "This parcel has come back to us undelivered. Write to us and we will resend it or refund you." : "";
const LABEL: Record<string, string> = { awaiting_payment: "Waiting for payment", placed: "Placed", paid: "Paid", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded" };
type Tab = "stars" | "orders" | "settings" | "wishlist";
const TABS: [Tab, string][] = [["stars", "North Rituals"], ["orders", "Orders"], ["settings", "Settings"], ["wishlist", "Wishlist"]];
const OLD: Record<string, Tab> = { rewards: "stars", overview: "stars", addresses: "settings", details: "settings" };
// Points are worked out from paid orders, nothing is stored. Change the rule here.
import { StarMark, StarSky } from "../../site/NorthStar";
import { STAR_PERCENT, STAR_DAYS, starsEarnedPaise } from "../../site/stars-rule";
const STEP = ["Placed", "Packed", "Shipped", "Delivered"];
const stepOf = (st: string) => st === "delivered" ? 3 : st === "shipped" ? 2 : st === "packed" ? 1 : ["placed", "paid"].includes(st) ? 0 : -1;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
// A number that counts up to its value (one short rAF; with reduced motion it just shows).
function useCountUp(to: number) {
  const [v, setV] = useState(0), from = useRef(0);
  useEffect(() => {
    if (reduced()) { setV(to); from.current = to; return; }
    const a = from.current, t0 = performance.now(); let raf = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 800), e = 1 - Math.pow(1 - k, 3); setV(Math.round(a + (to - a) * e)); if (k < 1) raf = requestAnimationFrame(tick); else from.current = to; };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return v;
}
const blank: Addr = { id: "", label: "Home", name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" };

export default function Account() {
  const { sb, user, token, ready, profile, save, signedIn } = useAuth();
  const [tab, setTab] = useState<Tab>("stars");
  const [contact, setContact] = useState<{ name: string; phone: string }>({ name: "", phone: "" });
  const [limit, setLimit] = useState(50), [more, setMore] = useState(false), [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState(""), [oerr, setOerr] = useState(""), [toast, setToast] = useState<{ t: string; undo?: () => void; ms: number; id: number } | null>(null), toastTimer = useRef(0), [outBusy, setOutBusy] = useState(false);
  const [recovery, setRecovery] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).get("reset")) setRecovery(true); const raw = location.hash.slice(1), h = (OLD[raw] ?? raw) as Tab; if (TABS.some(([k]) => k === h)) setTab(h); else { try { const m = localStorage.getItem("22n-ac-tab") as Tab; if (TABS.some(([k]) => k === m)) setTab(m); } catch { /* private mode */ } } }, []);
  useEffect(() => { if (ready && !signedIn) openAuth("in", "/account"); }, [ready, signedIn]);
  const load = useCallback(async () => {
    if (!token) return;
    setOerr("");
    try {
      const r = await fetch(`/api/account/orders?limit=${limit}`, { headers: { authorization: `Bearer ${token}` } });
      if (r.ok) { const j = await r.json(); setRows(Array.isArray(j.orders) ? j.orders : []); if (j.contact) setContact(j.contact); setLastAddr(j.lastAddress ?? null); setMore(!!j.more); } else setOerr("We could not load your orders.");
    } catch { setOerr("We could not load your orders."); }
  }, [token, limit]);
  useEffect(() => { load(); }, [load]);
  const flash = (t: string, undo?: () => void) => { window.clearTimeout(toastTimer.current); const ms = undo ? 6000 : 2800; setToast({ t, undo, ms, id: Date.now() }); toastTimer.current = window.setTimeout(() => setToast(null), ms); };
  const [busy, setBusy] = useState(false), [askCancel, setAskCancel] = useState(false), [lastAddr, setLastAddr] = useState<any>(null);
  const act = async (o: any, action: "confirm" | "cancel") => {
    if (busy || !token) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/account/orders/${o.id}`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ action }) });
      const j = r.ok ? await r.clone().json().catch(() => ({})) : {};
      if (r.status === 202 || j.error === "refund_pending") { flash("We are confirming your refund with the bank. If you do not hear from us soon, please write to us."); setAskCancel(false); setDetail(null); await load(); }
      else if (r.ok) { flash(action === "confirm" ? "Thank you. Your order is confirmed." : o.method === "online" ? "Cancelled. Your refund is on its way." : "Your order is cancelled."); setAskCancel(false); setDetail(null); await load(); }
      else { const e = (await r.json().catch(() => ({}))).error; flash(e === "too_late" ? "It is already being packed, so it can no longer be changed here. Please write to us." : e === "refund_failed" ? "We could not send the refund just now, so nothing was cancelled. Please try again, or write to us." : "We could not do that. Please try again."); }
    } catch { flash("We could not do that. Please try again."); }
    setBusy(false);
  };
  const persist = async (patch: any, ok = "Saved.", undo?: () => void) => { (await save(patch)) ? flash(ok, undo) : setErr("We could not save that. Please try again."); };

  // Hooks first: every hook must run on every render, before the early returns below, or signing in changes the hook count and React throws.
  const [stars, setStars] = useState<{ balancePaise: number; lots: { remainingPaise: number; expiresAt: string }[]; history: { kind: "earned" | "spent" | "expired" | "adjusted"; paise: number; at: string; orderId: string | null; note?: string }[] } | null>(null);
  useEffect(() => { if (!token) return; fetch("/api/account/stars", { headers: { authorization: `Bearer ${token}` }, cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => setStars(j && typeof j === "object" ? { balancePaise: Number(j.balancePaise) || 0, lots: Array.isArray(j.lots) ? j.lots : [], history: Array.isArray(j.history) ? j.history : [] } : null)).catch(() => {}); }, [token]);

  const catalog = useCatalog(), shop = useShop();
  const [stock, setStock] = useState<Record<string, number>>({});
  const [lp, setLp] = useState<{ available: boolean; last4: string | null } | null>(null);
  useEffect(() => { if (!token) return; fetch("/api/account/phone", { headers: { authorization: `Bearer ${token}` }, cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => setLp(j && typeof j === "object" ? { available: !!j.available, last4: typeof j.last4 === "string" ? j.last4 : null } : null)).catch(() => {}); }, [token]);
  useEffect(() => { fetch("/api/stock").then((r) => r.ok ? r.json() : {}).then(setStock).catch(() => {}); }, []);
  const [panel, setPanel] = useState<null | "details" | "addresses" | "password" | "mobile" | "email">(null), [all, setAll] = useState(false), [detail, setDetail] = useState<any>(null);

  // The tab underline slides to the chosen tab: measure the button, hand its left and width to CSS.
  const nav = useRef<HTMLElement>(null);
  const place = useCallback(() => { const n = nav.current, b = n?.querySelector<HTMLElement>("[aria-current=page]"); if (n && b) { n.style.setProperty("--x", b.offsetLeft + "px"); n.style.setProperty("--w", b.offsetWidth + "px"); } }, []);
  useLayoutEffect(() => { place(); nav.current?.querySelector<HTMLElement>("[aria-current=page]")?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: reduced() ? "auto" : "smooth" }); }, [tab, ready, signedIn, place]);
  useEffect(() => { addEventListener("resize", place); document.fonts?.ready.then(place); return () => removeEventListener("resize", place); }, [place]);
  const shownBal = useCountUp(stars ? stars.balancePaise / 100 : 0);
  const copyId = (id: string) => { navigator.clipboard?.writeText(id).then(() => flash("Order number copied."), () => flash(id)); };

  if (!ready) return <PageChrome><h1>Your account.</h1></PageChrome>;
  if (!sb || !signedIn) return <PageChrome><h1>Sign in.</h1><p className="cx-lede">Sign in to see your orders, addresses and wishlist.</p><Button onClick={() => openAuth("in", "/account")}>Sign in</Button></PageChrome>;

  const first = (profile.name || contact.name || "").trim().split(/\s+/)[0];
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const addrs = profile.addresses ?? [], wish = profile.wishlist ?? [];
  const thumbs = (lines: any[]) => { const seen = new Set<string>(); const out: { img: string; contain?: boolean }[] = []; for (const l of lines) { const d = catalog.find((c) => c.id === l.productId) ?? catalog.find((c) => c.name === l.name); if (d && !seen.has(d.id)) { seen.add(d.id); out.push({ img: d.cartImg, contain: d.cartContain }); } } return out.slice(0, 3); };
  // Buy again: put each line of an old order back in the bag if the product, scent and stock still exist.
  const reorder = (o: any) => {
    let added = 0, skipped = 0;
    for (const l of o.lines) {
      const d = catalog.find((c) => c.id === l.productId), opt = String(l.option ?? "").split(",")[0].trim();
      const sc = d ? (d.scents.length ? d.scents.find((x) => shop.fragrances[x]?.name === opt) : 0) : undefined;
      if (!d || sc === undefined || stock[`${d.id}-${sc}-0`] === 0) { skipped += l.qty; continue; }
      for (let i = 0; i < Math.min(l.qty, 20); i++) window.dispatchEvent(new CustomEvent("22n-bag-add", { detail: { key: `${d.id}-${sc}-0`, name: d.name, type: d.type, option: (d.scents.length ? (shop.fragrances[sc]?.name ?? "") + ", " : "") + d.size, price: priceFor(d, sc), img: d.cartImg, contain: d.cartContain } }));
      added += l.qty;
    }
    setDetail(null);
    flash(added ? `Added ${added} item${added > 1 ? "s" : ""} to your bag.${skipped ? ` ${skipped} no longer available.` : ""}` : "Those items are no longer available.");
  };
  const bal = stars?.balancePaise ?? 0, next = stars?.lots[0];
  const lvl = (bal >= 50000 ? 3 : bal >= 20000 ? 2 : bal > 0 ? 1 : 0) as 0 | 1 | 2 | 3;
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const go = (k: Tab) => { setTab(k); setAll(false); setPanel(null); history.replaceState(null, "", "#" + k); try { localStorage.setItem("22n-ac-tab", k); } catch { /* private mode */ } };
  const addToBag = (d: any, sc: number) => window.dispatchEvent(new CustomEvent("22n-bag-add", { detail: { key: `${d.id}-${sc}-0`, name: d.name, type: d.type, option: (d.scents.length ? (shop.fragrances[sc]?.name ?? "") + ", " : "") + d.size, price: priceFor(d, sc), img: d.cartImg, contain: d.cartContain } }));
  // Rituals on their way: orders paid for but not yet delivered will earn these once they arrive.
  const coming = (rows ?? []).filter((o) => ["placed", "paid", "packed", "shipped"].includes(o.status));
  const comingPaise = coming.reduce((c: number, o: any) => c + starsEarnedPaise(o.subtotalPaise ?? 0, o.discountPaise ?? 0), 0);
  // Things that need the shopper now: a COD order waiting for their confirmation, a parcel the courier could not deliver.
  const todo = (rows ?? []).filter((o) => (o.method === "cod" && ["placed", "paid"].includes(o.status) && !o.shipping && !o.codConfirmed) || ["ndr", "rto_initiated", "rto_delivered"].includes(o.issue) || needsAddress(o));
  const sName = profile.name || contact.name, sPhone = profile.phone || contact.phone, a0 = addrs[0];
  return (
    <PageChrome>
      <div className="ac">
        <aside className="ac-side">
          <h1 className="ac-hi" aria-live="polite">{first ? `Hi, ${cap(first)}` : rows === null && !oerr ? "\u00A0" : "Welcome"}</h1>
          <nav className="ac-nav" aria-label="Account sections" ref={nav}>
            <span className="ac-ind" aria-hidden="true" />
            {TABS.map(([k, l]) => <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>{k === "stars" && <StarMark size={15} className="ac-nav-ic" />}{l}</button>)}
          </nav>
        </aside>
        <div className="ac-main">
          {recovery && <div className="ac-card"><h3>Set a new password</h3><PasswordForm recovery onDone={() => { setRecovery(false); flash("Password updated."); history.replaceState(null, "", "/account"); }} /></div>}
          {toast && <div key={toast.id} className="ac-toast" role="status" style={{ "--ms": `${toast.ms}ms` } as React.CSSProperties}><span>{toast.t}</span>{toast.undo && <button type="button" className="ac-toast-undo" onClick={() => { window.clearTimeout(toastTimer.current); setToast(null); toast.undo!(); }}>Undo</button>}{toast.undo && <i className="ac-toast-bar" aria-hidden="true" />}</div>}
          {err && <p className="cx-msg cx-bad" role="alert">{err}</p>}

          <div className="ac-pane" key={tab}>
          {tab === "stars" && (
            <>
              <h2 className="ac-vh">North Rituals</h2>
              <div className="ac-hero">
                <div className="ac-hero-l">
                  <p className="ac-cap"><StarMark size={16} className="ac-hero-ic" />North Rituals</p>
                  <p className="ac-big" aria-label={stars === null ? "Loading" : `${bal / 100} North Rituals`}>{stars === null ? <span className="ac-skel ac-skel-n" /> : shownBal}</p>
                  <p className="ac-sub">{bal > 0 ? `${inrPaise(bal)} to spend, 1 ritual = ₹1` : "Earned on your first delivered order"}</p>
                  {comingPaise > 0 && <p className="ac-pend" role="status">+{comingPaise / 100} on the way{coming.length === 1 ? <> when <b>{coming[0].id}</b> arrives</> : <> as your {coming.length} orders arrive</>}</p>}
                  <Link to="/collections" label="Collections" className={`cx-btn cx-btn--sm${bal > 0 ? "" : " ghost"} ac-cta`}>{bal > 0 ? "Spend them at checkout" : "Shop the collection"}</Link>
                </div>
                <dl className="ac-hero-r">
                  <div><dt>Earn</dt><dd>{STAR_PERCENT}% back</dd></div>
                  <div><dt>Valid</dt><dd>{STAR_DAYS} days</dd></div>
                  {next && <div><dt>{stars!.lots.length > 1 ? "First expires" : "Expires"}</dt><dd>{day(next.expiresAt)}</dd></div>}
                </dl>
              </div>
              {all && stars && stars.lots.length > 1 && <><h3 className="ac-h">Expiring</h3><div className="ac-lines2">{stars.lots.map((l, i) => <div className="ac-line" key={i}><span>{l.remainingPaise / 100} North Rituals</span><span className="ac-meta">by {new Date(l.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span></div>)}</div></>}
              <h3 className="ac-h">Activity</h3>
              {stars === null ? null : stars.history.length === 0 ? <ol className="ac-how"><li><b>Shop</b><span>Every order earns {STAR_PERCENT}% back on what you pay for the goods.</span></li><li><b>We deliver</b><span>Your rituals arrive once the parcel is delivered to you.</span></li><li><b>Spend</b><span>1 ritual is ₹1 off your next order. They last {STAR_DAYS} days.</span></li></ol> : (
                <div className="ac-lines2">{(all ? stars.history : stars.history.slice(0, 3)).map((e, i) => { const plus = e.kind === "earned" || (e.kind === "adjusted" && e.paise > 0); return <div className="ac-line" key={i}><span className="ac-meta">{new Date(e.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span><span className="ac-grow">{e.kind === "earned" ? "Earned" : e.kind === "spent" ? "Spent" : e.kind === "adjusted" ? (plus ? "Added" : "Taken back") : "Expired"}{e.orderId ? ` · ${e.orderId}` : ""}</span><b className={plus ? "ac-plus" : ""}>{plus ? "+" : "−"}{Math.abs(e.paise) / 100}</b></div>; })}</div>)}
              {stars && (stars.history.length > 3 || stars.lots.length > 1) && <p className="ac-more"><button type="button" className="ac-ulink" onClick={() => setAll(!all)}>{all ? "Show less" : "Show all activity"}</button></p>}
            </>)}

          {tab === "orders" && (
            <>
              <h2 className="ac-vh">Orders</h2>
              {rows === null ? (oerr ? <div className="ac-blank"><h3>We could not load your orders</h3><Button variant="ghost" size="sm" onClick={load}>Try again</Button></div> : <div className="ac-olist" aria-busy="true" aria-label="Loading your orders">{[0, 1, 2].map((i) => <div className="ac-order ac-order-sk" key={i}><span className="ac-skel ac-skel-t" /><div><span className="ac-skel ac-skel-l" /><span className="ac-skel ac-skel-s" /></div></div>)}</div>) : rows.length === 0 ? <div className="ac-blank"><h3>No orders yet</h3><p>Your orders, tracking and invoices will appear here.</p><Link to="/collections" label="Collections" className="cx-btn cx-btn--sm ghost">Browse the collection</Link></div> : (
                <>
                {todo.length > 0 && <div className="ac-alert" role="status"><p className="ac-alert-h">{todo.length === 1 ? "One order needs you" : `${todo.length} orders need you`}</p>{todo.slice(0, 2).map((o) => <div className="ac-alert-r" key={o.id}><span>{o.issue ? `${o.id}: the courier could not deliver.` : needsAddress(o) ? `${o.id}: please complete your delivery address.` : `${o.id}: confirm it so we can pack it.`}</span><Button size="sm" onClick={() => setDetail(o)}>{o.issue ? "See what to do" : needsAddress(o) ? "Update address" : "Confirm"}</Button></div>)}</div>}
                <div className="ac-olist">{(all ? rows : rows.slice(0, 3)).map((o) => {
                  const n = o.lines.reduce((c: number, l: any) => c + l.qty, 0);
                  return (
                  <div className="ac-order" key={o.id}>
                    <div className="ac-thumbs" aria-hidden="true">{thumbs(o.lines).map((t, i) => <img key={i} src={t.img} alt="" className={t.contain ? "ac-contain" : ""} loading="lazy" decoding="async" />)}</div>
                    <div className="ac-oinfo"><h3><button type="button" className="ac-oid" onClick={() => setDetail(o)} aria-label={`Order ${o.id}, view details`}>{o.id}</button><button type="button" className="ac-copy" aria-label={`Copy order number ${o.id}`} onClick={() => copyId(o.id)}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></svg></button></h3><p className="ac-meta">{new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {n} item{n > 1 ? "s" : ""} · {inrPaise(o.totalPaise)}</p></div>
                    <div className="ac-oside"><span className="ac-status" data-s={o.status}>{LABEL[o.status] ?? o.status}</span>
</div>
                    {stepOf(o.status) >= 0 && <ol className="ac-prog" aria-label={`Progress: ${LABEL[o.status] ?? o.status}`}>{STEP.map((t, i) => <li key={t} data-s={i < stepOf(o.status) || o.status === "delivered" ? "done" : i === stepOf(o.status) ? "now" : "next"}><i aria-hidden="true" /><span>{t}</span></li>)}</ol>}
                    {issueNote(o) && <p className="ac-issue" role="status">{issueNote(o)} <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Order ${o.id}`)}`}>Write to us</a></p>}
                    <div className="ac-oact">
                      {["shipped", "packed"].includes(o.status) && <Link to={`/track?id=${o.id}`} label="Track" className="cx-btn cx-btn--sm">Track order</Link>}
                      {o.status === "delivered" && <Button size="sm" variant="ghost" onClick={() => reorder(o)}>Buy again</Button>}
                      <p className="ac-links">{!["awaiting_payment", "cancelled"].includes(o.status) && <>{!["shipped", "packed"].includes(o.status) && <a href={`/track?id=${o.id}`}>Track</a>}<a href={`/invoice/${o.id}`}>Invoice</a>{["shipped", "delivered"].includes(o.status) && <a href={`/returns/request?id=${o.id}`}>Return</a>}{o.review && <a href={o.review}>Review</a>}</>}</p>
                    </div>
                  </div>); })}</div></>)}
              {rows && rows.length > 3 && <p className="ac-more"><button type="button" className="ac-ulink" onClick={() => setAll(!all)}>{all ? "Show fewer" : "Show all orders"}</button></p>}
              {all && more && <p className="ac-more"><button type="button" className="ac-ulink" onClick={() => setLimit((n) => Math.min(200, n + 50))}>Show older orders</button></p>}
            </>)}

          {tab === "settings" && (
            <>
              <h2 className="ac-vh">Settings</h2>
              <div className="ac-set">
                <div className="ac-sg" data-open={panel === "details" || undefined}><div className="ac-srow"><p className="ac-k">Contact</p><p className="ac-v">{sName || "Add your name"}{sPhone ? <span className="ac-dim"> · {"•••••• " + sPhone.slice(-4)}</span> : null}</p><button type="button" className="ac-edit" aria-expanded={panel === "details"} onClick={() => setPanel(panel === "details" ? null : "details")}>{panel === "details" ? "Close" : "Edit"}</button></div><Fold open={panel === "details"} onClose={() => setPanel(null)}><Details key={`${sName}|${sPhone}`} name={sName} phone={sPhone} email={user!.email ?? ""} onSave={(name, phone) => { persist({ name, phone }, "Details saved."); setPanel(null); }} /></Fold></div>
                <div className="ac-srow"><p className="ac-k">Address</p><p className="ac-v">{a0 ? <>{[a0.line1, a0.city].filter(Boolean).join(", ")}{addrs.length > 1 ? <span className="ac-dim"> · +{addrs.length - 1} more</span> : null}</> : lastAddr?.line1 ? <>{[lastAddr.line1, [lastAddr.city, lastAddr.pincode].filter(Boolean).join(" ")].filter(Boolean).join(", ")}<span className="ac-dim"> · from your last order</span></> : <span className="ac-dim">None saved</span>}</p><span className="ac-acts">{!a0 && lastAddr?.line1 && <button type="button" className="ac-edit" onClick={() => persist({ addresses: [{ id: crypto.randomUUID(), label: "Home", name: lastAddr.name, phone: String(lastAddr.phone ?? "").replace(/\D/g, "").slice(-10), line1: lastAddr.line1, line2: lastAddr.line2 ?? "", city: lastAddr.city, state: lastAddr.state, pincode: lastAddr.pincode }] }, "Address saved.", () => { save({ addresses: [] }).then((k) => flash(k ? "Undone." : "We could not undo that. Please try again.")); })}>Save</button>}<button type="button" className="ac-edit" onClick={() => setPanel("addresses")}>{a0 ? "Manage" : lastAddr?.line1 ? "Other" : "Add"}</button></span></div>
                <div className="ac-sg" data-open={panel === "password" || undefined}><div className="ac-srow"><p className="ac-k">Password</p><p className="ac-v">••••••••</p><button type="button" className="ac-edit" aria-expanded={panel === "password"} onClick={() => setPanel(panel === "password" ? null : "password")}>{panel === "password" ? "Close" : "Change"}</button></div><Fold open={panel === "password"} onClose={() => setPanel(null)}><PasswordForm onDone={() => { flash("Password updated."); setPanel(null); }} /></Fold></div>
                {lp?.available && <div className="ac-srow"><p className="ac-k">Mobile sign-in</p><p className="ac-v">{lp.last4 ? `•••• ${lp.last4}` : <span className="ac-dim">Not set up</span>}</p><button type="button" className="ac-edit" onClick={() => setPanel("mobile")}>{lp.last4 ? "Change" : "Set up"}</button></div>}
                <div className="ac-sg" data-open={panel === "email" || undefined}><div className="ac-srow"><p className="ac-k">Email</p><p className="ac-v">{user!.email}</p><button type="button" className="ac-edit" aria-expanded={panel === "email"} onClick={() => setPanel(panel === "email" ? null : "email")}>{panel === "email" ? "Close" : "Change"}</button></div><Fold open={panel === "email"} onClose={() => setPanel(null)}><EmailForm onDone={() => { flash("Check your inbox to confirm."); setPanel(null); }} /></Fold></div>
                <div className="ac-srow"><p className="ac-k">Help</p><p className="ac-v"><span className="ac-dim">We answer Monday to Saturday, 10am to 6pm.</span></p><span className="ac-acts"><a className="ac-edit" href="mailto:hello@22north.in">Email</a></span></div>
                <div className="ac-srow"><p className="ac-k">Devices</p><p className="ac-v"><span className="ac-dim">Signed in on other phones or browsers?</span></p><button type="button" className="ac-edit" disabled={outBusy} onClick={async () => { setOutBusy(true); const { error } = await sb.auth.signOut({ scope: "others" }); setOutBusy(false); flash(error ? "We could not do that. Please try again." : "Signed out everywhere else."); }}>{outBusy ? "Signing out…" : "Sign out others"}</button></div>
              </div>
              <p className="ac-more ac-signout"><button type="button" className="ac-ulink" onClick={() => sb.auth.signOut().then(() => { try { localStorage.removeItem("22n-cart"); } catch { /* private mode */ } location.assign("/"); })}>Sign out</button></p>
              <p className="ac-more"><button type="button" className="ac-ulink" onClick={() => { const b = new Blob([JSON.stringify({ email: user!.email, profile, orders: rows ?? [] }, null, 2)], { type: "application/json" }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "22-north-my-data.json"; a.click(); URL.revokeObjectURL(a.href); }}>Download my data</button>{" · "}<a className="ac-ulink" href="mailto:hello@22north.in?subject=Delete%20my%20account">Request account deletion</a></p>
              {panel === "addresses" && <Drawer title="Addresses" onClose={() => setPanel(null)}><Addresses addrs={addrs} defName={sName} defPhone={sPhone} onSave={(a) => persist({ addresses: a }, "Addresses saved.")} /></Drawer>}
              {panel === "mobile" && <Drawer title="Mobile sign-in" onClose={() => setPanel(null)}><MobileLink token={token!} last4={lp?.last4 ?? null} onDone={(l4) => { setLp({ available: true, last4: l4 }); flash(l4 ? "Mobile sign-in is on." : "Mobile sign-in removed."); setPanel(null); }} /></Drawer>}
            </>)}

          {tab === "wishlist" && (
            <>
              <h2 className="ac-vh">Wishlist</h2>
              {wish.length === 0 ? <div className="ac-blank"><h3>Nothing saved yet</h3><p>Tap the heart on anything you like and it waits here.</p><Link to="/collections" label="Collections" className="cx-btn cx-btn--sm ghost">Browse the collection</Link></div> : (
                <>
                {wish.some((slug) => { const d = catalog.find((c) => c.slug === slug); return d && stock[`${d.id}-${d.scents.length ? (d.scents.find((x) => stock[`${d.id}-${x}-0`] !== 0) ?? d.scents[0]) : 0}-0`] !== 0; }) && <p className="ac-wall"><Button size="sm" variant="ghost" onClick={() => { let n = 0; for (const slug of wish) { const d = catalog.find((c) => c.slug === slug); if (!d) continue; const sc = d.scents.length ? (d.scents.find((x) => stock[`${d.id}-${x}-0`] !== 0) ?? d.scents[0]) : 0; if (stock[`${d.id}-${sc}-0`] === 0) continue; addToBag(d, sc); n++; } flash(n ? `Added ${n} item${n > 1 ? "s" : ""} to your bag.` : "Nothing available to add."); }}>Add everything available to bag</Button></p>}
                <div className="ac-wgrid">{(all ? wish : wish.slice(0, 6)).map((slug) => { const d = catalog.find((c) => c.slug === slug), sc = d ? (d.scents.length ? (d.scents.find((x) => stock[`${d.id}-${x}-0`] !== 0) ?? d.scents[0]) : 0) : 0, out = !!d && stock[`${d.id}-${sc}-0`] === 0;
                  if (!d) return catalog.length === 0 ? null : (
                    <div className="ac-wcard ac-gone" key={slug}><p>No longer available</p><button type="button" className="ac-ulink" aria-label="Remove unavailable item from wishlist" onClick={() => persist({ wishlist: wish.filter((s) => s !== slug) }, "Removed.")}>Remove</button></div>);
                  return (
                  <div className="ac-wcard" key={slug} data-out={out || undefined}>
                    <Link to={`/products/${slug}`} label={d?.name ?? slug} className="ac-wimg">{d && <img src={d.cartImg} alt="" className={d.cartContain ? "ac-contain" : ""} loading="lazy" decoding="async" />}</Link>
                    <button type="button" className="ac-wx" aria-label={`Remove ${d?.name ?? "unavailable item"} from wishlist`} onClick={() => persist({ wishlist: wish.filter((s) => s !== slug) }, "Removed.")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
                    {d && <p className="ac-wkind">{d.type}</p>}
                    <Link to={`/products/${slug}`} label={d.name} className="ac-wname">{d.name}</Link>
                    {d && <p className="ac-wprice">{out ? "Sold out" : `${inrPaise(priceFor(d, sc) * 100)} · ${d.size}`}</p>}
                    {d && <button type="button" className="ac-wadd" disabled={out} onClick={() => { addToBag(d, sc); flash(`${d.name} is in your bag.`); }}>{out ? "Sold out" : "Add to bag"}</button>}
                  </div>); })}</div></>)}
              {wish.length > 0 && <p className="ac-more ac-keep"><Link to="/collections" label="Collections" className="ac-ulink">Continue browsing</Link></p>}
              {wish.length > 6 && <p className="ac-more"><button type="button" className="ac-ulink" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${wish.length} saved`}</button></p>}
            </>)}
          </div>
          {detail && (
            <Drawer title="Order details" onClose={() => { setDetail(null); setAskCancel(false); }}>
              <div className="ac-od">
                <p className="ac-od-top"><b>{detail.id}</b><span className="ac-status" data-s={detail.status}>{LABEL[detail.status] ?? detail.status}</span></p>
                <p className="ac-meta">Placed {new Date(detail.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} · {detail.method === "cod" ? "Cash on delivery" : "Paid online"}</p>
                {issueNote(detail) && <p className="ac-issue" role="status">{issueNote(detail)} <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Delivery for order ${detail.id}`)}`}>Write to us</a></p>}
                {detail.method === "cod" && ["placed", "paid"].includes(detail.status) && !detail.shipping && (
                  <div className={`ac-od-box ac-od-lead${detail.codConfirmed ? " is-done" : ""}`} role="status">
                    <p className="ac-od-h">{detail.codConfirmed && <svg className="ac-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}{detail.codConfirmed ? "Order confirmed" : "Please confirm your order"}</p>
                    <p>{detail.codConfirmed ? "Thank you. We will pack it shortly and you pay in cash on delivery." : "Confirm so we can pack it. You pay in cash on delivery."}</p>
                    <div className="ac-stack">
                      {!detail.codConfirmed && <Button disabled={busy} onClick={() => act(detail, "confirm")}>Confirm my order</Button>}
                      {askCancel ? <div className="ac-ask"><span>Cancel this order?</span><button type="button" className="ac-ulink ac-danger" disabled={busy} onClick={() => act(detail, "cancel")}>Yes, cancel it</button><button type="button" className="ac-ulink" disabled={busy} onClick={() => setAskCancel(false)}>Keep it</button></div> : <button type="button" className="ac-ulink ac-quiet" disabled={busy} onClick={() => setAskCancel(true)}>Cancel order</button>}
                    </div>
                  </div>
                )}
                <div className="ac-od-lines">{detail.lines.map((l: any, i: number) => <div className="ac-od-line" key={i}><span>{l.name} × {l.qty}{l.option ? <small>{l.option}</small> : null}</span><span>{inrPaise(l.unitPaise * l.qty)}</span></div>)}</div>
                <dl className="ac-od-sum">
                  <div><dt>Subtotal</dt><dd>{inrPaise(detail.subtotalPaise)}</dd></div>
                  {detail.discountPaise > 0 && <div><dt>Discount{detail.couponCode ? ` (${detail.couponCode})` : ""}</dt><dd>−{inrPaise(detail.discountPaise)}</dd></div>}
                  <div><dt>Delivery</dt><dd>{detail.shippingPaise ? inrPaise(detail.shippingPaise) : "Free"}</dd></div>
                  {detail.codFeePaise > 0 && <div><dt>Cash on delivery fee</dt><dd>{inrPaise(detail.codFeePaise)}</dd></div>}
                  <div className="ac-od-total"><dt>Total</dt><dd>{inrPaise(detail.totalPaise)}</dd></div>
                </dl>
                {detail.method === "online" && detail.status === "paid" && !detail.shipping && (
                  <div className="ac-od-box">
                    <p className="ac-od-h">Changed your mind?</p>
                    <p>You can cancel until we pack it. The full {inrPaise(detail.totalPaise)} goes back to the way you paid, usually within 5 to 7 working days.</p>
                    <div className="ac-stack">
                      {askCancel ? <div className="ac-ask"><span>Cancel and refund?</span><button type="button" className="ac-ulink ac-danger" disabled={busy} onClick={() => act(detail, "cancel")}>{busy ? "Refunding…" : "Yes, refund me"}</button><button type="button" className="ac-ulink" disabled={busy} onClick={() => setAskCancel(false)}>Keep it</button></div> : <button type="button" className="ac-ulink ac-quiet" disabled={busy} onClick={() => setAskCancel(true)}>Cancel order and refund</button>}
                    </div>
                  </div>
                )}
                {detail.method === "online" && detail.status === "placed" && <p className="ac-od-box ac-od-note">To cancel this order, <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Cancel order ${detail.id}`)}`}>write to us</a> before it ships.</p>}
                {needsAddress(detail) && <div className="ac-od-box ac-od-lead" role="status"><p className="ac-od-h">Please complete your address</p><p>We need your full address, with house or flat number, street, area and a nearby landmark, before we can pack this order.</p></div>}
                {["placed", "paid"].includes(detail.status) && !detail.shipping && <ShipTo key={detail.id} id={detail.id} token={token!} startEdit={needsAddress(detail)} onSaved={() => { flash("Thank you. Your address is updated and we will pack your order."); setRows((r) => r && r.map((x) => x.id === detail.id ? { ...x, addressRequested: false } : x)); setDetail({ ...detail, addressRequested: false }); }} />}
                {["packed", "shipped"].includes(detail.status) || (["placed", "paid"].includes(detail.status) && detail.shipping) ? <p className="ac-od-box ac-od-note">Need to change the address or cancel? It is already with us, so <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Change order ${detail.id}`)}`}>write to us</a> as soon as you can.</p> : null}
                <div className="ac-act">
                  <Button variant="ghost" onClick={() => reorder(detail)}>Buy again</Button>
                </div>
                <p className="ac-links ac-od-links">{!["awaiting_payment", "cancelled"].includes(detail.status) && <><a href={`/track?id=${detail.id}`}>Track</a><a href={`/invoice/${detail.id}`}>Invoice</a></>}{["shipped", "delivered"].includes(detail.status) && <a href={`/returns/request?id=${detail.id}`}>Return</a>}{detail.review && <a href={detail.review}>Write a review</a>}<a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Order ${detail.id}`)}`}>Email</a>{ENV.PHONE && <a href={`tel:${ENV.PHONE.replace(/[^+\d]/g, "")}`}>Call {ENV.PHONE}</a>}</p>
              </div>
            </Drawer>)}
        </div>
      </div>
    </PageChrome>
  );
}

// A settings row opens its form in place: the row stays, the form grows under it (grid rows 0fr to 1fr), focus moves in, Escape closes.
function Fold({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const [shown, setShown] = useState(open), el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) { setShown(true); const t = window.setTimeout(() => el.current?.querySelector<HTMLElement>("input:not([disabled])")?.focus({ preventScroll: true }), 240); return () => window.clearTimeout(t); }
    const t = window.setTimeout(() => setShown(false), 280); return () => window.clearTimeout(t);
  }, [open]);
  return <div className="ac-fold" data-open={open} ref={el} inert={!open} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}><div className="ac-fold-in">{(open || shown) && children}</div></div>;
}

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null, prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>("input,button:not([disabled]),a[href],select,textarea")]; if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === box.current)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    addEventListener("keydown", k);
    return () => { removeEventListener("keydown", k); document.body.style.overflow = prev; if (opener?.isConnected) opener.focus(); };
  }, [onClose]);
  return createPortal(
    <div className="ac-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ac-drawer" role="dialog" aria-modal="true" aria-labelledby="ac-dt" tabIndex={-1} ref={box}>
        <div className="ac-dh"><h3 id="ac-dt">{title}</h3><button type="button" className="ac-dx" aria-label="Close" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
        <div className="ac-db">{children}</div>
      </div>
    </div>, document.body);
}

const Tile = ({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" className="ac-card ac-tile" onClick={onClick}><h3>{title}</h3><p>{children}</p></button>);

function Details({ name, phone, email, onSave }: { name: string; phone: string; email: string; onSave: (n: string, p: string) => void }) {
  const [n, setN] = useState(name), [p, setP] = useState(phone);
  return (
    <form className="ac-card ac-narrow cx-form" onSubmit={(e) => { e.preventDefault(); onSave(n.trim(), p.trim()); }}>
      <TextField label="Name" id="d-n" autoComplete="name" value={n} onChange={(e) => setN(e.target.value)} />
      <TextField label="Phone" id="d-p" type="tel" inputMode="numeric" autoComplete="tel-national" value={p} onChange={(e) => setP(e.target.value.replace(/\D/g, "").slice(0, 10))} />
      <TextField label="Email" id="d-e" type="email" autoComplete="email" value={email} disabled readOnly />
      <div className="ac-act"><Button type="submit" className="ac-outline">Save details</Button></div>
    </form>);
}

// Link a mobile number so it can be used to sign in: current password, then a code sent to the number.
function ShipTo({ id, token, onSaved, startEdit = false }: { id: string; token: string; onSaved: () => void; startEdit?: boolean }) {
  const [a, setA] = useState<any>(null), [edit, setEdit] = useState(startEdit), [e, setE] = useState(""), [b, setB] = useState(false), [gone, setGone] = useState(false);
  const auth = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  useEffect(() => { fetch(`/api/account/orders/${id}`, { headers: auth, cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => setA(j?.address ?? null)).catch(() => {}); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a || gone) return null;
  const set = (k: string) => (ev: React.ChangeEvent<HTMLInputElement>) => setA({ ...a, [k]: k === "pincode" ? ev.target.value.replace(/\D/g, "").slice(0, 6) : k === "phone" ? ev.target.value.replace(/\D/g, "").slice(-10) : ev.target.value });
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (b) return;
    if (!/^[6-9]\d{9}$/.test(a.phone) || !/^[1-9]\d{5}$/.test(a.pincode) || ![a.name, a.line1, a.city, a.state].every((x: string) => x?.trim())) { setE("Please fill in every field, with a 10-digit mobile number and a 6-digit pincode."); return; }
    setB(true); setE("");
    try {
      const r = await fetch(`/api/account/orders/${id}`, { method: "POST", headers: auth, body: JSON.stringify({ action: "address", address: { name: a.name, phone: a.phone, line1: a.line1, line2: a.line2 ?? "", city: a.city, state: a.state, pincode: a.pincode } }) });
      if (r.ok) { setEdit(false); onSaved(); }
      else if ((await r.json().catch(() => ({}))).error === "too_late") { setGone(true); } else setE("We could not save that. Please try again.");
    } catch { setE("We could not save that. Please try again."); }
    setB(false);
  };
  if (!edit) return <div className="ac-od-box"><div className="ac-ship"><div><p className="ac-od-h">Delivering to</p><p>{a.name} · {a.phone}<br />{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</p></div><button type="button" className="ac-ulink" onClick={() => setEdit(true)}>Change</button></div></div>;
  return (
    <form className="ac-od-box cx-form" noValidate onSubmit={save}>
      <p className="ac-od-h">Delivery address</p>
      <TextField label="Full name" id="so-n" autoComplete="name" value={a.name} onChange={set("name")} />
      <div className="ac-pair">
        <TextField label="Phone" id="so-p" type="tel" inputMode="numeric" maxLength={10} value={a.phone} onChange={set("phone")} />
        <TextField label="Pincode" id="so-z" inputMode="numeric" maxLength={6} value={a.pincode} onChange={set("pincode")} />
      </div>
      <TextField label="Address line 1" id="so-1" autoComplete="address-line1" value={a.line1} onChange={set("line1")} />
      <TextField label="Address line 2" id="so-2" autoComplete="address-line2" value={a.line2 ?? ""} onChange={set("line2")} />
      <div className="ac-pair">
        <TextField label="City" id="so-c" value={a.city} onChange={set("city")} />
        <TextField label="State" id="so-s" value={a.state} onChange={set("state")} />
      </div>
      {e && <p className="cx-msg cx-bad" role="alert">{e}</p>}
      <div className="ac-stack"><Button type="submit" disabled={b}>Save address</Button><button type="button" className="ac-ulink ac-quiet" disabled={b} onClick={() => setEdit(false)}>Discard changes</button></div>
    </form>
  );
}

function MobileLink({ token, last4, onDone }: { token: string; last4: string | null; onDone: (l4: string | null) => void }) {
  const { sb, user } = useAuth();
  const [cur, setCur] = useState(""), [ph, setPh] = useState(""), [code, setCode] = useState(""), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [e, setE] = useState("");
  const auth = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  async function check() { const { error } = await sb!.auth.signInWithPassword({ email: user?.email ?? "", password: cur }); return !error; }
  return (
    <form className="ac-card ac-narrow cx-form" noValidate onSubmit={async (ev) => {
      ev.preventDefault(); setE("");
      if (!/^[6-9]\d{9}$/.test(ph)) { setE("Enter your 10-digit mobile number."); return; }
      setBusy(true);
      try {
        if (!sent) {
          if (!(await check())) { setE("That is not your current password."); return; }
          const r = await fetch("/api/otp/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: ph }) });
          if (r.status === 429) setE("Too many tries. Please wait a little and try again."); else if (!r.ok) setE("We could not send the code. Please try again."); else setSent(true);
        } else {
          const r = await fetch("/api/account/phone", { method: "POST", headers: auth, body: JSON.stringify({ phone: ph, code }) });
          if (r.ok) onDone(ph.slice(-4)); else setE(r.status === 409 ? "That number is already linked to another account." : r.status === 429 ? "Too many tries. Please wait a little." : "That code did not work.");
        }
      } finally { setBusy(false); }
    }}>
      <p className="ac-meta">{last4 ? `Now linked: •••• ${last4}. ` : ""}We text a code to the number to prove it is yours. After that you can sign in with the number and a code instead of your password.</p>
      {!sent && <TextField label="Current password" id="m-cpw" type="password" autoComplete="current-password" value={cur} onChange={(x) => setCur(x.target.value)} />}
      <TextField label="Mobile number" id="m-ph" type="tel" inputMode="numeric" autoComplete="tel-national" value={ph} disabled={sent} onChange={(x) => setPh(x.target.value.replace(/\D/g, "").slice(0, 10))} />
      {sent && <TextField label="Code we sent you" id="m-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(x) => setCode(x.target.value.replace(/\D/g, "").slice(0, 6))} />}
      <div className="ac-act"><Button type="submit" className="ac-outline" disabled={busy || (sent && code.length !== 6)}>{sent ? "Link this number" : "Send code"}</Button></div>
      {last4 && <p className="ac-more"><button type="button" className="ac-ulink" onClick={async () => { const r = await fetch("/api/account/phone", { method: "DELETE", headers: auth }); if (r.ok) onDone(null); else setE("We could not remove it. Try again."); }}>Remove mobile sign-in</button></p>}
      {e && <p className="cx-msg cx-bad" role="alert">{e}</p>}
    </form>);
}

function EmailForm({ onDone }: { onDone: () => void }) {
  const { sb, user } = useAuth();
  const [pw, setPw] = useState(""), [em, setEm] = useState(""), [e, setE] = useState(""), [busy, setBusy] = useState(false);
  return (
    <form className="cx-form" noValidate onSubmit={async (ev) => {
      ev.preventDefault(); if (busy) return;
      const next = em.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next)) { setE("Enter a valid email address."); return; }
      if (next === (user?.email ?? "").toLowerCase()) { setE("That is already your email."); return; }
      if (!pw) { setE("Enter your current password."); return; }
      setBusy(true); setE("");
      // A stolen session alone must not be able to take over the account: prove the password first, like a password change.
      const ok = await sb!.auth.signInWithPassword({ email: user?.email ?? "", password: pw });
      if (ok.error) { setBusy(false); setE("That is not your current password."); return; }
      const { error } = await sb!.auth.updateUser({ email: next }, { emailRedirectTo: `${location.origin}/account` });
      setBusy(false);
      if (error) { setE(/already|registered/i.test(error.message) ? "That email already has an account." : "We could not change it. Please try again."); return; }
      setPw(""); setEm(""); onDone();
    }}>
      <p className="ac-od-box ac-od-note">We email a link to the new address. Your email only changes once you open it. Orders and North Rituals already earned stay with your old address, so <a href="mailto:hello@22north.in?subject=Move%20my%20orders%20to%20a%20new%20email">write to us</a> after changing it and we will move them across.</p>
      <TextField label="New email" id="d-em" type="email" autoComplete="email" value={em} onChange={(x) => setEm(x.target.value)} />
      <TextField label="Current password" id="d-epw" type="password" autoComplete="current-password" value={pw} onChange={(x) => setPw(x.target.value)} />
      <div className="ac-stack"><Button type="submit" disabled={busy}>Send confirmation link</Button></div>
      {e && <p className="cx-msg cx-bad" role="alert">{e}</p>}
    </form>);
}

function PasswordForm({ onDone, recovery }: { onDone: () => void; recovery?: boolean }) {
  const { sb, user } = useAuth();
  const [cur, setCur] = useState(""), [pw, setPw] = useState(""), [e, setE] = useState(""), [busy, setBusy] = useState(false);
  return (
    <form className="cx-form" onSubmit={async (ev) => {
      ev.preventDefault(); if (busy) return;
      if (!recovery && !cur) { setE("Enter your current password."); return; }
      if (pw.length < 8) { setE("Use at least 8 characters."); return; }
      setBusy(true);
      // A stolen session alone must not be able to change the password: prove the current one first (the emailed recovery link is its own proof).
      if (!recovery) { const { error } = await sb!.auth.signInWithPassword({ email: user?.email ?? "", password: cur }); if (error) { setBusy(false); setE("That is not your current password."); return; } }
      const { error } = await sb!.auth.updateUser({ password: pw });
      if (error) { setBusy(false); setE("We could not change it. Try again, or use Forgot password."); return; }
      await sb!.auth.signOut({ scope: "others" }).catch(() => {}); // every other device has to sign in again
      setBusy(false); setCur(""); setPw(""); setE(""); onDone();
    }}>
      {!recovery && <TextField label="Current password" id="d-cpw" type="password" autoComplete="current-password" value={cur} onChange={(x) => setCur(x.target.value)} />}
      <TextField label="New password" id="d-pw" type="password" autoComplete="new-password" hint="At least 8 characters." value={pw} onChange={(x) => setPw(x.target.value)} />
      <div className="ac-act"><Button type="submit" className="ac-outline" disabled={busy}>Update password</Button></div>
      {e && <p className="cx-msg cx-bad" role="alert">{e}</p>}
    </form>);
}

function Addresses({ addrs, defName, defPhone, onSave }: { addrs: Addr[]; defName: string; defPhone: string; onSave: (a: Addr[]) => void }) {
  const [edit, setEdit] = useState<Addr | null>(null), [del, setDel] = useState<string | null>(null), [er, setEr] = useState<Record<string, string>>({});
  const set = (k: keyof Addr) => (e: React.ChangeEvent<HTMLInputElement>) => setEdit({ ...edit!, [k]: k === "pincode" ? e.target.value.replace(/\D/g, "").slice(0, 6) : k === "phone" ? e.target.value.replace(/\D/g, "").slice(0, 10) : e.target.value });
  if (edit) return (
    <form className="ac-card ac-narrow cx-form" noValidate onSubmit={(e) => { e.preventDefault(); const v: Record<string, string> = {}; if (!edit.name.trim()) v.name = "Please enter the full name."; if (edit.phone.length !== 10) v.phone = "Enter a 10-digit mobile number."; if (!edit.line1.trim()) v.line1 = "Please enter the address."; if (!edit.city.trim()) v.city = "Please enter the city."; if (!edit.state.trim()) v.state = "Please enter the state."; if (!/^[1-9]\d{5}$/.test(edit.pincode)) v.pincode = "Enter a 6-digit pincode."; setEr(v); if (Object.keys(v).length) { document.getElementById("ad-" + ({ name: "n", phone: "p", line1: "1", city: "c", state: "s", pincode: "z" } as Record<string, string>)[Object.keys(v)[0]])?.focus(); return; } const a = edit.id ? edit : { ...edit, id: crypto.randomUUID() }; onSave(addrs.some((x) => x.id === a.id) ? addrs.map((x) => (x.id === a.id ? a : x)) : [...addrs, a]); setEdit(null); setEr({}); }}>
      <h3>{edit.id ? "Edit address" : "New address"}</h3>
      <TextField label="Label (Home, Work…)" id="ad-l" value={edit.label} onChange={set("label")} />
      <TextField label="Full name" id="ad-n" error={er.name} autoComplete="name" value={edit.name} onChange={set("name")} />
      <TextField label="Phone" id="ad-p" error={er.phone} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={edit.phone} onChange={set("phone")} />
      <TextField label="Address line 1" id="ad-1" error={er.line1} autoComplete="address-line1" value={edit.line1} onChange={set("line1")} />
      <TextField label="Address line 2" id="ad-2" autoComplete="address-line2" value={edit.line2} onChange={set("line2")} />
      <TextField label="City" id="ad-c" error={er.city} autoComplete="address-level2" value={edit.city} onChange={set("city")} />
      <TextField label="State" id="ad-s" error={er.state} autoComplete="address-level1" value={edit.state} onChange={set("state")} />
      <TextField label="Pincode" id="ad-z" error={er.pincode} inputMode="numeric" autoComplete="postal-code" maxLength={6} pattern="[1-9][0-9]{5}" value={edit.pincode} onChange={set("pincode")} />
      <div className="ac-row"><Button type="submit">Save address</Button><Button type="button" variant="ghost" onClick={() => { setEdit(null); setEr({}); }}>Cancel</Button></div>
    </form>);
  return (
    <>
      {addrs.length === 0 && <div className="ac-card ac-blank ac-narrow"><h3>No saved addresses yet</h3><p>Save one and checkout fills it in for you.</p></div>}
      <div className="ac-list ac-narrow">{addrs.map((a, i) => (
        <div className="ac-card" key={a.id}>
          <div className="ac-row"><h3>{a.label || "Address"}</h3>{i === 0 && <span className="ac-pill">Default</span>}</div>
          <p>{a.name}, {a.phone}<br />{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</p>
          <p className="ac-links">
            <button type="button" onClick={() => setEdit(a)}>Edit</button>
            {i > 0 && <button type="button" onClick={() => onSave([a, ...addrs.filter((x) => x.id !== a.id)])}>Make default</button>}
            {del === a.id
              ? <><button type="button" onClick={() => { onSave(addrs.filter((x) => x.id !== a.id)); setDel(null); }}>Yes, delete</button><button type="button" onClick={() => setDel(null)}>Keep</button></>
              : <button type="button" onClick={() => setDel(a.id)}>Delete</button>}
          </p>
        </div>))}</div>
      <div className="ac-act ac-narrow"><Button className="ac-outline" onClick={() => setEdit({ ...blank, name: defName, phone: defPhone })}>Add an address</Button></div>
    </>);
}
