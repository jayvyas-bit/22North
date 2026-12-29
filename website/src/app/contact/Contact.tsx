"use client";
import { useEffect, useState } from "react";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import { Button, Chip, TextField } from "../../ui";

// Answers to what people write in about most. Each one repeats what the policy pages say, in a line or two, and points to them.
const FAQ: { h: string; q: { q: string; a: React.ReactNode }[] }[] = [
  { h: "Orders and delivery", q: [
    { q: "How long will delivery take?", a: <>We dispatch within 2 to 3 working days. Delivery then takes 3 to 7 working days, depending on where you are. Already shipped? <Link to="/track" label="Track">Track an order</Link>.</> },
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

// Ways to reach us. Phone defaults to the support line; the studio address appears only once it is set in the environment.
const ico = (d: string[]) => <svg viewBox="0 0 24 24" aria-hidden="true">{d.map((x) => <path key={x} d={x} />)}</svg>;
const PHONE = process.env.NEXT_PUBLIC_PHONE || "+91 97699 47236";
const DETAILS: { icon: string[]; h: string; v: React.ReactNode }[] = [
  { icon: ["M4 6.5h16v11H4z", "M4.5 7l7.5 6 7.5-6"], h: "Write to us", v: <a href="mailto:hello@22north.in">hello@22north.in</a> },
  ...(PHONE ? [{ icon: ["M5 4.5h4l1.5 4-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2 4 1.5v4A1.5 1.5 0 0 1 18 20.5 15 15 0 0 1 3.5 6 1.5 1.5 0 0 1 5 4.5z"], h: "Call us", v: <a href={`tel:${PHONE.replace(/[^\d+]/g, "")}`}>{PHONE}</a> }] : []),
  { icon: ["M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z", "M12 7.5V12l3 2"], h: "We reply", v: "Mon to Sat, 10am to 6pm" },
  ...(process.env.NEXT_PUBLIC_STUDIO_ADDRESS ? [{ icon: ["M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11z", "M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"], h: "Studio", v: process.env.NEXT_PUBLIC_STUDIO_ADDRESS }] : []),
];

const TOPICS = ["Order or delivery", "Product advice", "Gifting", "Something else"] as const;
const HINT: Record<string, string> = {
  "Order or delivery": "Include your order number (22N-…) and what you would like us to do.",
  "Product advice": "Tell us the room, the mood, or the scent you are after.",
  "Gifting": "Tell us the occasion, how many, and the date you need them by.",
};

// Sends to our inbox. If the server cannot take it (no mail or database set up), fall back to the visitor's own mail app.
export default function Contact() {
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [msg, setMsg] = useState(""), [hp, setHp] = useState("");
  const [topic, setTopic] = useState<string>("");
  const [ticket, setTicket] = useState("");
  const [state, setState] = useState<"" | "sending" | "sent" | "mail" | "failed" | "busy" | "blank">("");
  // The message box grows with what is typed, so there is no handle to drag and no inner scrolling on a phone.
  useEffect(() => { const t = document.getElementById("c-m"); if (t) { t.style.minHeight = "96px"; t.style.minHeight = t.scrollHeight + 2 + "px"; } }, [msg]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (state === "sending") return;
    if (!msg.trim() || !name.trim()) { setState("blank"); document.getElementById(!name.trim() ? "c-n" : "c-m")?.focus(); return; } // spaces alone are not a message
    setState("sending");
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, email, message: msg, website: hp, topic: topic || undefined }) });
      if (r.ok) { setTicket((await r.json().catch(() => ({})))?.ticket ?? ""); setState("sent"); setMsg(""); setTopic(""); return; }
      if (r.status === 429) { setState("busy"); return; }
      if (r.status === 503) { window.location.href = `mailto:hello@22north.in?subject=${encodeURIComponent("Message from " + name)}&body=${encodeURIComponent(msg)}`; setState("mail"); return; }
      setState("failed");
    } catch { setState("failed"); }
  }
  return (
    <PageChrome active="contact">
      
      <div className="ct-main">
        <header className="ct-head">
          <h1>Write to us.</h1>
          <p className="cx-lede">We read every message and reply within 2 working days.</p>
        </header>
        <div className="ct-pic"><img src="/assets/candle-makers.webp" alt="Three makers pouring and finishing candles at a wooden table" width="890" height="1050" fetchPriority="high" decoding="async" /></div>
        <div className="ct-form">
        <form className="cx-form" onSubmit={submit}>
          <div className="ct-topics" role="group" aria-label="What is it about? (optional)">
            <span className="ct-topics-l">What is it about? <i>Optional</i></span>
            <div>{TOPICS.map((t) => <Chip key={t} selected={topic === t} onClick={() => setTopic(topic === t ? "" : t)}>{t}</Chip>)}</div>
          </div>
          <div className="ct-two">
            <TextField label="Your name" id="c-n" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" maxLength={80} />
            <TextField label="Your email" id="c-e" type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" maxLength={120} />
          </div>
          <TextField label="Your message" id="c-m" multiline rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} required maxLength={3800} hint={HINT[topic] ?? "Tell us how we can help."} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
          {state === "sent" && <p className="cx-msg" role="status">Thank you. We have your message{ticket ? ` (ticket ${ticket})` : ""} and will reply to {email}.</p>}
          {state === "mail" && <p className="cx-msg" role="status">Your mail app should have opened. If not, write to hello@22north.in.</p>}
          {state === "blank" && <p className="cx-msg cx-bad" role="alert">Please write your name and a message before sending.</p>}
          {state === "busy" && <p className="cx-msg cx-bad" role="alert">You have sent a few messages already. Please wait a little and try again, or write to hello@22north.in.</p>}
          {state === "failed" && <p className="cx-msg cx-bad" role="alert">We could not send that. Please try again, or write to hello@22north.in.</p>}
          <Button type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send message"}</Button>
        </form>
        </div>
      </div>
      <ul className="ct-details">
        {DETAILS.map((d) => (
          <li key={d.h}>{ico(d.icon)}<div><span>{d.h}</span><b>{d.v}</b></div></li>
        ))}
      </ul>
      <section className="cx-faq" aria-labelledby="c-faq">
        <div className="cx-faq-head"><h2 id="c-faq">Questions, answered.</h2><p className="cx-lede">The things people ask us most. Not here? Write to us above.</p></div>
        <Faq />
      </section>
    </PageChrome>
  );
}

