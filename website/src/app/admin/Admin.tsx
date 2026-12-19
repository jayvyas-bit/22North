"use client";
import { useCallback, useEffect, useState } from "react";
import { browserSupabase } from "../../site/supabase-browser";
import { Dashboard, Orders, Customers, Inventory, Messages, Coupons, Reviews, Activity, Settings, type Api } from "./AdminViews";
import Products from "./Products";
import Shipping from "./Shipping";
import ManualOrder from "./ManualOrder";
import Reports from "./Reports";
import Returns from "./Returns";
import Setup from "./Setup";
import "./admin.css";

type Tab = "dashboard" | "orders" | "manual" | "reports" | "returns" | "customers" | "inventory" | "products" | "shipping" | "messages" | "coupons" | "reviews" | "activity" | "settings" | "setup";
const GROUPS: [string, Tab[]][] = [["", ["dashboard"]], ["Daily", ["orders", "manual", "inventory", "messages", "returns"]], ["Catalogue", ["products", "coupons", "reviews"]], ["Insights", ["reports", "customers", "activity"]], ["Setup", ["shipping", "settings", "setup"]]];
const TABS: [Tab, string][] = [["dashboard", "Dashboard"], ["orders", "Orders"], ["manual", "New order"], ["reports", "Reports"], ["customers", "Customers"], ["inventory", "Inventory"], ["products", "Products"], ["shipping", "Shipping and COD"], ["messages", "Messages"], ["returns", "Returns"], ["coupons", "Coupons"], ["reviews", "Reviews"], ["activity", "Activity"], ["settings", "Settings"], ["setup", "Setup check"]];

export default function Admin() {
  const sb = browserSupabase();
  const [token, setToken] = useState<string | null>(null), [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard"), [menu, setMenu] = useState(false);
  const [ov, setOv] = useState<{ counts: Record<string, number>; badges: Record<string, number> } | null>(null), [tick, setTick] = useState(0), [gq, setGq] = useState(""), [me, setMe] = useState(""), [role, setRole] = useState<"owner" | "staff">("owner"), [denied, setDenied] = useState(false);
  const [toast, setToast] = useState<{ t: string; bad?: boolean } | null>(null);
  const [q, setQ] = useState(""); // search carried from Customers to Orders

  useEffect(() => {
    sb?.auth.getSession().then(({ data }) => { setToken(data.session?.access_token ?? null); setReady(true); });
    const { data } = sb?.auth.onAuthStateChange((_e, s) => setToken(s?.access_token ?? null)) ?? { data: null };
    if (!sb) setReady(true);
    return () => data?.subscription.unsubscribe();
  }, [sb]);
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) { e.preventDefault(); document.getElementById("ad-gs")?.focus(); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }, [toast]);

  const api: Api = useCallback(async (path, init) => {
    const r = await fetch(path, { ...init, headers: init?.body instanceof FormData ? { authorization: `Bearer ${token}` } : { authorization: `Bearer ${token}`, "content-type": "application/json" } });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data: j };
  }, [token]);
  const load = useCallback(async () => {
    if (!token) return;
    const r = await api("/api/admin/orders?view=overview");
    if (r.status === 403) { setDenied(true); return; }
    if (r.ok) { setDenied(false); setOv({ counts: r.data.counts, badges: r.data.badges }); setMe(r.data.email); setRole(r.data.role === "staff" ? "staff" : "owner"); } else setToast({ t: "Could not reach the server. Check your connection and press Refresh.", bad: true });
  }, [token, api]);
  useEffect(() => { load(); const i = setInterval(load, 60_000); return () => clearInterval(i); }, [load]);
  const say = useCallback((t: string, bad?: boolean) => setToast({ t, bad }), []);
  const reload = useCallback(() => { load(); setTick((t) => t + 1); }, [load]);

  if (!ready) return <div className="ad" />;
  if (!sb) return <div className="ad ad-auth"><div className="ad-card"><h1>Admin</h1><p className="ad-sub">Sign-in is not set up yet. Add the Supabase keys in Vercel.</p></div></div>;
  if (!token) return <SignIn sb={sb} />;
  if (denied) return <div className="ad ad-auth"><div className="ad-card"><h1>No access</h1><p className="ad-sub">This account is not on the admin list. Ask the owner to add your email to ADMIN_EMAILS.</p><button className="ad-btn pri" onClick={() => sb.auth.signOut()}>Sign out</button></div></div>;

  const STAFF: Tab[] = ["orders", "manual", "inventory", "messages", "returns", "reviews"];
  const tabs = role === "staff" ? TABS.filter(([k]) => STAFF.includes(k)) : TABS;
  const shown: Tab = tabs.some(([k]) => k === tab) ? tab : tabs[0][0];
  const go = (t: Tab) => { setTab(t); setMenu(false); };
  return (
    <div className="ad ad-shell">
      <aside className={"ad-side" + (menu ? " open" : "")} aria-label="Admin menu">
        <div className="ad-logo">22° North<small>Admin</small></div>
        {GROUPS.map(([g, keys]) => { const items = tabs.filter(([k]) => keys.includes(k)); if (!items.length) return null;
          return <div key={g || "top"} className="ad-group">{g && <div className="ad-grp">{g}</div>}{items.map(([k, l]) => { const n = ov?.badges[k] ?? 0; return <button key={k} className="ad-nav" aria-current={shown === k ? "page" : undefined} onClick={() => go(k)}>{l}{n > 0 && <span className="ad-badge" aria-label={`${n} waiting`}>{n}</span>}</button>; })}</div>; })}
        <div style={{ flex: 1 }} />
        <a className="ad-nav" href="/" target="_blank" rel="noreferrer">View website ↗</a>
        <button className="ad-nav" onClick={() => sb.auth.signOut()}>Sign out</button>
      </aside>
      <div className="ad-main">
        <header className="ad-top">
          <div className="ad-tools"><button className="ad-btn ad-burger" aria-label="Menu" onClick={() => setMenu(!menu)}>☰</button><h1>{TABS.find((t) => t[0] === shown)![1]}</h1></div>
          <form className="ad-gs" onSubmit={(e) => { e.preventDefault(); if (gq.trim()) { setQ(gq.trim()); go("orders"); } }}><input className="ad-in" placeholder="Find an order, customer or pincode  ( / )" aria-label="Find an order" value={gq} onChange={(e) => setGq(e.target.value)} id="ad-gs" /></form>
          <div className="ad-who"><span>{me}</span><button className="ad-btn sm" onClick={reload}>Refresh</button></div>
        </header>
        <div className="ad-page">
          {ov === null ? <p className="ad-empty">Loading…</p> : shown === "dashboard" ? <Dashboard api={api} go={go} tick={tick} />
            : shown === "orders" ? <Orders counts={ov.counts} tick={tick} api={api} reload={reload} say={say} initialQ={q} />
            : shown === "customers" ? <Customers api={api} open={(email) => { setQ(email); go("orders"); }} />
            : shown === "inventory" ? <Inventory api={api} say={say} />
            : shown === "returns" ? <Returns api={api} say={say} />
            : shown === "messages" ? <Messages api={api} say={say} />
            : shown === "manual" ? <ManualOrder api={api} say={say} openOrders={() => { reload(); go("orders"); }} />
            : shown === "setup" ? <Setup api={api} />
            : shown === "reports" ? <Reports api={api} />
            : shown === "shipping" ? <Shipping api={api} say={say} />
            : shown === "products" ? <Products api={api} say={say} />
            : shown === "coupons" ? <Coupons api={api} say={say} />
            : shown === "reviews" ? <Reviews api={api} say={say} />
            : shown === "activity" ? <Activity api={api} />
            : <Settings sb={sb} email={me} say={say} />}
        </div>
      </div>
      {toast && <div className={"ad-toast" + (toast.bad ? " bad" : "")} role="status">{toast.t}</div>}
    </div>
  );
}

