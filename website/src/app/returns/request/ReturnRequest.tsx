"use client";
import { useEffect, useState } from "react";
import { useAuth } from "../../../site/auth";
import PageChrome from "../../../site/PageChrome";
import Link from "../../../site/Link";
import { Button, TextField } from "../../../ui";

const REASONS: [string, string][] = [["damaged", "It arrived damaged or broken"], ["wrong_item", "It is not what I ordered"], ["defective", "It is defective"], ["other", "Something else"]];
const KINDS: [string, string][] = [["replacement", "Send me a replacement"], ["refund", "Refund me"]];
const ERR: Record<string, string> = {
  not_found: "We could not find that order with that email. Check both and try again.",
  not_delivered: "That order has not shipped yet. If you want to cancel it, do that from your account, or write to us from the contact page.",
  too_old: "That order is too old for an online request. Please write to us from the contact page.",
  already_open: "You already have a request open for that order. We will reply within 2 working days.",
  unavailable: "We cannot take requests here right now. Please write to us from the contact page.",
};

export default function ReturnRequest() {
  const [orderId, setOrderId] = useState(""), [email, setEmail] = useState(""), [kind, setKind] = useState("replacement"), [reason, setReason] = useState("damaged"), [details, setDetails] = useState(""), [hp, setHp] = useState("");
  const [state, setState] = useState<"" | "sending" | "sent" | "failed">(""), [ref, setRef] = useState(""), [msg, setMsg] = useState("");
  const { user } = useAuth();
  // Coming from the account page: the order number and the signed-in email are already known.
  useEffect(() => { const id = new URLSearchParams(location.search).get("id"); if (id) setOrderId(id.toUpperCase().slice(0, 13)); }, []);
  useEffect(() => { if (user?.email) setEmail((v) => v || user.email!); }, [user]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (state === "sending") return;
    // A mistyped order number is the commonest slip: say so here instead of sending it and getting a vague failure back.
    if (!/^22N-[0-9A-F]{8}$/i.test(orderId.trim())) { setMsg("That order number does not look right. It looks like 22N-XXXXXXXX, and it is in your confirmation email."); setState("failed"); return; }
    setState("sending"); setMsg("");
    try {
      const r = await fetch("/api/returns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId, email, kind, reason, details, website: hp }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) { setRef(d.ref ?? ""); setState("sent"); return; }
      setMsg(r.status === 429 ? "Too many tries. Please wait a little and try again." : ERR[d?.error] ?? "We could not send that. Please try again, or write to us from the contact page."); setState("failed");
    } catch { setMsg("We could not send that. Please try again."); setState("failed"); }
  }
  return (
    <PageChrome active="contact">
      <div className="cx-search">
        <div className="cx-sq">
          <h1>Start a return.</h1>
          <p className="cx-lede">For items that arrived damaged, broken, defective or not as ordered, within 7 days of delivery. Read the <Link to="/returns" label="Returns" className="cx-link">returns page</Link> first.</p>
        </div>
        <div className="cx-sr cx-sr-form">
          {state === "sent" ? <p className="cx-msg" role="status">Thank you. Your request is {ref}. We have emailed you. Please reply to that email with clear photos of the item and the packaging, and keep the original box. We reply within 2 working days.</p> :
          <form className="cx-form" onSubmit={submit}>
            <TextField label="Order number" id="r-o" value={orderId} onChange={(e) => setOrderId(e.target.value)} required maxLength={13} hint="It looks like 22N-XXXXXXXX" autoComplete="off" />
            <TextField label="Email used for the order" id="r-e" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" maxLength={120} />
            <fieldset className="cx-choices"><legend>What went wrong</legend>{REASONS.map(([v, l]) => <label key={v} className="cx-choice"><input type="radio" name="reason" checked={reason === v} onChange={() => setReason(v)} /><span>{l}</span></label>)}</fieldset>
            <fieldset className="cx-choices"><legend>What would you like</legend>{KINDS.map(([v, l]) => <label key={v} className="cx-choice"><input type="radio" name="kind" checked={kind === v} onChange={() => setKind(v)} /><span>{l}</span></label>)}</fieldset>
            <TextField label="Tell us what happened" id="r-d" multiline rows={5} value={details} onChange={(e) => setDetails(e.target.value)} required maxLength={2000} />
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
            <Button type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send request"}</Button>
            {state === "failed" && <p className="cx-msg cx-bad" role="alert">{msg}</p>}
          </form>}
        </div>
      </div>
    </PageChrome>
  );
}
