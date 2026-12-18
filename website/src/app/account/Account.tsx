"use client";
import { Button, TextField } from "../../ui";
import { inrPaise } from "../../lib/money";
import { useCallback, useEffect, useState } from "react";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import { useAuth, openAuth, type Addr } from "../../site/auth";
import "./account.css";

const LABEL: Record<string, string> = { awaiting_payment: "Waiting for payment", placed: "Placed", paid: "Paid", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded" };
type Tab = "overview" | "orders" | "addresses" | "details" | "wishlist";
const TABS: [Tab, string][] = [["overview", "Overview"], ["orders", "Orders"], ["addresses", "Addresses"], ["details", "Details"], ["wishlist", "Wishlist"]];
const blank: Addr = { id: "", label: "Home", name: "", phone: "", line1: "", line2: "", city: "", state: "", pincode: "" };

export default function Account() {
  const { sb, user, token, ready, profile, save, signedIn } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const [rows, setRows] = useState<any[] | null>(null), [err, setErr] = useState(""), [msg, setMsg] = useState("");
  const [recovery, setRecovery] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).get("reset")) setRecovery(true); const h = location.hash.slice(1) as Tab; if (TABS.some(([k]) => k === h)) setTab(h); }, []);
  useEffect(() => { if (ready && sb && !signedIn) openAuth("in", "/account"); }, [ready, sb, signedIn]);
  const load = useCallback(async () => {
    if (!token) return;
    const r = await fetch("/api/account/orders", { headers: { authorization: `Bearer ${token}` } });
    if (r.ok) setRows((await r.json()).orders); else setErr("We could not load your orders.");
  }, [token]);
  useEffect(() => { load(); }, [load]);
  const flash = (t: string) => { setMsg(t); setTimeout(() => setMsg(""), 2500); };
  const persist = async (patch: any, ok = "Saved.") => { (await save(patch)) ? flash(ok) : setErr("We could not save that. Please try again."); };

  if (!ready) return <PageChrome><h1>Your account.</h1></PageChrome>;
  if (!sb) return <PageChrome><h1>Your account.</h1><p className="cx-lede">Sign-in is not switched on yet. You can still <Link to="/track" label="Track" className="cx-link">track an order</Link> with its number and email.</p></PageChrome>;
  if (!signedIn) return <PageChrome><h1>Sign in.</h1><p className="cx-lede">Sign in to see your orders, addresses and wishlist.</p><Button onClick={() => openAuth("in", "/account")}>Sign in</Button></PageChrome>;

  const first = (profile.name || user!.email || "").split(/[ @]/)[0];
  const addrs = profile.addresses ?? [], wish = profile.wishlist ?? [];
  return (
    <PageChrome>
      <div className="ac">
        <h1>{first ? `Hello, ${first}.` : "Your account."}</h1>
        <nav className="ac-tabs" aria-label="Account sections">
          {TABS.map(([k, l]) => <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => { setTab(k); history.replaceState(null, "", "#" + k); }}>{l}{k === "orders" && rows?.length ? ` (${rows.length})` : ""}</button>)}
          <button type="button" className="ac-out" onClick={() => sb.auth.signOut().then(() => location.assign("/"))}>Sign out</button>
        </nav>
        {recovery && <div className="ac-card"><h3>Set a new password</h3><PasswordForm onDone={() => { setRecovery(false); flash("Password updated."); history.replaceState(null, "", "/account"); }} /></div>}
        {msg && <p className="ac-toast" role="status">{msg}</p>}
        {err && <p className="cx-msg cx-bad" role="alert">{err}</p>}

        {tab === "overview" && (
          <div className="ac-grid">
            <Tile title="Orders" onClick={() => setTab("orders")}>{rows === null ? "Loading…" : rows.length ? `${rows.length} order${rows.length > 1 ? "s" : ""}. Latest: ${LABEL[rows[0].status] ?? rows[0].status}.` : "No orders yet."}</Tile>
            <Tile title="Addresses" onClick={() => setTab("addresses")}>{addrs.length ? `${addrs.length} saved. Checkout fills in the first one for you.` : "Save an address for faster checkout."}</Tile>
            <Tile title="Details" onClick={() => setTab("details")}>{profile.name || "Add your name"}<br />{user!.email}</Tile>
            <Tile title="Wishlist" onClick={() => setTab("wishlist")}>{wish.length ? `${wish.length} saved item${wish.length > 1 ? "s" : ""}.` : "Nothing saved yet."}</Tile>
          </div>)}

        {tab === "orders" && (rows === null ? <p className="cx-lede">Loading…</p> : rows.length === 0 ? <p className="cx-lede">No orders under this email yet. <Link to="/collections" label="Collections" className="cx-link">Browse the collection</Link>.</p> : (
          <div className="ac-list">{rows.map((o) => (
            <div className="ac-card" key={o.id}>
              <div className="ac-row"><h3>{o.id}</h3><span className="ac-pill">{LABEL[o.status] ?? o.status}</span></div>
              <p>{new Date(o.createdAt).toLocaleDateString("en-IN")} · {inrPaise(o.totalPaise)}</p>
              <ul className="cx-list">{o.lines.map((l: any, i: number) => <li key={i}><span>{l.name}</span><span>× {l.qty}</span></li>)}</ul>
              <p className="ac-links"><a href={`/track?id=${o.id}`}>Track</a>{!["awaiting_payment", "cancelled"].includes(o.status) && <a href={`/invoice/${o.id}?email=${encodeURIComponent(user!.email ?? "")}`}>Invoice</a>}{o.trackingRef && <span>Tracking: <b>{o.trackingRef}</b></span>}</p>
            </div>))}</div>))}

        {tab === "addresses" && <Addresses addrs={addrs} defName={profile.name ?? ""} onSave={(a) => persist({ addresses: a }, "Addresses saved.")} />}
        {tab === "details" && (
          <>
            <Details name={profile.name ?? ""} phone={profile.phone ?? ""} email={user!.email ?? ""} onSave={(name, phone) => persist({ name, phone }, "Details saved.")} />
            <div className="ac-card"><h3>Password</h3><PasswordForm onDone={() => flash("Password updated.")} /></div>
          </>)}
        {tab === "wishlist" && (wish.length === 0 ? <p className="cx-lede">Nothing saved yet. Tap “Save for later” on any product.</p> : (
          <div className="ac-list">{wish.map((slug) => (
            <div className="ac-card ac-row" key={slug}><Link to={`/products/${slug}`} label={slug} className="cx-link">{slug.replace(/-/g, " ")}</Link>
              <button type="button" className="ac-x" onClick={() => persist({ wishlist: wish.filter((s) => s !== slug) }, "Removed.")}>Remove</button></div>))}</div>))}
      </div>
    </PageChrome>
  );
}

