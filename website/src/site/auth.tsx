"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { browserSupabase } from "./supabase-browser";
import "./auth.css";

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
    // The profile is stored by the browser itself, so keep it small: a few addresses, a bounded wishlist, short strings.
    const t = (v: unknown, n: number) => String(v ?? "").slice(0, n);
    const clean: Partial<Profile> = { ...patch };
    if (clean.wishlist) clean.wishlist = clean.wishlist.map((x) => t(x, 80)).slice(0, 100);
    if (clean.addresses) clean.addresses = clean.addresses.slice(0, 10).map((a) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, t(v, 200)])) as unknown as Addr);
    if (clean.name !== undefined) clean.name = t(clean.name, 80);
    if (clean.phone !== undefined) clean.phone = t(clean.phone, 20);
    const { error } = await sb!.auth.updateUser({ data: clean });
    return !error;
  }, [sb]);
  return { sb, user, token, ready, profile, save, signedIn: !!user };
}

export const openAuth = (mode: "in" | "up" | "link" = "in", next?: string, prefill?: { email?: string; name?: string }) => window.dispatchEvent(new CustomEvent("22n-auth", { detail: { mode, next, ...prefill } }));

type Mode = "in" | "up" | "forgot" | "phone" | "link";
/** Mobile-number sign-in is hidden until SMS codes are working again (SMS is paused). Set to true to bring the link back. */
const PHONE_SIGNIN = false;
export default function AuthModal() {
  const sb = browserSupabase();
  const [open, setOpen] = useState(false), [mode, setMode] = useState<Mode>("in"), [showPw, setShowPw] = useState(false), [next, setNext] = useState<string | undefined>();
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [pw, setPw] = useState("");
  const [ph, setPh] = useState(""), [otp, setOtp] = useState(""), [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [note, setNote] = useState(""), [fe, setFe] = useState<{ n?: string; e?: string; p?: string }>({});
  const opener = useRef<HTMLElement | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const close = useCallback(() => {
    setOpen(false); setErr(""); setNote(""); setPw(""); setFe({}); setOtp(""); setSent(false);
    // Hand focus back to whatever opened the modal (or the menu button if that control has since closed).
    const o = opener.current; opener.current = null;
    setTimeout(() => { const t = o && o.isConnected ? o : document.querySelector<HTMLElement>('button[aria-label="Menu"]'); t?.focus(); }, 0);
  }, []);

  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent).detail ?? {}; setMode(d.mode === "up" ? "up" : d.mode === "link" ? "link" : "in"); setNext(d.next); if (d.email) setEmail(d.email); if (d.name) setName(d.name); setErr(""); setNote(""); setFe({}); if (!opener.current) opener.current = document.activeElement as HTMLElement | null; setOpen(true); };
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

  // Hearts tapped while signed out were kept on this device. Once signed in, fold them into the account's wishlist, once.
  useEffect(() => {
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((e, sess) => {
      if (!sess || (e !== "SIGNED_IN" && e !== "INITIAL_SESSION")) return;
      let local: string[] = []; try { const v = JSON.parse(localStorage.getItem("22n-wish") || "[]"); if (Array.isArray(v)) local = v.filter((x) => typeof x === "string"); } catch { /* none */ }
      if (!local.length) return;
      const have = ((sess.user.user_metadata as Profile)?.wishlist ?? []) as string[], merged = [...have, ...local.filter((x) => !have.includes(x))].slice(0, 100);
      try { localStorage.removeItem("22n-wish"); } catch { /* private mode */ }
      window.dispatchEvent(new Event("22n-wish"));
      if (merged.length !== have.length) setTimeout(() => { sb.auth.updateUser({ data: { wishlist: merged } }); }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [sb]);

  if (!open || !sb) return null;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setNote("");
    const v: { n?: string; e?: string; p?: string } = {};
    if (mode === "up" && !name.trim()) v.n = "Please tell us your name.";
    if (!email.trim()) v.e = "Please enter your email address."; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) v.e = "That email does not look right. Check it and try again.";
    if (mode !== "forgot" && mode !== "link") { if (!pw) v.p = "Please enter your password."; else if (mode === "up" && pw.length < 8) v.p = "Use at least 8 characters."; }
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
      } else if (mode === "link") {
        // One link by email: opens the account (creating it the first time). No password to invent or forget.
        const { error } = await sb!.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: location.origin + (next ?? "/account"), shouldCreateUser: true, ...(name.trim() ? { data: { name: name.trim() } } : {}) } });
        if (error) setErr(/rate|seconds|too many/i.test(error.message) ? "Please wait a minute before asking for another link." : "We could not send that link. Check the email address and try again."); else setNote(`We sent a link to ${email.trim()}. Open it on this phone and you are in.`);
      } else {
        const { error } = await sb!.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + "/account?reset=1" });
        if (error) setErr("We could not send that. Check the email address."); else setNote("If there is an account with that email, a reset link is on its way.");
      }
    } finally { setBusy(false); }
  }
  // Phone sign-in: a code by SMS, then a one-time token the browser swaps for a session. Only for numbers linked in Settings.
  async function phoneStep(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (!/^[6-9]\d{9}$/.test(ph)) { setErr("Enter your 10-digit mobile number."); return; }
    setBusy(true);
    try {
      if (!sent) {
        const r = await fetch("/api/otp/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: ph }) });
        const j = await r.json().catch(() => ({}));
        if (r.status === 429) setErr("Too many tries. Please wait a little and try again.");
        else if (!r.ok || j.required === false) setErr("Phone sign-in is not available right now. Please use your email.");
        else { setSent(true); setNote(""); }
      } else {
        const r = await fetch("/api/auth/phone", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: ph, code: otp }) });
        const j = await r.json().catch(() => ({}));
        if (r.status === 429) setErr("Too many tries. Please wait a little and try again.");
        else if (!r.ok || !j.tokenHash) setErr("That code did not work, or this number is not linked to an account yet. You can link it in Settings after signing in with your email.");
        else { const { error } = await sb!.auth.verifyOtp({ token_hash: j.tokenHash, type: "email" }); if (error) setErr("We could not sign you in. Please try again."); }
      }
    } finally { setBusy(false); }
  }
  async function google() {
    setErr(""); setBusy(true);
    const { error } = await sb!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + (next ?? "/account") } });
    if (error) { setBusy(false); setErr("Google sign-in is not available right now."); }
  }
  const title = mode === "in" || mode === "phone" ? "Sign in" : mode === "up" ? "Create account" : mode === "link" ? "Continue with email" : "Reset password";
  return (
    <div className="au-scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="au" role="dialog" aria-modal="true" aria-labelledby="au-t">
        <button type="button" className="au-x" aria-label="Close" onClick={close}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
        <h2 id="au-t">{title}</h2>
        <p className="au-sub">{mode === "phone" ? "Use the mobile number linked to your account." : mode === "in" ? "Welcome back. Your orders and details are waiting." : mode === "up" ? "Save your details and follow your orders. You never need an account to buy." : mode === "link" ? "We email you a link. No password to remember. If you are new, this makes your account." : "Enter your email and we will send a link to set a new password."}</p>
        {!note && mode !== "forgot" && mode !== "phone" && mode !== "link" && <><button type="button" className="au-alt au-google" disabled={busy} onClick={google}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>Continue with Google</button><button type="button" className="au-alt au-maillink" disabled={busy} onClick={() => { setMode("link"); setErr(""); setFe({}); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16v11H4z" /><path d="M4.5 7l7.5 6 7.5-6" /></svg>Email me a link, no password</button><p className="au-or"><span>or use email</span></p></>}
        {mode === "phone" && !note && (
          <form onSubmit={phoneStep} noValidate>
            <label htmlFor="au-ph">Mobile number</label><div className="au-f"><input id="au-ph" ref={first} type="tel" inputMode="numeric" autoComplete="tel-national" enterKeyHint="next" placeholder="10-digit number" disabled={sent} value={ph} onChange={(e) => setPh(e.target.value.replace(/\D/g, "").slice(0, 10))} /></div>
            {sent && <><label htmlFor="au-otp">Code we sent you</label><div className="au-f"><input id="au-otp" type="text" inputMode="numeric" autoComplete="one-time-code" enterKeyHint="go" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} /></div></>}
            <button className="au-go" disabled={busy || (sent && otp.length !== 6)}>{busy ? "Please wait…" : sent ? "Sign in" : "Send code"}</button>
            {err && <p className="au-err" role="alert">{err}</p>}
          </form>)}
        {mode === "phone" ? null : note ? <p className="au-note" role="status">{note}</p> : (
          <form onSubmit={submit} noValidate>
            {(mode === "up" || (mode === "link" && name)) && <><label htmlFor="au-n">Name</label><div className="au-f"><input id="au-n" ref={first} autoComplete="name" enterKeyHint="next" aria-invalid={!!fe.n} aria-describedby={fe.n ? "au-n-e" : undefined} value={name} onChange={(e) => setName(e.target.value)} /></div>{fe.n && <p className="au-fe" id="au-n-e" role="alert">{fe.n}</p>}</>}
            <label htmlFor="au-e">Email</label><div className="au-f"><input id="au-e" ref={mode === "up" ? undefined : first} type="email" autoComplete="email" enterKeyHint="next" aria-invalid={!!fe.e} aria-describedby={fe.e ? "au-e-e" : undefined} value={email} onChange={(e) => setEmail(e.target.value)} /></div>{fe.e && <p className="au-fe" id="au-e-e" role="alert">{fe.e}</p>}
            {mode !== "forgot" && mode !== "link" && <><label htmlFor="au-p">Password</label><div className="au-f au-pw"><input id="au-p" enterKeyHint="go" type={showPw ? "text" : "password"} aria-invalid={!!fe.p} aria-describedby={fe.p ? "au-p-e" : mode === "up" ? "au-p-h" : undefined} autoComplete={mode === "in" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} /><button type="button" className="au-eye" aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw} onClick={() => setShowPw((v) => !v)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{showPw && <path d="M4 4l16 16"/>}</svg></button></div>{fe.p && <p className="au-fe" id="au-p-e" role="alert">{fe.p}</p>}{mode === "up" && !fe.p && <p className="au-hint" id="au-p-h">At least 8 characters.</p>}</>}
            {mode === "in" && <button type="button" className="au-link" onClick={() => { setMode("forgot"); setErr(""); setFe({}); }}>Forgot your password?</button>}
                        {PHONE_SIGNIN && mode === "in" && <button type="button" className="au-link" onClick={() => { setMode("phone"); setErr(""); setFe({}); }}>Sign in with mobile number</button>}
            <button className="au-go" disabled={busy}>{busy ? "Please wait…" : title}</button>
            {err && <p className="au-err" role="alert">{err}</p>}
                      </form>)}
        <p className="au-foot">
          {mode === "phone" ? <><button type="button" className="au-link" onClick={() => { setMode("in"); setErr(""); setSent(false); setOtp(""); }}>Use email instead</button></> : mode === "link" ? <>Prefer a password? <button type="button" className="au-link" onClick={() => { setMode("in"); setErr(""); setNote(""); setFe({}); }}>Sign in</button></> : mode === "in" ? <>New here? <button type="button" className="au-link" onClick={() => { setMode("up"); setErr(""); setNote(""); setFe({}); }}>Create an account</button></>
            : <>Already have an account? <button type="button" className="au-link" onClick={() => { setMode("in"); setErr(""); setNote(""); setFe({}); }}>Sign in</button></>}
        </p>
      </div>
    </div>
  );
}
