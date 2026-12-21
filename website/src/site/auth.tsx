"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { browserSupabase } from "./supabase-browser";
import "./auth.css";

const ICO = {
  user: <><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.200 1.900 7 5.500"/></>,
  mail: <><rect x="3.500" y="5.500" width="17" height="13" rx="2"/><path d="m4 7.500 8 5.500 8-5.500"/></>,
  lock: <><rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/></>,
  box: <><path d="M4 8l8-4 8 4v8l-8 4-8-4V8Z"/><path d="m4 8 8 4 8-4M12 12v8"/></>,
  bolt: <path d="M13 3 5 13.500h6L10 21l8-10.500h-6L13 3Z"/>,
  heart: <path d="M12 20s-7-4.300-7-9.500A4 4 0 0 1 12 8a4 4 0 0 1 7 2.500C19 15.700 12 20 12 20Z"/>,
};
function Ico({ n }: { n: keyof typeof ICO }) { return <svg className="au-ico" viewBox="0 0 24 24" aria-hidden="true">{ICO[n]}</svg>; }
// Line illustrations in the site's arch-window style: a candle, incense with smoke, a sealed letter.
function Art({ kind }: { kind: "candle" | "incense" | "letter" }) {
  return (
    <svg className="au-art" viewBox="0 0 120 132" aria-hidden="true">
      <path d="M12 130V60a48 48 0 0 1 96 0v70" className="au-art-arch" />
      {kind === "candle" && <><path d="M60 50c-6 7-6 13 0 17 6-4 6-10 0-17Z" className="au-art-fl" /><path d="M60 69v8"/><path d="M36 100c0-5 2-8 6-8h36c4 0 6 3 6 8v16c0 5-4 8-8 8H44c-4 0-8-3-8-8v-16Z"/><path d="M36 100h48"/></>}
      {kind === "incense" && <><path d="M48 118 66 54M72 118 56 66"/><path d="M66 48c-5-6 5-9 0-15M56 60c-5-6 5-9 0-15" className="au-art-fl"/><path d="M38 118h44"/><path d="M44 118c1 5 5 7 16 7s15-2 16-7"/></>}
      {kind === "letter" && <><rect x="30" y="76" width="60" height="42" rx="4"/><path d="m30 82 30 22 30-22"/><path d="M60 40c-6 7-6 13 0 17 6-4 6-10 0-17Z" className="au-art-fl"/><path d="M60 59v10"/></>}
    </svg>
  );
}
export type Addr = { id: string; label: string; name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string };
export type Profile = { name?: string; phone?: string; addresses?: Addr[]; wishlist?: string[] };

// Who is signed in. Safe everywhere: without Supabase keys (canvas, local dev) it simply reports signed out.
export function useAuth() {
  const sb = browserSupabase();
  const [user, setUser] = useState<User | null>(null), [token, setToken] = useState<string | null>(null), [ready, setReady] = useState(!sb);
  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setToken(data.session?.access_token ?? null); setReady(true); });
    const { data } = sb.auth.onAuthStateChange((_e, s) => { setUser(s?.user ?? null); setToken(s?.access_token ?? null); });
    return () => data.subscription.unsubscribe();
  }, [sb]);
  const profile: Profile = (user?.user_metadata as Profile) ?? {};
  // Saved details (name, phone, addresses, wishlist) live in the user's own Supabase profile; no extra table needed.
  const save = useCallback(async (patch: Partial<Profile>) => {
    const { error } = await sb!.auth.updateUser({ data: patch });
    return !error;
  }, [sb]);
  return { sb, user, token, ready, profile, save, signedIn: !!user };
}

export const openAuth = (mode: "in" | "up" = "in", next?: string, prefill?: { email?: string; name?: string }) => window.dispatchEvent(new CustomEvent("22n-auth", { detail: { mode, next, ...prefill } }));

