"use client";
import { useEffect, useState } from "react";
import type { Api } from "../AdminViews";
import { Field, FormSection, InlineStatus, StatusPill } from "../ui";
import { MfaPanel } from "../Mfa";
import { SaveBar } from "./SaveBar";
import { Eye, EyeOff } from "lucide-react";

type Say = (t: string, bad?: boolean) => void;
type Setup = { env: { name: string; label: string; needed: boolean; ok: boolean }[] };
// Shop details live in the hosting settings; this screen only shows whether each one is filled in.
const DETAILS: [string, string][] = [["OWNER_EMAIL", "Email for new-order alerts"], ["NEXT_PUBLIC_PHONE", "Phone number on the site"], ["NEXT_PUBLIC_STUDIO_ADDRESS", "Studio address on the site"], ["BUSINESS_GSTIN", "GSTIN on invoices"], ["BUSINESS_ADDRESS", "Seller address on invoices"], ["DELHIVERY_PICKUP_PINCODE", "Studio pincode (for delivery zones)"]];

export function Settings({ sb, email, say, api }: { sb: any; email: string; say: Say; api?: Api }) {
  const [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [setup, setSetup] = useState<Setup | null>(null);
  useEffect(() => { api?.("/api/admin/setup").then((r) => { if (r.ok) setSetup(r.data); }); }, [api]);
  const short = pw.length > 0 && pw.length < 10, mismatch = pw2.length > 0 && pw !== pw2;
  const problem = pw.length === 0 ? undefined : pw.length < 10 ? "The password needs at least 10 characters." : pw !== pw2 ? "The two passwords do not match yet." : undefined;
  async function save() {
    if (problem || !pw) return;
    setBusy(true); const { error } = await sb.auth.updateUser({ password: pw }); setBusy(false);
    if (error) say("Could not set the password. Sign in again and retry.", true); else { say("Password saved. Use it the next time you sign in."); setPw(""); setPw2(""); }
  }
  return <div className="adx-settings">
    <div className="ad-panel"><FormSection title="Your account" description="How you sign in to this admin.">
      <div className="adx-kv"><span>Signed in as</span><b>{email}</b></div>
      <div className="adx-pwgrid">
        <Field label="New password" hint="At least 10 characters. A few words together is easy to remember and hard to guess." error={short ? "Use at least 10 characters." : undefined}>
          <input type={show ? "text" : "password"} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="Type it again" error={mismatch ? "The two do not match." : undefined}>
          <input type={show ? "text" : "password"} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Field>
      </div>
      <div><button type="button" className="adx-linkbtn" aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}{show ? "Hide the password" : "Show the password"}</button></div>
    </FormSection></div>

    <div className="ad-panel"><FormSection title="Two-step sign-in" description="A 6-digit code from your phone, asked for after your password."><MfaPanel sb={sb} say={say} /></FormSection></div>

    <div className="ad-panel"><FormSection title="Shop details" description="These come from your hosting settings, so they are shown here but changed there. Your developer can update them.">
      {!setup ? <p className="adx-fine">Checking…</p> : <ul className="adx-kvlist">{DETAILS.map(([n, label]) => { const e = setup.env.find((x) => x.name === n); return <li key={n}><span>{label}</span>{e?.ok ? <StatusPill tone="ok">Set</StatusPill> : <StatusPill>Not set yet</StatusPill>}</li>; })}</ul>}
    </FormSection></div>

    <div className="ad-panel"><FormSection title="Who can sign in" description="Only people on the Team screen can open this admin. Owners can do everything. Packers see orders and the pack list, support sees messages, returns and reviews, and managers run the day to day.">
      <InlineStatus tone="info" detail="The emails set as ADMIN_EMAILS in Vercel are always owners, as a safety net. A shopper's account never gets access unless an owner adds it on the Team screen.">Shoppers cannot get in by signing up</InlineStatus>
    </FormSection></div>

    <div className="adx-split-foot"><SaveBar hideWhenClean dirty={pw.length > 0} busy={busy} saveLabel="Save password" problems={problem} onSave={save} onDiscard={() => { setPw(""); setPw2(""); }} note="Applies the next time you sign in." /></div>
  </div>;
}
