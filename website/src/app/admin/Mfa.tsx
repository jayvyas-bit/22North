"use client";
import { useEffect, useState } from "react";
import type { browserSupabase } from "../../site/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill, useConfirm } from "./ui";
import { Copy, ShieldCheck } from "lucide-react";
import "./admin.css";
import "./admin-skin.css";

type Sb = NonNullable<ReturnType<typeof browserSupabase>>;
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);

/** The 6-digit box: big, numeric keypad on phones, and the phone offers the code from the authenticator app or a text. */
function CodeInput({ id, value, onChange, autoFocus }: { id: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return <Input id={id} className="adx-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required autoFocus={autoFocus} value={value} onChange={(e) => onChange(digits(e.target.value))} aria-describedby={id + "-h"} />;
}

// Second sign-in step with an authenticator app (Google Authenticator, 1Password, Authy...).
export function MfaVerify({ sb, onDone }: { sb: Sb; onDone: () => void }) {
  const [code, setCode] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const f = (await sb.auth.mfa.listFactors()).data?.totp?.[0];
    const r = f ? await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.trim() }) : { error: new Error("none") };
    setBusy(false);
    if (r.error) { setErr("That code did not work. Codes change every 30 seconds, so wait for a new one and try again."); setCode(""); } else onDone();
  }
  return <div className="adm flex min-h-svh items-center justify-center bg-muted/40 p-4"><Card className="w-full max-w-sm"><form onSubmit={go}>
    <CardHeader><span className="adx-gate-ic" aria-hidden="true"><ShieldCheck size={22} strokeWidth={1.7} /></span><CardTitle className="text-xl">Enter your code</CardTitle><CardDescription>Open your authenticator app and type the 6-digit code shown for 22° North.</CardDescription></CardHeader>
    <CardContent className="mt-4 grid gap-4">
      <div className="grid gap-2"><Label htmlFor="mf-c">6-digit code</Label><CodeInput id="mf-c" value={code} onChange={setCode} autoFocus /><p id="mf-c-h" className="adx-fine">The code changes every 30 seconds.</p></div>
      <Button disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Continue"}</Button>
      {err && <p className="text-sm text-destructive" role="alert">{err}</p>}
      <Button type="button" variant="link" className="h-auto justify-start p-0" onClick={() => sb.auth.signOut()}>Use a different account (sign out)</Button>
    </CardContent></form></Card></div>;
}

// Set up the authenticator app: scan the QR code, then type a code to confirm.
export function MfaEnroll({ sb, onDone, bare }: { sb: Sb; onDone: () => void; bare?: boolean }) {
  const [f, setF] = useState<{ id: string; qr: string; secret: string } | null>(null), [code, setCode] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      // Clear any half-finished setup first, otherwise Supabase refuses a second one.
      const old = (await sb.auth.mfa.listFactors()).data?.all?.filter((x) => x.status === "unverified") ?? [];
      for (const x of old) await sb.auth.mfa.unenroll({ factorId: x.id });
      const r = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator " + new Date().toISOString().slice(0, 10) });
      if (!live) return;
      if (r.error || !r.data) setErr("Could not start the setup. Reload the page and try again."); else setF({ id: r.data.id, qr: r.data.totp.qr_code, secret: r.data.totp.secret });
    })();
    return () => { live = false; };
  }, [sb]);
  async function go(e: React.FormEvent) {
    e.preventDefault(); if (!f) return; setErr(""); setBusy(true);
    const r = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.trim() });
    setBusy(false);
    if (r.error) { setErr("That code did not work. Check the app and type the newest code."); setCode(""); } else onDone();
  }
  async function copy() { if (!f) return; try { await navigator.clipboard.writeText(f.secret); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } }
  const body = <form onSubmit={go} className="adx-mfa">
    <ol className="adx-steps">
      <li><span className="adx-step-n" aria-hidden="true">1</span><div><b>Install an authenticator app</b><p>Google Authenticator, 1Password or Authy all work.</p></div></li>
      <li><span className="adx-step-n" aria-hidden="true">2</span><div><b>Scan this code with the app</b>
        {f ? <div className="adx-qr"><img src={f.qr} alt="QR code for the authenticator app" width={168} height={168} />
          <div><p className="adx-fine">Cannot scan? Type this key into the app instead.</p><div className="adx-key"><code>{f.secret}</code><Button type="button" variant="outline" size="sm" onClick={copy}><Copy size={13} aria-hidden="true" />{copied ? "Copied" : "Copy"}</Button></div></div></div>
          : !err && <p className="adx-fine" role="status">Preparing your code…</p>}</div></li>
      <li><span className="adx-step-n" aria-hidden="true">3</span><div><b>Type the 6-digit code it shows</b>
        <div className="grid gap-2"><Label htmlFor="mf-e" className="sr-only">6-digit code</Label><CodeInput id="mf-e" value={code} onChange={setCode} /><p id="mf-e-h" className="adx-fine">This proves the app is set up.</p></div></div></li>
    </ol>
    <Button disabled={busy || !f || code.length !== 6}>{busy ? "Checking…" : "Turn on two-step sign-in"}</Button>
    {err && <p className="text-sm text-destructive" role="alert">{err}</p>}
  </form>;
  return bare ? body : <div className="adm flex min-h-svh items-center justify-center bg-muted/40 p-4"><Card className="w-full max-w-md"><CardHeader><span className="adx-gate-ic" aria-hidden="true"><ShieldCheck size={22} strokeWidth={1.7} /></span><CardTitle className="text-xl">Secure your account</CardTitle><CardDescription>Your admin needs a second sign-in step, so a stolen password alone cannot open it. It takes a minute.</CardDescription></CardHeader>
    <CardContent className="mt-4 grid gap-4">{body}<Button type="button" variant="link" className="h-auto justify-start p-0" onClick={() => sb.auth.signOut()}>Sign out</Button></CardContent></Card></div>;
}

// Settings panel: shows whether the second step is on, and lets you turn it on or off.
export function MfaPanel({ sb, say }: { sb: Sb; say: (t: string, bad?: boolean) => void }) {
  const [fid, setFid] = useState<string | null | undefined>(undefined), [adding, setAdding] = useState(false);
  const ask = useConfirm();
  const load = () => sb.auth.mfa.listFactors().then(({ data }) => setFid(data?.totp?.[0]?.id ?? null));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function off() {
    if (!fid || !ask("Turn off two-step sign-in? Anyone with your password will be able to open the admin. You can turn it back on any time.")) return;
    const r = await sb.auth.mfa.unenroll({ factorId: fid });
    if (r.error) say("Could not turn it off. Sign in again with your code and retry.", true); else { say("Two-step sign-in is off. Turn it back on here whenever you like."); setFid(null); }
  }
  return <div className="adx-mfa-panel">
    {fid === undefined ? <p className="adx-fine" role="status">Checking…</p>
      : fid ? <><div className="adx-mfa-state"><StatusPill tone="ok">On</StatusPill><p>After your password, you type a 6-digit code from your authenticator app.</p></div><Button type="button" variant="outline" className="adx-danger" onClick={off}>Turn off</Button></>
        : adding ? <MfaEnroll sb={sb} bare onDone={() => { setAdding(false); say("Two-step sign-in is on. From now on you will be asked for a code after your password."); load(); }} />
          : <><div className="adx-mfa-state"><StatusPill tone="warn">Off</StatusPill><p>Adds a second step at sign-in, so a stolen password alone cannot open the admin. Recommended for the owner.</p></div><Button type="button" onClick={() => setAdding(true)}>Set up two-step sign-in</Button></>}
  </div>;
}
