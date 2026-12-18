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
    const { error } = await sb!.auth.updateUser({ data: patch });
    return !error;
  }, [sb]);
  return { sb, user, token, ready, profile, save, signedIn: !!user };
}

export const openAuth = (mode: "in" | "up" = "in", next?: string, prefill?: { email?: string; name?: string }) => window.dispatchEvent(new CustomEvent("22n-auth", { detail: { mode, next, ...prefill } }));

type Mode = "in" | "up" | "forgot";
export default function AuthModal() {
  const sb = browserSupabase();
  const [open, setOpen] = useState(false), [mode, setMode] = useState<Mode>("in"), [next, setNext] = useState<string | undefined>();
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [note, setNote] = useState("");
  const first = useRef<HTMLInputElement>(null);
  const close = useCallback(() => { setOpen(false); setErr(""); setNote(""); setPw(""); }, []);

  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent).detail ?? {}; setMode(d.mode === "up" ? "up" : "in"); setNext(d.next); if (d.email) setEmail(d.email); if (d.name) setName(d.name); setErr(""); setNote(""); setOpen(true); };
    window.addEventListener("22n-auth", on);
    return () => window.removeEventListener("22n-auth", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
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
    e.preventDefault(); setErr(""); setNote(""); setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await sb!.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) setErr(/confirm/i.test(error.message) ? "Please confirm your email first. We sent you a link." : "That email and password did not match.");
      } else if (mode === "up") {
        if (pw.length < 8) { setErr("Use at least 8 characters for your password."); return; }
        const { data, error } = await sb!.auth.signUp({ email: email.trim(), password: pw, options: { data: { name: name.trim() }, emailRedirectTo: location.origin + "/account" } });
        if (error) setErr(/registered|exists/i.test(error.message) ? "There is already an account with that email. Try signing in." : "We could not create the account. Please try again.");
        else if (!data.session) setNote("Almost done. We emailed you a link to confirm your address.");
      } else {
        const { error } = await sb!.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + "/account?reset=1" });
        if (error) setErr("We could not send that. Check the email address."); else setNote("If there is an account with that email, a reset link is on its way.");
      }
    } finally { setBusy(false); }
  }
  async function magic() {
    if (!email.trim()) { setErr("Enter your email first."); return; }
    setErr(""); setBusy(true);
    const { error } = await sb!.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: location.origin + (next ?? "/account") } });
    setBusy(false);
    if (error) setErr("We could not send the link. Check the email address."); else setNote("We emailed you a sign-in link. No password needed.");
  }
  const title = mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Reset password";
  return (
    <div className="au-scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="au" role="dialog" aria-modal="true" aria-labelledby="au-t">
        <button type="button" className="au-x" aria-label="Close" onClick={close}>✕</button>
        <h2 id="au-t">{title}</h2>
        <p className="au-sub">{mode === "in" ? "Welcome back. See your orders and saved items." : mode === "up" ? "Save your details, track orders and keep a wishlist. You never need an account to buy." : "Enter your email and we will send a link to set a new password."}</p>
        {note ? <p className="au-note" role="status">{note}</p> : (
          <form onSubmit={submit} noValidate={false}>
            {mode === "up" && <><label htmlFor="au-n">Name</label><input id="au-n" ref={first} required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></>}
            <label htmlFor="au-e">Email</label><input id="au-e" ref={mode === "up" ? undefined : first} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            {mode !== "forgot" && <><label htmlFor="au-p">Password</label><input id="au-p" type="password" required minLength={mode === "up" ? 8 : undefined} autoComplete={mode === "in" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} /></>}
            {mode === "in" && <button type="button" className="au-link" onClick={() => { setMode("forgot"); setErr(""); }}>Forgot your password?</button>}
            <button className="au-go" disabled={busy}>{busy ? "Please wait…" : title}</button>
            {err && <p className="au-err" role="alert">{err}</p>}
            {mode === "in" && <button type="button" className="au-alt" disabled={busy} onClick={magic}>Email me a sign-in link instead</button>}
          </form>)}
        <p className="au-foot">
          {mode === "in" ? <>New here? <button type="button" className="au-link" onClick={() => { setMode("up"); setErr(""); setNote(""); }}>Create an account</button></>
            : <>Already have an account? <button type="button" className="au-link" onClick={() => { setMode("in"); setErr(""); setNote(""); }}>Sign in</button></>}
        </p>
      </div>
    </div>
  );
}
