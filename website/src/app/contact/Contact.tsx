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
      <ul className="cx-routes">
        <li><span>Where is my order?</span><Link to="/track" label="Track">Track an order</Link></li>
        <li><span>Weddings, festivals, corporate gifts</span><a href="mailto:gifts@22north.in">gifts@22north.in</a></li>
      </ul>
      </div>
      <div className="cx-sr cx-sr-form">
        <form className="cx-letter" onSubmit={submit}>
          <p className="cx-l-salut">Dear 22° North,</p>
          <label className="cx-l-lab" htmlFor="c-m">Your message</label>
          <textarea id="c-m" value={msg} onChange={(e) => setMsg(e.target.value)} required rows={6} />
          <div className="cx-l-sign">
            <span>Yours,</span>
            <label className="cx-l-lab" htmlFor="c-n">Your name</label>
            <input id="c-n" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </div>
          <button className="cx-btn" type="submit">Open in my mail app</button>
          {sent && <p className="cx-msg" role="status">Your mail app should have opened. If not, write to hello@22north.in.</p>}
        </form>
      </div>
      </div>
    </PageChrome>
  );
}
