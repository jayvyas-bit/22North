"use client";
import { useEffect, useState } from "react";
import type { browserSupabase } from "../../site/supabase-browser";

type Sb = NonNullable<ReturnType<typeof browserSupabase>>;

// Second sign-in step with an authenticator app (Google Authenticator, 1Password, Authy...).
export function MfaVerify({ sb, onDone }: { sb: Sb; onDone: () => void }) {
  const [code, setCode] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const f = (await sb.auth.mfa.listFactors()).data?.totp?.[0];
    const r = f ? await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.trim() }) : { error: new Error("none") };
    setBusy(false);
    if (r.error) setErr("That code did not work. Codes change every 30 seconds."); else onDone();
  }
  return <div className="ad ad-auth"><form className="ad-card" onSubmit={go}>
    <h1>Enter your code</h1><p className="ad-sub">Open your authenticator app and type the 6-digit code for 22° North.</p>
    <label className="ad-lab" htmlFor="mf-c">6-digit code</label><input id="mf-c" className="ad-in" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
    <div style={{ marginTop: 18 }}><button className="ad-btn pri" style={{ width: "100%" }} disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Continue"}</button></div>
    {err && <p className="ad-err" role="alert">{err}</p>}
    <p style={{ marginTop: 16 }}><button type="button" className="ad-btn sm" onClick={() => sb.auth.signOut()}>Sign out</button></p>
  </form></div>;
}

// Set up the authenticator app: scan the QR code, then type a code to confirm.
export function MfaEnroll({ sb, onDone, bare }: { sb: Sb; onDone: () => void; bare?: boolean }) {
  const [f, setF] = useState<{ id: string; qr: string; secret: string } | null>(null), [code, setCode] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      // Clear any half-finished setup first, otherwise Supabase refuses a second one.
      const old = (await sb.auth.mfa.listFactors()).data?.all?.filter((x) => x.status === "unverified") ?? [];
      for (const x of old) await sb.auth.mfa.unenroll({ factorId: x.id });
      const r = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator " + new Date().toISOString().slice(0, 10) });
      if (!live) return;
      if (r.error || !r.data) setErr("Could not start the setup. Reload and try again."); else setF({ id: r.data.id, qr: r.data.totp.qr_code, secret: r.data.totp.secret });
    })();
    return () => { live = false; };
  }, [sb]);
  async function go(e: React.FormEvent) {
    e.preventDefault(); if (!f) return; setErr(""); setBusy(true);
    const r = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.trim() });
    setBusy(false);
    if (r.error) setErr("That code did not work. Check the app and try the new code."); else onDone();
  }
  const body = <form onSubmit={go}>
    <p className="ad-sub">1. Scan this with an authenticator app. 2. Type the 6-digit code it shows.</p>
    {f ? <><img src={f.qr} alt="QR code for the authenticator app" width={180} height={180} style={{ background: "white", padding: 8, borderRadius: 8 }} />
      <p className="ad-mute" style={{ fontSize: 12, wordBreak: "break-all" }}>Cannot scan? Enter this key: <code>{f.secret}</code></p></> : !err && <p className="ad-mute">Preparing…</p>}
    <label className="ad-lab" htmlFor="mf-e">6-digit code</label><input id="mf-e" className="ad-in" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
    <div style={{ marginTop: 14 }}><button className="ad-btn pri" disabled={busy || !f || code.length !== 6}>{busy ? "Checking…" : "Turn on"}</button></div>
    {err && <p className="ad-err" role="alert">{err}</p>}
  </form>;
  return bare ? body : <div className="ad ad-auth"><div className="ad-card"><h1>Secure your account</h1>{body}<p style={{ marginTop: 16 }}><button type="button" className="ad-btn sm" onClick={() => sb.auth.signOut()}>Sign out</button></p></div></div>;
}

// Settings panel: shows whether the second step is on, and lets you turn it on or off.
export function MfaPanel({ sb, say }: { sb: Sb; say: (t: string, bad?: boolean) => void }) {
  const [fid, setFid] = useState<string | null | undefined>(undefined), [adding, setAdding] = useState(false);
  const load = () => sb.auth.mfa.listFactors().then(({ data }) => setFid(data?.totp?.[0]?.id ?? null));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function off() {
    if (!fid || !window.confirm("Turn off the authenticator app for your account?")) return;
    const r = await sb.auth.mfa.unenroll({ factorId: fid });
    if (r.error) say("Could not turn it off. Sign in again with your code and retry.", true); else { say("Turned off."); setFid(null); }
  }
  return <div className="ad-panel"><h3>Authenticator app</h3>
    {fid === undefined ? <p className="ad-mute">Loading…</p> : fid ? <><p style={{ marginTop: 0 }}><span className="ad-pill ok">On</span> You are asked for a 6-digit code after your password.</p><button className="ad-btn sm bad" onClick={off}>Turn off</button></>
      : adding ? <MfaEnroll sb={sb} bare onDone={() => { setAdding(false); say("Authenticator app turned on."); load(); }} />
      : <><p style={{ marginTop: 0, color: "var(--ad-mute)" }}>Adds a second step at sign-in, so a stolen password alone cannot open the admin.</p><button className="ad-btn pri" onClick={() => setAdding(true)}>Set up</button></>}
  </div>;
}
