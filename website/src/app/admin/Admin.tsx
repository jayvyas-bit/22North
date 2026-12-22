"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { browserSupabase } from "../../site/supabase-browser";
import Automations from "./Automations";
import { Dashboard, Orders, Inventory, Messages, Coupons, Reviews, Activity, Settings, type Api } from "./AdminViews";
import Products from "./Products";
import Shipping from "./Shipping";
import CodRisk from "./CodRisk";
import ManualOrder from "./ManualOrder";
import Reports from "./Reports";
import Gst from "./Gst";
import Settlements from "./Settlements";
import Returns from "./Returns";
import Setup from "./Setup";
import Team from "./Team";
import { Customers } from "./Customers";
import { tabAllowed, normalizeRole, type Role } from "../../server/permissions";
import { MfaEnroll, MfaVerify } from "./Mfa";
import PackList from "./PackList";
import Palette from "./Palette";
import Waitlist from "./Waitlist";
import Carts from "./Carts";
import Content from "./Content";
import ImportExport from "./ImportExport";
import { PRIMARY, MORE, META, sectionOf, isMore, isTab, type Tab, type Section, type Go } from "./nav";
import { PageHeader, Segmented, SkeletonRows, SkeletonBar } from "./ui";
import "./admin.css";
import "./admin-skin.css";
import { SidebarProvider, Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuBadge, SidebarMenuItem, SidebarTrigger, SidebarRail, useSidebar } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Toaster } from "@/components/ui/sonner";
import { toast as sonner } from "sonner";
import { ChevronDown, Ellipsis, ExternalLink, LogOut, Plus, RefreshCw, Search } from "lucide-react";

export type { Go };
// A quick read made while the pointer is over a sidebar entry, so the screen opens instantly.
const WARM: Partial<Record<Tab, string>> = { dashboard: "/api/admin/orders?view=dashboard", orders: "/api/admin/orders?page=1&status=&q=", customers: "/api/admin/orders?view=customers", inventory: "/api/admin/inventory", messages: "/api/admin/messages", coupons: "/api/admin/coupons", reviews: "/api/admin/reviews", activity: "/api/admin/activity", products: "/api/admin/products" };
const store = {
  get: (k: string, s: "local" | "session" = "local") => { try { return (s === "local" ? localStorage : sessionStorage).getItem(k); } catch { return null; } },
  set: (k: string, v: string, s: "local" | "session" = "local") => { try { (s === "local" ? localStorage : sessionStorage).setItem(k, v); } catch { /* storage blocked */ } },
};

