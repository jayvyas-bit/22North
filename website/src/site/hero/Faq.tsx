"use client";
import { useState } from "react";
import Link from "../Link";
import { StarMark } from "../NorthStar";
import "./Faq.css";

type Item = { q: string; a: string };

/* Questions as pills; the open one gets an outline and its answer sits below, pushed to the right. One open at a time. The wording is the owner's (Admin > Site content). */
export default function Faq({ items }: { items: Item[] }) {
  const [open, setOpen] = useState(0);
  if (!items.length) return null;
  return (
    <section className="hf" aria-labelledby="hf-h">
      <div className="hf-left">
        <h2 id="hf-h" className="hf-title">Things you<br />might ask</h2>
        <p className="hf-more">Not here? <Link to="/contact" label="Contact">Write to us</Link>.</p>
        <svg className="hf-art" viewBox="0 0 340 300" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M150 96c-18-14 18-26 0-42s14-24 4-38" />
          <path d="M190 84c-14-12 14-22 0-36" />
          <path className="fl" d="M170 150c-14-16-12-30 0-46 12 16 14 30 0 46z" />
          <path d="M170 150v14" />
          <path d="M92 168h156v14c0 52-8 84-78 84s-78-32-78-84z" />
          <path d="M92 168h156" />
          <path d="M120 214h100" opacity=".5" />
          <path d="M20 278h300" />
        </svg>
      </div>
      <ul className="hf-list">
        {items.map((it, i) => {
          const on = open === i;
          return (
            <li key={i} className="hf-item" data-open={on || undefined}>
              <h3 className="hf-h3"><button type="button" className="hf-q" aria-expanded={on} aria-controls={`hf-a-${i}`} onClick={() => setOpen(on ? -1 : i)}>{it.q}</button></h3>
              <div className="hf-wrap" id={`hf-a-${i}`} role="region" aria-label={it.q}>
                <div className="hf-clip">{it.a.split(/\n\s*\n/).map((p, k) => <p key={k} className="hf-a">{p}</p>)}</div>
              </div>
              {on && <span className="hf-badge" aria-hidden="true"><StarMark size={40} /></span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
