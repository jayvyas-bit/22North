"use client";
import { useEffect, useState } from "react";
import PageChrome from "../../site/PageChrome";
import { Button, TextField } from "../../ui";
import "./review.css";

type Item = { slug: string; name: string; done: boolean };
// Opened from the link in the delivery email. One short form per product in the order.
export default function Review() {
  const [q, setQ] = useState<{ o: string; t: string } | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    const u = new URLSearchParams(window.location.search), o = u.get("o") ?? "", t = u.get("t") ?? "";
    setQ({ o, t });
    fetch(`/api/reviews/order?o=${encodeURIComponent(o)}&t=${encodeURIComponent(t)}`).then(async (r) => { if (!r.ok) return setBad(true); setItems((await r.json()).items); }).catch(() => setBad(true));
  }, []);
  return (
    <PageChrome>
      <h1>How was it?</h1>
      <p className="cx-lede">A few honest words help the next person choose. We read every one.</p>
      {bad ? <p role="alert">This review link is not valid. Please use the button in your delivery email, <a className="cx-link" href="/track">track your order</a>, or <a className="cx-link" href="/contact">write to us</a>.</p>
        : !items ? <p>Loading…</p>
        : items.length === 0 ? <p>There is nothing to review on this order.</p>
        : q && items.map((i) => <Form key={i.slug} item={i} o={q.o} t={q.t} />)}
    </PageChrome>
  );
}

function Form({ item, o, t }: { item: Item; o: string; t: string }) {
  const [rating, setRating] = useState(0), [name, setName] = useState(""), [body, setBody] = useState("");
  const [state, setState] = useState<"" | "sending" | "done" | "failed">(item.done ? "done" : "");
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!rating || state === "sending") return; setState("sending");
    const r = await fetch("/api/reviews", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ order: o, token: t, slug: item.slug, name, rating, body }) }).catch(() => null);
    setState(r && (r.ok || r.status === 409) ? "done" : "failed");
  }
  if (state === "done") return <section className="rv-card"><h2>{item.name}</h2><p role="status">Thank you. Your review will appear once we have read it.</p></section>;
  return (
    <form className="rv-card" onSubmit={submit}>
      <h2>{item.name}</h2>
      <div role="radiogroup" aria-label={`Rating for ${item.name}`} className="rv-stars">
        {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} className={n <= rating ? "on" : ""} onClick={() => setRating(n)}>★</button>)}
      </div>
      <TextField label="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
      <label className="rv-lab" htmlFor={`rv-${item.slug}`}>Your review</label>
      <textarea id={`rv-${item.slug}`} className="rv-ta" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1200} rows={4} required />
      {state === "failed" && <p role="alert">Could not save that. Please try again.</p>}
      <Button type="submit" disabled={!rating || state === "sending"}>{state === "sending" ? "Sending…" : "Send review"}</Button>
    </form>
  );
}
