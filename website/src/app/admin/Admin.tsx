"use client";
import { Ic } from "./Icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { browserSupabase } from "../../site/supabase-browser";
import { Dashboard, Orders, Customers, Inventory, Messages, Coupons, Reviews, Activity, Settings, type Api } from "./AdminViews";
import Products from "./Products";
import Shipping from "./Shipping";
import ManualOrder from "./ManualOrder";
import Reports from "./Reports";
import Returns from "./Returns";
import Setup from "./Setup";
import Team from "./Team";
import { MfaEnroll, MfaVerify } from "./Mfa";
import PackList from "./PackList";
import Palette from "./Palette";
import "./admin.css";

type Tab = "dashboard" | "orders" | "manual" | "pack" | "reports" | "returns" | "customers" | "inventory" | "products" | "shipping" | "messages" | "coupons" | "reviews" | "activity" | "settings" | "setup" | "team";
const SECTIONS: [string, string, Tab[]][] = [["Home", "dashboard", ["dashboard"]], ["Orders", "orders", ["orders", "pack", "manual", "returns"]], ["Products", "products", ["products", "inventory", "coupons", "reviews"]], ["Customers", "customers", ["customers", "messages"]], ["Analytics", "reports", ["reports", "activity"]], ["Settings", "settings", ["shipping", "team", "settings", "setup"]]];
const WARM: Partial<Record<Tab, string>> = { dashboard: "/api/admin/orders?view=dashboard", orders: "/api/admin/orders?page=1&status=&q=", customers: "/api/admin/orders?view=customers", inventory: "/api/admin/inventory", messages: "/api/admin/messages", coupons: "/api/admin/coupons", reviews: "/api/admin/reviews", activity: "/api/admin/activity", products: "/api/admin/products" };
const TABS: [Tab, string][] = [["dashboard", "Dashboard"], ["orders", "Orders"], ["pack", "Pack list"], ["manual", "New order"], ["reports", "Reports"], ["customers", "Customers"], ["inventory", "Inventory"], ["products", "Products"], ["shipping", "Shipping and COD"], ["messages", "Messages"], ["returns", "Returns"], ["coupons", "Coupons"], ["reviews", "Reviews"], ["activity", "Activity"], ["team", "Team"], ["settings", "Settings"], ["setup", "Setup check"]];

