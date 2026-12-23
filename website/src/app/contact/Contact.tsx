"use client";
import { useState } from "react";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import { Button, TextField } from "../../ui";

// Answers to what people write in about most. Each one repeats what the policy pages say, in a line or two, and points to them.
const FAQ: { h: string; q: { q: string; a: React.ReactNode }[] }[] = [
  { h: "Orders and delivery", q: [
    { q: "How long will delivery take?", a: "We dispatch within 2 to 3 working days. Delivery then takes 3 to 7 working days, depending on where you are." },
    { q: "When is shipping free?", a: "On orders of ₹599 or more. Below that you pay the courier's charge to your pincode, shown before you pay." },
    { q: "Can I cancel my order?", a: "Yes, until it ships. Write to hello@22north.in with your order number and we refund it in full." },
  ] },
  { h: "Payment and refunds", q: [
    { q: "Is cash on delivery available?", a: "On most pincodes, for an extra ₹40. A first order can be up to ₹1,000." },
    { q: "How will I get my refund?", a: "Online payments go back to the card, UPI or bank account you paid from, usually in 5 to 7 working days. Cash on delivery refunds are paid by bank transfer or UPI." },
    { q: "I was charged but got no confirmation.", a: "Write to us with the payment reference. Any amount taken in error is refunded." },
  ] },
  { h: "If something is wrong", q: [
    { q: "My order arrived damaged.", a: <>Tell us within 7 days, with photos. We send a replacement or refund at no cost. <Link to="/returns/request" label="Return">Start a return</Link>.</> },
    { q: "Can I return a candle I have opened or burned?", a: <>No, for hygiene and safety. Items that arrive damaged, wrong or defective are covered. <Link to="/returns" label="Returns">Read the returns policy</Link>.</> },
  ] },
];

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
      <section className="cx-search cx-faq" aria-labelledby="c-faq">
        <div className="cx-sq"><h2 id="c-faq">Quick answers</h2></div>
        <div className="cx-faq-list">
          {FAQ.map((g) => (
            <div key={g.h} className="cx-faq-grp">
              <h3>{g.h}</h3>
              {g.q.map((x) => (
                <details key={x.q} className="cx-faq-q">
                  <summary>{x.q}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></summary>
                  <p>{x.a}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </section>
    </PageChrome>
  );
}
