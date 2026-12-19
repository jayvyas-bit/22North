"use client";
import { Ic } from "./Icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { browserSupabase } from "../../site/supabase-browser";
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
import "./admin.css";
import "./admin-skin.css";
import { SidebarProvider, Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuBadge, SidebarMenuItem, SidebarTrigger, SidebarRail } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton as Skel } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { toast as sonner } from "sonner";
import { RefreshCw, Search } from "lucide-react";

type Tab = "dashboard" | "codrisk" | "orders" | "manual" | "pack" | "reports" | "gst" | "settlements" | "returns" | "customers" | "inventory" | "products" | "shipping" | "messages" | "coupons" | "waitlist" | "carts" | "reviews" | "activity" | "settings" | "setup" | "team" | "content" | "importexport";
const SECTIONS: [string, string, Tab[]][] = [["Home", "dashboard", ["dashboard"]], ["Orders", "orders", ["orders", "codrisk", "pack", "manual", "returns"]], ["Products", "products", ["products", "inventory", "importexport", "coupons", "waitlist", "reviews"]], ["Customers", "customers", ["customers", "carts", "messages"]], ["Analytics", "reports", ["reports", "gst", "settlements", "activity"]], ["Settings", "settings", ["shipping", "content", "team", "settings", "setup"]]];
const WARM: Partial<Record<Tab, string>> = { dashboard: "/api/admin/orders?view=dashboard", orders: "/api/admin/orders?page=1&status=&q=", customers: "/api/admin/orders?view=customers", inventory: "/api/admin/inventory", messages: "/api/admin/messages", coupons: "/api/admin/coupons", reviews: "/api/admin/reviews", activity: "/api/admin/activity", products: "/api/admin/products" };
const TABS: [Tab, string][] = [["dashboard", "Dashboard"], ["orders", "Orders"], ["pack", "Pack list"], ["manual", "New order"], ["reports", "Reports"], ["gst", "GST"], ["settlements", "Settlements"], ["customers", "Customers"], ["inventory", "Inventory"], ["products", "Products"], ["shipping", "Shipping and COD"], ["codrisk", "COD & RTO"], ["messages", "Messages"], ["returns", "Returns"], ["coupons", "Coupons"], ["waitlist", "Waiting list"], ["carts", "Carts"], ["reviews", "Reviews"], ["activity", "Activity"], ["team", "Team"], ["content", "Site content"], ["importexport", "Import / export"], ["settings", "Settings"], ["setup", "Setup check"]];