export default function Admin() {
  const sb = browserSupabase();
  const [token, setToken] = useState<string | null>(null), [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard"), [menu, setMenu] = useState(false);
  const [ov, setOv] = useState<{ counts: Record<string, number>; badges: Record<string, number> } | null>(null), [tick, setTick] = useState(0), [me, setMe] = useState(""), [role, setRole] = useState<"owner" | "staff">("owner"), [denied, setDenied] = useState(false), [gate, setGate] = useState<null | "verify" | "enroll">(null), [recovering, setRecovering] = useState(false);
  const [toast, setToast] = useState<{ t: string; bad?: boolean } | null>(null);
  const [q, setQ] = useState(""); // search carried from Customers to Orders
  const [pal, setPal] = useState(false), [slim, setSlim] = useState(() => { try { return localStorage.getItem("ad-slim") === "1"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("ad-slim", slim ? "1" : "0"); } catch { /* storage blocked */ } }, [slim]);

  useEffect(() => {
    sb?.auth.getSession().then(({ data }) => { setToken(data.session?.access_token ?? null); setReady(true); });
    const { data } = sb?.auth.onAuthStateChange((e, s) => { if (e === "PASSWORD_RECOVERY") setRecovering(true); setToken(s?.access_token ?? null); }) ?? { data: null };
    if (!sb) setReady(true);
    return () => data?.subscription.unsubscribe();
  }, [sb]);
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPal((v) => !v); } else if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) { e.preventDefault(); setPal(true); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }, [toast]);

  // Stale-while-revalidate: a page you have seen before opens instantly from memory, then quietly refreshes.
  // If the fresh data differs, the page is re-mounted once (rev) so it shows it. Any save (non-GET) empties the cache.
  const cache = useRef(new Map<string, { at: number; res: { ok: boolean; status: number; data: any } }>());
  const [rev, setRev] = useState(0);
  const raw = useCallback(async (path: string, init?: RequestInit) => {
    // A stalled request must never leave a screen stuck on "Saving…": give up after a while and report it like any other failure.
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), init?.body instanceof FormData ? 120_000 : 30_000);
    try {
      const r = await fetch(path, { ...init, signal: ctl.signal, headers: init?.body instanceof FormData ? { authorization: `Bearer ${token}` } : { authorization: `Bearer ${token}`, "content-type": "application/json" } });
      const j = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, data: j };
    } catch { return { ok: false, status: 0, data: { error: "network" } }; } finally { clearTimeout(timer); }
  }, [token]);
  const api: Api = useCallback(async (path, init) => {
    const get = !init?.method || init.method === "GET";
    if (!get) { cache.current.clear(); return raw(path, init); }
    if (init?.cache === "no-store") return raw(path, init);
    const hit = cache.current.get(path);
    const fetchIt = async () => { const res = await raw(path, init); if (res.ok) cache.current.set(path, { at: Date.now(), res }); return res; };
    if (!hit) return fetchIt();
    if (Date.now() - hit.at > 5000) fetchIt().then((res) => { if (res.ok && JSON.stringify(res.data) !== JSON.stringify(hit.res.data)) setRev((v) => v + 1); });
    return hit.res;
  }, [raw]);
  const prefetch = useCallback((path: string) => { if (!cache.current.has(path)) raw(path).then((res) => { if (res.ok) cache.current.set(path, { at: Date.now(), res }); }); }, [raw]);
  const load = useCallback(async () => {
    if (!token) return;
    const aal = await sb?.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.data && aal.data.nextLevel === "aal2" && aal.data.currentLevel !== "aal2") { setGate("verify"); return; }
    const r = await api("/api/admin/orders?view=overview", { cache: "no-store" });
    if (r.status === 401 && r.data?.error === "mfa_required") { setGate("enroll"); return; }
    setGate(null);
    if (r.status === 403) { setDenied(true); return; }
    if (r.ok) { setDenied(false); setOv({ counts: r.data.counts, badges: r.data.badges }); setMe(r.data.email); setRole(r.data.role === "staff" ? "staff" : "owner"); } else setToast({ t: "Could not reach the server. Check your connection and press Refresh.", bad: true });
  }, [token, api, sb]);
  useEffect(() => { load(); const i = setInterval(load, 60_000); return () => clearInterval(i); }, [load]);
  const say = useCallback((t: string, bad?: boolean) => setToast({ t, bad }), []);
  const reload = useCallback(() => { cache.current.clear(); load(); setTick((t) => t + 1); }, [load]);

  if (!ready) return <div className="ad" />;
  if (!sb) return <div className="ad ad-auth"><div className="ad-card"><h1>Admin</h1><p className="ad-sub">Sign-in is not set up yet. Add the Supabase keys in Vercel.</p></div></div>;
  if (!token) return <SignIn sb={sb} />;
  if (recovering) return <NewPassword sb={sb} onDone={() => setRecovering(false)} />;
  if (denied) return <div className="ad ad-auth"><div className="ad-card"><h1>No access</h1><p className="ad-sub">This account is not on the admin list. Ask the owner to add your email to ADMIN_EMAILS.</p><button className="ad-btn pri" onClick={() => sb.auth.signOut()}>Sign out</button></div></div>;

  if (gate === "verify") return <MfaVerify sb={sb} onDone={() => { setGate(null); load(); }} />;
  if (gate === "enroll") return <MfaEnroll sb={sb} onDone={() => { setGate(null); load(); }} />;

  const STAFF: Tab[] = ["orders", "pack", "manual", "inventory", "messages", "returns", "reviews"];
  const tabs = role === "staff" ? TABS.filter(([k]) => STAFF.includes(k)) : TABS;
  const shown: Tab = tabs.some(([k]) => k === tab) ? tab : tabs[0][0];
  const go = (t: Tab) => { setTab(t); setMenu(false); };
  return (
    <div className={"ad ad-shell" + (slim ? " slim" : "")}>
      <aside className={"ad-side" + (menu ? " open" : "")} aria-label="Admin menu">
        <div className="ad-logo"><span className="ad-nl">22° North<small>Admin</small></span><button className="ad-slimbtn" aria-label={slim ? "Expand menu" : "Collapse menu"} onClick={() => setSlim(!slim)}>{slim ? "»" : "«"}</button></div>
        <div className="ad-group">{SECTIONS.map(([name, ic, keys]) => { const kids = tabs.filter(([k]) => keys.includes(k)); if (!kids.length) return null; const first = kids[0][0], on = keys.includes(shown), n = keys.reduce((a, k) => a + (ov?.badges[k] ?? 0), 0);
          return <button key={name} className="ad-nav" title={name} aria-current={on ? "page" : undefined} onClick={() => go(on ? shown : first)} onMouseEnter={() => WARM[first] && prefetch(WARM[first]!)} onFocus={() => WARM[first] && prefetch(WARM[first]!)}><Ic n={ic} /><span className="ad-nl">{name}</span>{n > 0 && <span className="ad-badge" aria-label={`${n} waiting`}>{n}</span>}</button>; })}</div>
        <div style={{ flex: 1 }} />
        <a className="ad-nav" href="/" target="_blank" rel="noreferrer" title="View website"><Ic n="site" /><span className="ad-nl">View website</span></a>
        <button className="ad-nav" title="Sign out" onClick={() => sb.auth.signOut()}><Ic n="out" /><span className="ad-nl">Sign out</span></button>
      </aside>
      <div className="ad-main">
        <header className="ad-top">
          <div className="ad-tools"><button className="ad-btn ad-burger" aria-label="Menu" onClick={() => setMenu(!menu)}>☰</button><h1>{SECTIONS.find((x) => x[2].includes(shown))?.[0] ?? TABS.find((t) => t[0] === shown)![1]}</h1></div>
          <button className="ad-gs ad-gsbtn" onClick={() => setPal(true)} aria-label="Search and jump">Search orders, customers, pages <kbd>⌘K</kbd></button>
          <div className="ad-who"><span>{me}</span><button className="ad-btn sm" onClick={reload}>Refresh</button></div>
        </header>
        <div className="ad-page">
          {(() => { const sec = SECTIONS.find((x) => x[2].includes(shown)), kids = sec ? tabs.filter(([k]) => sec[2].includes(k)) : []; return kids.length > 1 ? <nav className="ad-chips ad-subnav" aria-label={sec![0]}>{kids.map(([k, l]) => { const n = ov?.badges[k] ?? 0; return <button key={k} className="ad-chip" aria-pressed={shown === k} onClick={() => go(k)}>{l}{n > 0 && <span className="ad-badge">{n}</span>}</button>; })}</nav> : null; })()}
          <div key={shown + rev}>{ov === null ? <Skeleton /> : shown === "dashboard" ? <Dashboard api={api} go={go} tick={tick} />
            : shown === "orders" ? <Orders counts={ov.counts} tick={tick} api={api} reload={reload} say={say} initialQ={q} />
            : shown === "pack" ? <PackList api={api} tick={tick} />
            : shown === "customers" ? <Customers api={api} open={(email) => { setQ(email); go("orders"); }} />
            : shown === "inventory" ? <Inventory api={api} say={say} />
            : shown === "returns" ? <Returns api={api} say={say} />
            : shown === "messages" ? <Messages api={api} say={say} />
            : shown === "manual" ? <ManualOrder api={api} say={say} openOrders={() => { reload(); go("orders"); }} />
            : shown === "setup" ? <Setup api={api} />
            : shown === "team" ? <Team api={api} say={say} me={me} />
            : shown === "reports" ? <Reports api={api} />
            : shown === "shipping" ? <Shipping api={api} say={say} />
            : shown === "products" ? <Products api={api} say={say} />
            : shown === "coupons" ? <Coupons api={api} say={say} />
            : shown === "reviews" ? <Reviews api={api} say={say} />
            : shown === "activity" ? <Activity api={api} />
            : <Settings sb={sb} email={me} say={say} />}</div>
        </div>
      </div>
      {pal && <Palette api={api} tabs={tabs} onClose={() => setPal(false)} goTab={(t) => { go(t as Tab); setPal(false); }} openOrders={(query) => { setQ(query); go("orders"); setPal(false); }} />}
      {toast && <div className={"ad-toast" + (toast.bad ? " bad" : "")} role="status">{toast.t}</div>}
    </div>
  );
}

