"use client";
import { useState } from "react";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";

// No mail service yet: the form opens the visitor's own mail app with the message filled in.
export default function Contact() {
  const [name, setName] = useState(""), [msg, setMsg] = useState(""), [sent, setSent] = useState(false);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    window.location.href = `mailto:hello@22north.in?subject=${encodeURIComponent("Message from " + name)}&body=${encodeURIComponent(msg)}`;
    setSent(true);
  }
  return (
    <PageChrome active="contact">
      
      <div className="cx-search">
      <div className="cx-sq">
      <h1>Write to us.</h1>
      <p className="cx-lede">We read every message. Monday to Saturday, 10am to 6pm.</p>
      </div>
      <div className="cx-sr cx-sr-form cx-sr-stack">
        <form className="cx-form" onSubmit={submit}>
          <div className="cx-f"><label htmlFor="c-n">Your name</label><input id="c-n" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" /></div>
          <div className="cx-f"><label htmlFor="c-m">Message</label><textarea id="c-m" value={msg} onChange={(e) => setMsg(e.target.value)} required /></div>
          <button className="cx-btn" type="submit">Open in my mail app</button>
          {sent && <p className="cx-msg" role="status">Your mail app should have opened. If not, write to hello@22north.in.</p>}
        </form>
        <div className="cx-stack">
          <div className="cx-card"><h3>Where is my order?</h3><p>Look it up with your order number and email.</p><Link to="/track" label="Track" className="cx-btn ghost">Track an order</Link></div>
          <div className="cx-card"><h3>Gifting</h3><p>Weddings, festivals and corporate gifts: gifts@22north.in.</p><Link to="/gifting" label="Gifting" className="cx-btn ghost">How gifting works</Link></div>
        </div>
      </div>
      </div>
    </PageChrome>
  );
}
