"use client";
import { useState } from "react";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import { Button, TextField } from "../../ui";

// Sends to our inbox. If the server cannot take it (no mail or database set up), fall back to the visitor's own mail app.
export default function Contact() {
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [msg, setMsg] = useState(""), [hp, setHp] = useState("");
  const [ticket, setTicket] = useState("");
  const [state, setState] = useState<"" | "sending" | "sent" | "mail" | "failed" | "busy" | "blank">("");
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (state === "sending") return;
    if (!msg.trim() || !name.trim()) { setState("blank"); document.getElementById(!name.trim() ? "c-n" : "c-m")?.focus(); return; } // spaces alone are not a message
    setState("sending");
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, email, message: msg, website: hp }) });
      if (r.ok) { setTicket((await r.json().catch(() => ({})))?.ticket ?? ""); setState("sent"); setMsg(""); return; }
      if (r.status === 429) { setState("busy"); return; }
      if (r.status === 503) { window.location.href = `mailto:hello@22north.in?subject=${encodeURIComponent("Message from " + name)}&body=${encodeURIComponent(msg)}`; setState("mail"); return; }
      setState("failed");
    } catch { setState("failed"); }
  }
  return (
    <PageChrome active="contact">
      
      <div className="cx-search">
      <div className="cx-sq">
      <h1>Write to us.</h1>
      <p className="cx-lede">We read every message. Monday to Saturday, 10am to 6pm.</p>
      <ul className="cx-routes">
        <li><span>Where is my order?</span><Link to="/track" label="Track">Track an order</Link></li>
        <li><span>Something arrived damaged or wrong?</span><Link to="/returns/request" label="Return">Start a return</Link></li>
        <li><span>Weddings, festivals, corporate gifts</span><a href="mailto:gifts@22north.in">gifts@22north.in</a></li>
      </ul>
      </div>
      <div className="cx-sr cx-sr-form">
        <form className="cx-form" onSubmit={submit}>
          <TextField label="Your name" id="c-n" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" maxLength={80} />
          <TextField label="Your email" id="c-e" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" maxLength={120} />
          <TextField label="Your message" id="c-m" multiline rows={6} value={msg} onChange={(e) => setMsg(e.target.value)} required maxLength={4000} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
          <Button type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send message"}</Button>
          {state === "sent" && <p className="cx-msg" role="status">Thank you. We have your message{ticket ? ` (ticket ${ticket})` : ""} and will reply to {email}.</p>}
          {state === "mail" && <p className="cx-msg" role="status">Your mail app should have opened. If not, write to hello@22north.in.</p>}
          {state === "blank" && <p className="cx-msg cx-bad" role="alert">Please write your name and a message before sending.</p>}
          {state === "busy" && <p className="cx-msg cx-bad" role="alert">You have sent a few messages already. Please wait a little and try again, or write to hello@22north.in.</p>}
          {state === "failed" && <p className="cx-msg cx-bad" role="alert">We could not send that. Please try again, or write to hello@22north.in.</p>}
        </form>
      </div>
      </div>
    </PageChrome>
  );
}