function SignIn({ sb }: { sb: NonNullable<ReturnType<typeof browserSupabase>> }) {
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sent, setSent] = useState(false);
  async function forgot() {
    if (!email.trim()) return setErr("Type your email above first.");
    setErr(""); setBusy(true);
    await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: location.origin + "/admin" });
    setBusy(false); setSent(true); // same message whether or not the account exists
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pw });
    if (error) setErr("That email and password did not match.");
    setBusy(false);
  }
  return (
    <div className="ad ad-auth">
      <div className="ad-brand"><b>22° North</b><p>Run the shop from one place.</p><small>Orders, shipping, stock and customers.</small></div>
      <form className="ad-card" onSubmit={submit}>
        <h1>Sign in</h1><p className="ad-sub">Admin access only.</p>
        <label className="ad-lab" htmlFor="ad-e">Email</label><input id="ad-e" className="ad-in" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="ad-lab" htmlFor="ad-p">Password</label><input id="ad-p" className="ad-in" type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <div style={{ marginTop: 18 }}><button className="ad-btn pri" style={{ width: "100%" }} disabled={busy}>{busy ? "Please wait…" : "Sign in"}</button></div>
        {err && <p className="ad-err" role="alert">{err}</p>}
        {sent ? <p className="ad-okmsg" role="status">If that email has an account, a reset link is on its way.</p> : <p style={{ marginTop: 14 }}><button type="button" className="ad-btn sm" disabled={busy} onClick={forgot}>Forgot password?</button></p>}
      </form>
    </div>
  );
}