type Mode = "in" | "up" | "forgot";
export default function AuthModal() {
  const sb = browserSupabase();
  const [open, setOpen] = useState(false), [mode, setMode] = useState<Mode>("in"), [showPw, setShowPw] = useState(false), [next, setNext] = useState<string | undefined>();
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [note, setNote] = useState(""), [fe, setFe] = useState<{ n?: string; e?: string; p?: string }>({});
  const opener = useRef<HTMLElement | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const close = useCallback(() => {
    setOpen(false); setErr(""); setNote(""); setPw(""); setFe({});
    // Hand focus back to whatever opened the modal (or the menu button if that control has since closed).
    const o = opener.current; opener.current = null;
    setTimeout(() => { const t = o && o.isConnected ? o : document.querySelector<HTMLElement>('button[aria-label="Menu"]'); t?.focus(); }, 0);
  }, []);

  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent).detail ?? {}; setMode(d.mode === "up" ? "up" : "in"); setNext(d.next); if (d.email) setEmail(d.email); if (d.name) setName(d.name); setErr(""); setNote(""); setFe({}); if (!opener.current) opener.current = document.activeElement as HTMLElement | null; setOpen(true); };
    window.addEventListener("22n-auth", on);
    return () => window.removeEventListener("22n-auth", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      const box = document.querySelector<HTMLElement>(".au"); if (!box) return;
      const f = [...box.querySelectorAll<HTMLElement>("input,button:not([disabled]),a[href]")]; if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    addEventListener("keydown", k);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    const t = setTimeout(() => first.current?.focus(), 50);
    return () => { removeEventListener("keydown", k); document.body.style.overflow = prev; clearTimeout(t); };
  }, [open, close, mode]);
  useEffect(() => { // close by itself once signed in
    if (!sb || !open) return;
    const { data } = sb.auth.onAuthStateChange((e, s) => { if (e === "SIGNED_IN" && s) { close(); if (next) location.assign(next); } });
    return () => data.subscription.unsubscribe();
  }, [sb, open, next, close]);

  if (!open || !sb) return null;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setNote("");
    const v: { n?: string; e?: string; p?: string } = {};
    if (mode === "up" && !name.trim()) v.n = "Tell us your name.";
    if (!email.trim()) v.e = "Enter your email address."; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) v.e = "That email does not look right. Check it and try again.";
    if (mode !== "forgot") { if (!pw) v.p = "Enter your password."; else if (mode === "up" && pw.length < 8) v.p = "Use at least 8 characters."; }
    setFe(v);
    if (v.n || v.e || v.p) { document.getElementById(v.n ? "au-n" : v.e ? "au-e" : "au-p")?.focus(); return; }
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await sb!.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) setErr(/confirm/i.test(error.message) ? "Please confirm your email first. We sent you a link." : "That email and password did not match.");
      } else if (mode === "up") {
                const { data, error } = await sb!.auth.signUp({ email: email.trim(), password: pw, options: { data: { name: name.trim() }, emailRedirectTo: location.origin + "/account" } });
        if (error) setErr(/registered|exists/i.test(error.message) ? "There is already an account with that email. Try signing in." : "We could not create the account. Please try again.");
        else if (!data.session) setNote("Almost done. We emailed you a link to confirm your address.");
      } else {
        const { error } = await sb!.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + "/account?reset=1" });
        if (error) setErr("We could not send that. Check the email address."); else setNote("If there is an account with that email, a reset link is on its way.");
      }
    } finally { setBusy(false); }
  }
  async function google() {
    setErr(""); setBusy(true);
    const { error } = await sb!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + (next ?? "/account") } });
    if (error) { setBusy(false); setErr("Google sign-in is not available right now."); }
  }
  const title = mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Reset password";
  return (
    <div className="au-scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="au" role="dialog" aria-modal="true" aria-labelledby="au-t">
        <button type="button" className="au-x" aria-label="Close" onClick={close}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
        <Art kind={note ? "letter" : mode === "up" ? "incense" : "candle"} />
        <h2 id="au-t">{title}</h2>
        <p className="au-sub">{mode === "in" ? "Welcome back. Your orders and details are waiting." : mode === "up" ? "Save your details and follow your orders. You never need an account to buy." : "Enter your email and we will send a link to set a new password."}</p>
        {note ? <p className="au-note" role="status">{note}</p> : (
          <form onSubmit={submit} noValidate>
            {mode === "up" && <><label htmlFor="au-n">Name</label><div className="au-f"><Ico n="user" /><input id="au-n" ref={first} autoComplete="name" aria-invalid={!!fe.n} aria-describedby={fe.n ? "au-n-e" : undefined} value={name} onChange={(e) => setName(e.target.value)} /></div>{fe.n && <p className="au-fe" id="au-n-e" role="alert">{fe.n}</p>}</>}
            <label htmlFor="au-e">Email</label><div className="au-f"><Ico n="mail" /><input id="au-e" ref={mode === "up" ? undefined : first} type="email" autoComplete="email" aria-invalid={!!fe.e} aria-describedby={fe.e ? "au-e-e" : undefined} value={email} onChange={(e) => setEmail(e.target.value)} /></div>{fe.e && <p className="au-fe" id="au-e-e" role="alert">{fe.e}</p>}
            {mode !== "forgot" && <><label htmlFor="au-p">Password</label><div className="au-f au-pw"><Ico n="lock" /><input id="au-p" type={showPw ? "text" : "password"} aria-invalid={!!fe.p} aria-describedby={fe.p ? "au-p-e" : mode === "up" ? "au-p-h" : undefined} autoComplete={mode === "in" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} /><button type="button" className="au-eye" aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw} onClick={() => setShowPw((v) => !v)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{showPw && <path d="M4 4l16 16"/>}</svg></button></div>{fe.p && <p className="au-fe" id="au-p-e" role="alert">{fe.p}</p>}{mode === "up" && !fe.p && <p className="au-hint" id="au-p-h">At least 8 characters.</p>}</>}
            {mode === "up" && <ul className="au-perks"><li><Ico n="box" />Track every order</li><li><Ico n="bolt" />Faster checkout</li><li><Ico n="heart" />Early word on new batches</li></ul>}
            {mode === "in" && <button type="button" className="au-link" onClick={() => { setMode("forgot"); setErr(""); setFe({}); }}>Forgot your password?</button>}
            <button className="au-go" disabled={busy}>{busy ? "Please wait…" : title}</button>
            {err && <p className="au-err" role="alert">{err}</p>}
            {mode !== "forgot" && <><p className="au-or"><span>or</span></p><button type="button" className="au-alt au-google" disabled={busy} onClick={google}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.6-3.9 2.6-6.6Z"/><path d="M12 21c2.4 0 4.5-.8 5.9-2.2L15 16.6c-.8.5-1.8.9-3 .9-2.300 0-4.300-1.600-5-3.700H4v2.300A9 9 0 0 0 12 21Z"/><path d="M7 13.800a5.400 5.400 0 0 1 0-3.600V7.900H4a9 9 0 0 0 0 8.200l3-2.300Z"/><path d="M12 6.600c1.300 0 2.500.5 3.400 1.300l2.500-2.500A9 9 0 0 0 4 7.900l3 2.300c.7-2.100 2.700-3.600 5-3.600Z"/></svg>Continue with Google</button></>}
          </form>)}
        <p className="au-foot">
          {mode === "in" ? <>New here? <button type="button" className="au-link" onClick={() => { setMode("up"); setErr(""); setNote(""); setFe({}); }}>Create an account</button></>
            : <>Already have an account? <button type="button" className="au-link" onClick={() => { setMode("in"); setErr(""); setNote(""); setFe({}); }}>Sign in</button></>}
        </p>
      </div>
    </div>
  );
}