function SignIn({ sb }: { sb: NonNullable<ReturnType<typeof browserSupabase>> }) {
  const [mode, setMode] = useState<"password" | "link">("password");
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sent, setSent] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    if (mode === "password") {
      const { error } = await sb.auth.signInWithPassword({ email, password: pw });
      if (error) setErr("That email and password did not match. If you have not set a password yet, use the email link.");
    } else {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + "/admin", shouldCreateUser: false } });
      if (error) setErr("We could not send the link. Check the email address."); else setSent(true);
    }
    setBusy(false);
  }
  return (
    <div className="ad ad-auth">
      <div className="ad-brand"><b>22° North</b><p>Run the shop from one place.</p><small>Orders, shipping, stock and customers.</small></div>
      <form className="ad-card" onSubmit={submit}>
        <h1>Sign in</h1><p className="ad-sub">Admin access only.</p>
        <div className="ad-tabs" role="tablist"><button type="button" role="tab" aria-selected={mode === "password"} onClick={() => { setMode("password"); setSent(false); setErr(""); }}>Password</button><button type="button" role="tab" aria-selected={mode === "link"} onClick={() => { setMode("link"); setErr(""); }}>Email link</button></div>
        {sent ? <p className="ad-okmsg" role="status">Check your inbox for the sign-in link.</p> : <>
          <label className="ad-lab" htmlFor="ad-e">Email</label><input id="ad-e" className="ad-in" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {mode === "password" && <><label className="ad-lab" htmlFor="ad-p">Password</label><input id="ad-p" className="ad-in" type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></>}
          <div style={{ marginTop: 18 }}><button className="ad-btn pri" style={{ width: "100%" }} disabled={busy}>{busy ? "Please wait…" : mode === "password" ? "Sign in" : "Send sign-in link"}</button></div>
          {err && <p className="ad-err" role="alert">{err}</p>}
        </>}
      </form>
    </div>
  );
}