export default function Admin() {
  const sb = browserSupabase();
  const [token, setToken] = useState<string | null>(null), [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard"), [menu, setMenu] = useState(false);
  const [ov, setOv] = useState<{ counts: Record<string, number>; badges: Record<string, number> } | null>(null), [tick, setTick] = useState(0), [me, setMe] = useState(""), [role, setRole] = useState<Role>("owner"), [denied, setDenied] = useState(false), [gate, setGate] = useState<null | "verify" | "enroll">(null), [recovering, setRecovering] = useState(false);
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
  useEffect(() => { if (!toast) return; if (toast.bad) sonner.error(toast.t); else sonner.success(toast.t); setToast(null); }, [toast]);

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
    if (r.ok) { setDenied(false); setOv({ counts: r.data.counts, badges: r.data.badges }); setMe(r.data.email); setRole(normalizeRole(r.data.role)); } else setToast({ t: "Could not reach the server. Check your connection and press Refresh.", bad: true });
  }, [token, api, sb]);
  useEffect(() => { load(); const i = setInterval(load, 60_000); return () => clearInterval(i); }, [load]);
  const say = useCallback((t: string, bad?: boolean) => setToast({ t, bad }), []);
  const reload = useCallback(() => { cache.current.clear(); load(); setTick((t) => t + 1); }, [load]);

  const Gate = ({ children }: { children: React.ReactNode }) => <div className="adm flex min-h-svh items-center justify-center bg-muted/40 p-4"><Card className="w-full max-w-sm"><CardHeader>{children}</CardHeader></Card><Toaster richColors /></div>;
  if (!ready) return <div className="adm min-h-svh" />;
  if (!sb) return <Gate><CardTitle>Admin</CardTitle><CardDescription>Sign-in is not set up yet. Add the Supabase keys in Vercel.</CardDescription></Gate>;
  if (!token) return <SignIn sb={sb} />;
  if (recovering) return <NewPassword sb={sb} onDone={() => setRecovering(false)} />;
  if (denied) return <Gate><CardTitle>No access</CardTitle><CardDescription>This account is not on the admin list. Ask the owner to add your email to ADMIN_EMAILS.</CardDescription><Button className="mt-4 w-fit" onClick={() => sb.auth.signOut()}>Sign out</Button></Gate>;

  if (gate === "verify") return <MfaVerify sb={sb} onDone={() => { setGate(null); load(); }} />;
  if (gate === "enroll") return <MfaEnroll sb={sb} onDone={() => { setGate(null); load(); }} />;

  const tabs = TABS.filter(([k]) => tabAllowed(role, k)); // permissions.ts decides; unknown new tabs are owner and manager only
  const shown: Tab = tabs.some(([k]) => k === tab) ? tab : tabs[0][0];
  const go = (t: Tab) => { setTab(t); setMenu(false); };
  const sec = SECTIONS.find((x) => x[2].includes(shown)), kids = sec ? tabs.filter(([k]) => sec[2].includes(k)) : [];
  return (
    <div className="adm">
      <SidebarProvider>
        <Sidebar collapsible="icon" aria-label="Admin menu">
          <SidebarHeader><div className="flex items-center gap-2 px-2 py-1.5"><span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">22</span><div className="grid leading-tight group-data-[collapsible=icon]:hidden"><b className="text-sm">22° North</b><small className="text-xs text-muted-foreground">Admin</small></div></div></SidebarHeader>
          <SidebarContent><SidebarMenu className="px-2">{SECTIONS.map(([name, ic, keys]) => { const k2 = tabs.filter(([k]) => keys.includes(k)); if (!k2.length) return null; const first = k2[0][0], on = keys.includes(shown), n = keys.reduce((a, k) => a + (ov?.badges[k] ?? 0), 0);
            return <SidebarMenuItem key={name}><SidebarMenuButton tooltip={name} isActive={on} onClick={() => go(on ? shown : first)} onMouseEnter={() => WARM[first] && prefetch(WARM[first]!)} onFocus={() => WARM[first] && prefetch(WARM[first]!)}><Ic n={ic} /><span>{name}</span></SidebarMenuButton>{n > 0 && <SidebarMenuBadge aria-label={`${n} waiting`}>{n}</SidebarMenuBadge>}</SidebarMenuItem>; })}</SidebarMenu></SidebarContent>
          <SidebarFooter><SidebarMenu className="px-2">
            <SidebarMenuItem><SidebarMenuButton asChild tooltip="View website"><a href="/" target="_blank" rel="noreferrer"><Ic n="site" /><span>View website</span></a></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton tooltip="Sign out" onClick={() => sb.auth.signOut()}><Ic n="out" /><span>Sign out</span></SidebarMenuButton></SidebarMenuItem>
          </SidebarMenu></SidebarFooter>
          <SidebarRail />
        </Sidebar>
        <SidebarInset className="min-w-0 bg-muted/30">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
            <SidebarTrigger aria-label="Toggle menu" className="max-md:size-10" /><Separator orientation="vertical" className="h-5" />
            <h1 className="whitespace-nowrap text-base font-semibold">{sec?.[0] ?? TABS.find((t) => t[0] === shown)![1]}</h1>
            <Button variant="outline" className="mx-auto hidden h-9 w-full max-w-md justify-start gap-2 font-normal text-muted-foreground md:flex" onClick={() => setPal(true)} aria-label="Search and jump"><Search className="size-4" />Search orders, customers, pages<kbd className="ml-auto rounded border bg-muted px-1.5 text-[11px]">⌘K</kbd></Button>
            <div className="ml-auto flex items-center gap-2 md:ml-0"><Button variant="ghost" size="icon" className="size-10 md:hidden" onClick={() => setPal(true)} aria-label="Search"><Search className="size-4" /></Button><span className="hidden max-w-52 truncate text-sm text-muted-foreground lg:inline">{me}</span><Button variant="outline" size="sm" className="max-md:h-10" onClick={reload}><RefreshCw className="size-3.5" />Refresh</Button></div>
          </header>
          <div className="mx-auto w-full max-w-7xl p-4 md:p-6">
            {kids.length > 1 && <Tabs value={shown} onValueChange={(v) => go(v as Tab)} className="mb-4"><TabsList className="h-auto flex-wrap justify-start">{kids.map(([k, l]) => { const n = ov?.badges[k] ?? 0; return <TabsTrigger key={k} value={k}>{l}{n > 0 && <Badge variant="secondary" className="ml-1.5 h-5 px-1.5">{n}</Badge>}</TabsTrigger>; })}</TabsList></Tabs>}
            <div className="ad ad-page" key={shown + rev}>{ov === null ? <Skeleton /> : shown === "dashboard" ? <Dashboard api={api} go={go} tick={tick} />
              : shown === "orders" ? <Orders counts={ov.counts} tick={tick} api={api} reload={reload} say={say} initialQ={q} />
              : shown === "pack" ? <PackList api={api} tick={tick} />
              : shown === "customers" ? <Customers api={api} say={say} role={role} open={(email) => { setQ(email); go("orders"); }} />
              : shown === "inventory" ? <Inventory api={api} say={say} />
              : shown === "returns" ? <Returns api={api} say={say} />
              : shown === "messages" ? <Messages api={api} say={say} />
              : shown === "manual" ? <ManualOrder api={api} say={say} openOrders={() => { reload(); go("orders"); }} />
              : shown === "setup" ? <Setup api={api} />
              : shown === "team" ? <Team api={api} say={say} me={me} />
              : shown === "reports" ? <Reports api={api} />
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
              : shown === "reviews" ? <Reviews api={api} say={say} />
              : shown === "activity" ? <Activity api={api} />
              : <Settings sb={sb} email={me} say={say} />}</div>
          </div>
        </SidebarInset>
      </SidebarProvider>
      {pal && <Palette api={api} tabs={tabs} onClose={() => setPal(false)} goTab={(t) => { go(t as Tab); setPal(false); }} openOrders={(query) => { setQ(query); go("orders"); setPal(false); }} />}
      <Toaster richColors position="bottom-right" />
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

function Skeleton() {
  return <div className="grid gap-4" aria-busy="true" aria-label="Loading"><Skel className="h-8 w-48" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Skel className="h-24" /><Skel className="h-24" /><Skel className="h-24" /><Skel className="h-24" /></div><Skel className="h-64" /></div>;
}