const Tile = ({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" className="ac-card ac-tile" onClick={onClick}><h3>{title}</h3><p>{children}</p></button>);

function Details({ name, phone, email, onSave }: { name: string; phone: string; email: string; onSave: (n: string, p: string) => void }) {
  const [n, setN] = useState(name), [p, setP] = useState(phone);
  return (
    <form className="ac-card cx-form" onSubmit={(e) => { e.preventDefault(); onSave(n.trim(), p.trim()); }}>
      <h3>Your details</h3>
      <TextField label="Name" id="d-n" autoComplete="name" value={n} onChange={(e) => setN(e.target.value)} />
      <TextField label="Phone" id="d-p" type="tel" inputMode="numeric" autoComplete="tel-national" value={p} onChange={(e) => setP(e.target.value.replace(/\D/g, "").slice(0, 10))} />
      <TextField label="Email" id="d-e" value={email} disabled readOnly />
      <Button type="submit">Save details</Button>
    </form>);
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const { sb } = useAuth();
  const [pw, setPw] = useState(""), [e, setE] = useState("");
  return (
    <form className="cx-form" onSubmit={async (ev) => { ev.preventDefault(); if (pw.length < 8) { setE("Use at least 8 characters."); return; } const { error } = await sb!.auth.updateUser({ password: pw }); if (error) setE("We could not change it. Try signing in again first."); else { setPw(""); setE(""); onDone(); } }}>
      <TextField label="New password" id="d-pw" type="password" autoComplete="new-password" value={pw} onChange={(x) => setPw(x.target.value)} />
      <Button type="submit">Update password</Button>
      {e && <p className="cx-msg cx-bad" role="alert">{e}</p>}
    </form>);
}

function Addresses({ addrs, defName, onSave }: { addrs: Addr[]; defName: string; onSave: (a: Addr[]) => void }) {
  const [edit, setEdit] = useState<Addr | null>(null);
  const set = (k: keyof Addr) => (e: React.ChangeEvent<HTMLInputElement>) => setEdit({ ...edit!, [k]: k === "pincode" ? e.target.value.replace(/\D/g, "").slice(0, 6) : k === "phone" ? e.target.value.replace(/\D/g, "").slice(0, 10) : e.target.value });
  if (edit) return (
    <form className="ac-card cx-form" onSubmit={(e) => { e.preventDefault(); const a = edit.id ? edit : { ...edit, id: crypto.randomUUID() }; onSave(addrs.some((x) => x.id === a.id) ? addrs.map((x) => (x.id === a.id ? a : x)) : [...addrs, a]); setEdit(null); }}>
      <h3>{edit.id ? "Edit address" : "New address"}</h3>
      <TextField label="Label (Home, Work…)" id="ad-l" value={edit.label} onChange={set("label")} />
      <TextField label="Full name" id="ad-n" required autoComplete="name" value={edit.name} onChange={set("name")} />
      <TextField label="Phone" id="ad-p" required type="tel" inputMode="numeric" value={edit.phone} onChange={set("phone")} />
      <TextField label="Address line 1" id="ad-1" required autoComplete="address-line1" value={edit.line1} onChange={set("line1")} />
      <TextField label="Address line 2" id="ad-2" autoComplete="address-line2" value={edit.line2} onChange={set("line2")} />
      <TextField label="City" id="ad-c" required autoComplete="address-level2" value={edit.city} onChange={set("city")} />
      <TextField label="State" id="ad-s" required autoComplete="address-level1" value={edit.state} onChange={set("state")} />
      <TextField label="Pincode" id="ad-z" required inputMode="numeric" value={edit.pincode} onChange={set("pincode")} />
      <div className="ac-row"><Button type="submit">Save address</Button><Button type="button" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button></div>
    </form>);
  return (
    <>
      {addrs.length === 0 && <p className="cx-lede">No saved addresses yet.</p>}
      <div className="ac-list">{addrs.map((a, i) => (
        <div className="ac-card" key={a.id}>
          <div className="ac-row"><h3>{a.label || "Address"}</h3>{i === 0 && <span className="ac-pill">Default</span>}</div>
          <p>{a.name}, {a.phone}<br />{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</p>
          <p className="ac-links">
            <button type="button" onClick={() => setEdit(a)}>Edit</button>
            {i > 0 && <button type="button" onClick={() => onSave([a, ...addrs.filter((x) => x.id !== a.id)])}>Make default</button>}
            <button type="button" onClick={() => onSave(addrs.filter((x) => x.id !== a.id))}>Delete</button>
          </p>
        </div>))}</div>
      <div style={{ marginTop: 20 }}><Button onClick={() => setEdit({ ...blank, name: defName })}>Add an address</Button></div>
    </>);
}