export default function Admin() {
  const sb = browserSupabase();
  const [token, setToken] = useState<string | null>(null), [ready, setReady] = useState(false);
  // The screen you were on stays put for the rest of this browser session, even after a refresh.
  const [tab, setTab] = useState<Tab>(() => { const v = store.get("ad-tab", "session"); return isTab(v) ? v : "dashboard"; });
  const [ov, setOv] = useState<{ counts: Record<string, number>; badges: Record<string, number> } | null>(null), [tick, setTick] = useState(0), [me, setMe] = useState(""), [role, setRole] = useState<Role>("owner"), [denied, setDenied] = useState(false), [gate, setGate] = useState<null | "verify" | "enroll">(null), [recovering, setRecovering] = useState(false);
  const [toast, setToast] = useState<{ t: string; bad?: boolean } | null>(null);
  const [q, setQ] = useState(""), [filter, setFilter] = useState<string | undefined>(), [nav, setNav] = useState(0); // search / chip carried into Orders; nav re-mounts the screen on every deliberate jump
  const [pal, setPal] = useState(false);

  useEffect(() => {
    sb?.auth.getSession().then(({ data }) => { setToken(data.session?.access_token ?? null); setReady(true); });
    const { data } = sb?.auth.onAuthStateChange((e, s) => { if (e === "PASSWORD_RECOVERY") setRecovering(true); setToken(s?.access_token ?? null); }) ?? { data: null };
    if (!sb) setReady(true);
    return () => data?.subscription.unsubscribe();
  }, [sb]);
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPal((v) => !v); } else if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); setPal(true); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  useEffect(() => { if (!toast) return; if (toast.bad) sonner.error(toast.t); else sonner.success(toast.t); setToast(null); }, [toast]);

  // Stale-while-revalidate: a page you have seen before opens instantly from memory, then quietly refreshes.
  // If the fresh data differs, the page is re-mounted once (rev) so it shows it. Any save (non-GET) empties the cache.
  const cache = useRef(new Map<string, { at: number; res: { ok: boolean; status: number; data: any } }>());
  const gen = useRef(0); // bumped by every save, so reads that started earlier cannot refill the emptied cache
  const [rev, setRev] = useState(0);
  const raw =useCallback(async (path: string, init?: RequestInit) => {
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
    if (!get) { gen.current++; cache.current.clear(); return raw(path, init); }
    if (init?.cache === "no-store") return raw(path, init);
    const hit = cache.current.get(path);
    // A read that began before a save must not write its (older) answer into the cache after the save emptied it.
    const fetchIt = async () => { const g = gen.current, res = await raw(path, init); if (res.ok && g === gen.current) cache.current.set(path, { at: Date.now(), res }); return res; };
    if (!hit) return fetchIt();
    if (Date.now() - hit.at > 5000) { const g = gen.current; fetchIt().then((res) => { if (res.ok && g === gen.current && JSON.stringify(res.data) !== JSON.stringify(hit.res.data)) setRev((v) => v + 1); }); }
    return hit.res;
  }, [raw]);
  const prefetch = useCallback((path: string) => { if (!cache.current.has(path)) { const g = gen.current; raw(path).then((res) => { if (res.ok && g === gen.current) cache.current.set(path, { at: Date.now(), res }); }); } }, [raw]);
  const load = useCallback(async () => {
    if (!token) return;
    const aal = await sb?.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.data && aal.data.nextLevel === "aal2" && aal.data.currentLevel !== "aal2") { setGate("verify"); return; }
    const r = await api("/api/admin/orders?view=overview", { cache: "no-store" });
    if (r.status === 401 && r.data?.error === "mfa_required") { setGate("enroll"); return; }
    setGate(null);
    if (r.status === 403) { setDenied(true); return; }
    if (r.ok) { setDenied(false); setOv({ counts: r.data.counts, badges: r.data.badges }); setMe(r.data.email); setRole(normalizeRole(r.data.role)); } else setToast({ t: "Could not reach the server. Check your connection and press Refresh.", bad: true });
  }, [token, api, sb]);
  useEffect(() => { load(); const i = setInterval(load, 60_000); return () => clearInterval(i); }, [load]);
  const say = useCallback((t: string, bad?: boolean) => setToast({ t, bad }), []);
  const reload = useCallback(() => { gen.current++; cache.current.clear(); load(); setTick((t) => t + 1); }, [load]);
  const go: Go = useCallback((t, o) => { setTab(t); setQ(o?.q ?? ""); setFilter(o?.filter); setNav((n) => n + 1); store.set("ad-tab", t, "session"); }, []);
  const shownLabel = isTab(tab) ? META[tab].label : "";
  useEffect(() => { if (shownLabel) document.title = `${shownLabel} · 22° North admin`; }, [shownLabel]);

  const Gate = ({ children }: { children: React.ReactNode }) => <div className="adm flex min-h-svh items-center justify-center bg-muted/40 p-4"><Card className="w-full max-w-sm"><CardHeader>{children}</CardHeader></Card><Toaster richColors /></div>;
  if (!ready) return <div className="adm min-h-svh" />;
  if (!sb) return <Gate><CardTitle>Admin</CardTitle><CardDescription>Sign-in is not set up yet. Add the Supabase keys in Vercel.</CardDescription></Gate>;
  if (!token) return <SignIn sb={sb} />;
  if (recovering) return <NewPassword sb={sb} onDone={() => setRecovering(false)} />;
  if (denied) return <Gate><CardTitle>No access</CardTitle><CardDescription>This account is not on the admin list. Ask the owner to add your email to ADMIN_EMAILS.</CardDescription><Button className="mt-4 w-fit" onClick={() => sb.auth.signOut()}>Sign out</Button></Gate>;

  if (gate === "verify") return <MfaVerify sb={sb} onDone={() => { setGate(null); load(); }} />;
  if (gate === "enroll") return <MfaEnroll sb={sb} onDone={() => { setGate(null); load(); }} />;

  const allowed = (t: string) => tabAllowed(role, t); // permissions.ts decides; unknown new tabs are owner and manager only
  const firstAllowed = ([...PRIMARY, ...MORE].flatMap((s) => s.tabs).find((t) => allowed(t)) ?? "dashboard") as Tab;
  const shown: Tab = allowed(tab) ? tab : firstAllowed;
  const body = ov === null ? <ScreenSkeleton /> : shown === "dashboard" ? <Dashboard api={api} go={go} tick={tick} counts={ov.counts} badges={ov.badges} allowed={allowed} />
    : shown === "orders" ? <Orders counts={ov.counts} tick={tick} api={api} reload={reload} say={say} initialQ={q} initialFilter={filter} />
    : shown === "pack" ? <PackList api={api} tick={tick} />
    : shown === "customers" ? <Customers api={api} say={say} role={role} open={(email) => go("orders", { q: email })} />
    : shown === "inventory" ? <Inventory api={api} say={say} />
    : shown === "returns" ? <Returns api={api} say={say} />
    : shown === "messages" ? <Messages api={api} say={say} />
    : shown === "manual" ? <ManualOrder api={api} say={say} openOrders={() => { reload(); go("orders"); }} />
    : shown === "setup" ? <Setup api={api} />
    : shown === "team" ? <Team api={api} say={say} me={me} />
    : shown === "reports" ? <Reports api={api} openProducts={() => go("products")} />
    : shown === "gst" ? <Gst api={api} />
    : shown === "settlements" ? <Settlements api={api} say={say} />
    : shown === "codrisk" ? <CodRisk api={api} say={say} />
    : shown === "shipping" ? <Shipping api={api} say={say} />
    : shown === "products" ? <Products api={api} say={say} />
    : shown === "content" ? <Content api={api} say={say} />
    : shown === "importexport" ? <ImportExport api={api} say={say} />
    : shown === "coupons" ? <Coupons api={api} say={say} />
    : shown === "waitlist" ? <Waitlist api={api} say={say} />
    : shown === "carts" ? <Carts api={api} say={say} />
    : shown === "automations" ? <Automations api={api} say={say} />
    : shown === "reviews" ? <Reviews api={api} say={say} />
    : shown === "activity" ? <Activity api={api} />
    : <Settings sb={sb} email={me} say={say} api={api} />;
  return (
    <div className="adm">
      <SidebarProvider>
        <Frame sb={sb} shown={shown} go={go} allowed={allowed} badges={ov?.badges ?? {}} me={me} role={role} reload={reload} openPalette={() => setPal(true)} prefetch={prefetch} screenKey={shown + rev + ":" + nav}>{body}</Frame>
      </SidebarProvider>
      {pal && <Palette api={api} allowed={allowed} onClose={() => setPal(false)} goTab={(t, o) => { go(t as Tab, o); setPal(false); }} />}
      <Toaster richColors position="bottom-right" />
    </div>
  );
}