// The FAQ: topic tabs with a sliding highlight, then that topic's questions. The chosen answer opens under its question.
function Faq() {
  const [g, setG] = useState(0), [i, setI] = useState<number | null>(0);
  const qs = FAQ[g].q;
  const pick = (n: number) => { setG(n); setI(0); };
  const step = (d: number) => { const n = ((i ?? (d > 0 ? -1 : 0)) + d + qs.length) % qs.length; setI(n); document.getElementById(`fq-q-${g}-${n}`)?.focus(); };
  return (
    <div className="fq">
      <div className="fq-tabs" role="tablist" aria-label="Topics" style={{ "--n": FAQ.length, "--i": g } as React.CSSProperties}
        onKeyDown={(e) => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; e.preventDefault(); const n = (g + (e.key === "ArrowRight" ? 1 : -1) + FAQ.length) % FAQ.length; pick(n); document.getElementById(`fq-t-${n}`)?.focus(); }}>
        <span className="fq-ind" aria-hidden="true" />
        {FAQ.map((x, n) => <button key={x.h} id={`fq-t-${n}`} type="button" role="tab" aria-selected={g === n} aria-controls="fq-list" tabIndex={g === n ? 0 : -1} onClick={() => pick(n)}>{x.h}</button>)}
      </div>
      <div id="fq-list" key={g} role="tabpanel" aria-labelledby={`fq-t-${g}`}>
      <ul className="fq-list"
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); step(1); } else if (e.key === "ArrowUp") { e.preventDefault(); step(-1); } }}>
        {qs.map((x, n) => (
          <li key={x.q} className={"fq-item" + (i === n ? " on" : "")} style={{ "--d": n } as React.CSSProperties}>
            <button type="button" id={`fq-q-${g}-${n}`} aria-expanded={i === n} aria-controls={`fq-a-${g}-${n}`} onClick={() => setI(i === n ? null : n)}>
              <span className="fq-no" aria-hidden="true">{String(n + 1).padStart(2, "0")}</span>
              <span className="fq-qt">{x.q}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </button>
            <div className="fq-a" id={`fq-a-${g}-${n}`}><div><p>{x.a}</p></div></div>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