// Reached from the emailed reset link: the person is signed in by the link and now chooses a password.
function NewPassword({ sb, onDone }: { sb: NonNullable<ReturnType<typeof browserSupabase>>; onDone: () => void }) {
  const [pw, setPw] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (pw.length < 10) return setErr("Use at least 10 characters.");
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setErr("Could not save it. Ask for a new reset link and try again."); else onDone();
  }
  return <div className="ad ad-auth"><form className="ad-card" onSubmit={go}>
    <h1>Choose a password</h1><p className="ad-sub">At least 10 characters.</p>
    <label className="ad-lab" htmlFor="ad-np2">New password</label><input id="ad-np2" className="ad-in" type="password" autoComplete="new-password" required minLength={10} autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
    <div style={{ marginTop: 18 }}><button className="ad-btn pri" style={{ width: "100%" }} disabled={busy}>{busy ? "Saving…" : "Save and continue"}</button></div>
    {err && <p className="ad-err" role="alert">{err}</p>}
  </form></div>;
}

function Skeleton() {
  return <div className="ad-skel" aria-busy="true" aria-label="Loading"><div className="ad-sk w1" /><div className="ad-skrow"><div className="ad-sk" /><div className="ad-sk" /><div className="ad-sk" /><div className="ad-sk" /></div><div className="ad-sk tall" /></div>;
}