type FrameProps = { sb: NonNullable<ReturnType<typeof browserSupabase>>; shown: Tab; go: Go; allowed: (t: string) => boolean; badges: Record<string, number>; me: string; role: Role; reload: () => void; openPalette: () => void; prefetch: (p: string) => void; screenKey: string; children: React.ReactNode };
/** The shell itself: sidebar (daily work, then a collapsible "More"), top bar, page header + section switcher, phone bottom bar. */
export function Frame({ sb, shown, go, allowed, badges, me, role, reload, openPalette, prefetch, screenKey, children }: FrameProps) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const rail = state === "collapsed" && !isMobile;
  const [moreOpen, setMoreOpen] = useState(() => store.get("ad-more") === "1");
  useEffect(() => { if (isMore(shown)) setMoreOpen(true); }, [shown]);
  const toggleMore = () => setMoreOpen((v) => { store.set("ad-more", v ? "0" : "1"); return !v; });
  const nav: Go = (t, o) => { go(t, o); setOpenMobile(false); };
  const vis = (s: Section) => s.tabs.filter((t) => allowed(t)), count = (s: Section) => s.tabs.reduce((a, t) => a + (badges[t] ?? 0), 0);
  const sec = sectionOf(shown), kids = sec ? vis(sec) : [shown];
  const item = (s: Section) => { const k = vis(s); if (!k.length) return null; const on = s.tabs.includes(shown), n = count(s), I = s.icon, w = WARM[k[0]];
    return <SidebarMenuItem key={s.id}><SidebarMenuButton className="adx-navbtn" tooltip={s.label} isActive={on} aria-current={on ? "page" : undefined} onClick={() => nav(on ? shown : k[0])} onMouseEnter={() => w && prefetch(w)} onFocus={() => w && prefetch(w)}><I strokeWidth={1.7} /><span>{s.label}</span></SidebarMenuButton>{n > 0 && <SidebarMenuBadge className="adx-navbadge" aria-label={`${n} waiting`}>{n}</SidebarMenuBadge>}</SidebarMenuItem>; };
  const moreVisible = MORE.filter((s) => vis(s).length > 0), moreN = moreVisible.reduce((a, s) => a + count(s), 0);
  const meta = META[shown];
  const action = (shown === "orders" || shown === "dashboard") && allowed("manual") ? <Button onClick={() => nav("manual")}><Plus />New order</Button> : null;
  const bottom: Section[] = [PRIMARY[0], PRIMARY[1], PRIMARY[2], PRIMARY[4]].filter((s) => vis(s).length);
  return (
    <>
      <Sidebar collapsible="icon" aria-label="Admin menu" className="adx-side">
        <SidebarHeader><div className="adx-brand"><span className="adx-mark" aria-hidden="true">22°</span><div className="adx-brand-text"><b>22° North</b><small>Shop admin</small></div></div></SidebarHeader>
        <SidebarContent>
          <SidebarGroup><SidebarMenu>{PRIMARY.map(item)}</SidebarMenu></SidebarGroup>
          {moreVisible.length > 0 && <SidebarGroup className="adx-more">
            {!rail && <button type="button" className="adx-morebtn" aria-expanded={moreOpen} onClick={toggleMore}><span>More</span>{!moreOpen && moreN > 0 && <span className="adx-navbadge static">{moreN}</span>}<ChevronDown size={16} aria-hidden="true" className={moreOpen ? "open" : ""} /></button>}
            {(moreOpen || rail) && <SidebarMenu>{moreVisible.map(item)}</SidebarMenu>}
          </SidebarGroup>}
        </SidebarContent>
        <SidebarFooter><SidebarMenu>
          <SidebarMenuItem><SidebarMenuButton className="adx-navbtn" asChild tooltip="View website"><a href="/" target="_blank" rel="noreferrer"><ExternalLink strokeWidth={1.7} /><span>View website</span></a></SidebarMenuButton></SidebarMenuItem>
          <SidebarMenuItem><SidebarMenuButton className="adx-navbtn" tooltip="Sign out" onClick={() => sb.auth.signOut()}><LogOut strokeWidth={1.7} /><span>Sign out</span></SidebarMenuButton></SidebarMenuItem>
        </SidebarMenu></SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset className="adx-inset">
        <header className="adx-top">
          <SidebarTrigger aria-label="Collapse or open the menu" className="adx-trig" />
          <button type="button" className="adx-find" onClick={openPalette} aria-label="Search and jump"><Search size={16} aria-hidden="true" /><span>Search orders, customers, screens</span><kbd>⌘K</kbd></button>
          <div className="adx-top-r"><span className="adx-who" title={me}>{me}{role !== "owner" && <i>{role}</i>}</span><Button variant="outline" onClick={reload} aria-label="Refresh"><RefreshCw size={15} /><span className="adx-hide-s">Refresh</span></Button></div>
        </header>
        <main className="adx-main" id="main">
          <PageHeader title={meta.label} description={meta.desc} hint={meta.hint} actions={action} />
          {kids.length > 1 && <Segmented label={`${sec!.label} screens`} value={shown} onChange={(v) => nav(v as Tab)} items={kids.map((t) => ({ key: t, label: META[t].label, badge: badges[t] }))} />}
          <div className="ad ad-page" key={screenKey}>{children}</div>
        </main>
      </SidebarInset>
      <nav className="adx-bnav" aria-label="Main">
        {bottom.map((s) => { const on = s.tabs.includes(shown), n = count(s), I = s.icon; return <button key={s.id} type="button" aria-current={on ? "page" : undefined} onClick={() => nav(vis(s)[0])}><span className="adx-bi"><I size={22} strokeWidth={1.7} />{n > 0 && <em aria-label={`${n} waiting`}>{n}</em>}</span>{s.label}</button>; })}
        <button type="button" onClick={() => setOpenMobile(true)} aria-label="Open the full menu"><span className="adx-bi"><Ellipsis size={22} strokeWidth={1.7} /></span>Menu</button>
      </nav>
    </>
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
    <div className="adm grid min-h-svh lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex"><b className="text-lg">22° North</b><div><p className="text-3xl font-semibold leading-tight">Run the shop from one place.</p><p className="mt-2 text-sm opacity-70">Orders, shipping, stock and customers.</p></div><span /></div>
      <div className="flex items-center justify-center bg-muted/30 p-4"><Card className="w-full max-w-sm"><form onSubmit={submit}>
        <CardHeader><CardTitle className="text-xl">Sign in</CardTitle><CardDescription>Admin access only.</CardDescription></CardHeader>
        <CardContent className="mt-4 grid gap-4">
          <div className="grid gap-2"><Label htmlFor="ad-e">Email</Label><Input id="ad-e" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="grid gap-2"><Label htmlFor="ad-p">Password</Label><Input id="ad-p" type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <Button disabled={busy}>{busy ? "Please wait…" : "Sign in"}</Button>
          {err && <p className="text-sm text-destructive" role="alert">{err}</p>}
          {sent ? <p className="text-sm text-muted-foreground" role="status">If that email has an account, a reset link is on its way.</p> : <Button type="button" variant="link" className="h-auto justify-start p-0" disabled={busy} onClick={forgot}>Forgot password?</Button>}
        </CardContent></form></Card></div>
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
  return <div className="adm flex min-h-svh items-center justify-center bg-muted/30 p-4"><Card className="w-full max-w-sm"><form onSubmit={go}>
    <CardHeader><CardTitle className="text-xl">Choose a password</CardTitle><CardDescription>At least 10 characters.</CardDescription></CardHeader>
    <CardContent className="mt-4 grid gap-4"><div className="grid gap-2"><Label htmlFor="ad-np2">New password</Label><Input id="ad-np2" type="password" autoComplete="new-password" required minLength={10} autoFocus value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      <Button disabled={busy}>{busy ? "Saving…" : "Save and continue"}</Button>{err && <p className="text-sm text-destructive" role="alert">{err}</p>}</CardContent>
  </form></Card></div>;
}

// Shown until the first read of the shop comes back: the same bones as a typical screen (a toolbar, then a panel of rows).
function ScreenSkeleton() {
  return <div className="adx-skscreen" aria-busy="true" aria-label="Loading"><SkeletonBar w={260} h={40} /><div className="ad-panel"><SkeletonRows rows={6} cols={5} /></div></div>;
}
