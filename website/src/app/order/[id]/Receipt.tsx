"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { inrPaise } from "../../../lib/money";
import { printSound, tearSound } from "./receipt-sound";
import "./receipt.css";

type Line = { name: string; qty: number; linePaise: number };
export type ReceiptData = { orderId: string; email?: string; totalPaise: number; shippingPaise: number; codFeePaise: number; subtotalPaise?: number; discountPaise?: number; lines: Line[]; to?: { name: string; line1: string; line2?: string; city: string; state: string; pincode: string }; pics?: Record<string, { src: string; contain?: boolean }> };

const PRINT_MS = 4800; // a real machine is slow
type Phase = "idle" | "printing" | "ready" | "torn";
/** Deterministic barcode from the order number, so each receipt has its own. */
const bars = (id: string) => { let h = 7, x = 2; const out: { x: number; w: number }[] = []; for (let i = 0; i < 46; i++) { h = (h * 31 + id.charCodeAt(i % id.length) + i) % 9973; const w = 1 + (h % 3); out.push({ x, w }); x += w + 1 + (h % 2); } return { out, width: x }; };
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const get = (s: Storage, k: string) => { try { return s.getItem(k); } catch { return null; } };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
type Sim = { x: number; y: number; r: number; vx: number; vy: number; vr: number; bx: number; sk: number; tx: number; ty: number; held: boolean; rest: number; raf: number; last: number; minX: number; maxX: number; minY: number; maxY: number };
const TEAR_AT = 28; // px of pull before the paper comes off

/** The order slip: press Print, it feeds out slowly, then pull it off and move it around. */
export default function Receipt({ o, placed }: { o: ReceiptData; placed: string }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [drag, setDrag] = useState(false);
  const [jolt, setJolt] = useState(false);
  const soundOn = () => get(localStorage, "22n-sound") !== "0"; // on by default
  const ctx = useRef<AudioContext | null>(null);
  const stopSound = useRef<(() => void) | null>(null);
  const ph = useRef<Phase>("idle"); ph.current = phase;
  const grab = useRef<{ id: number; px: number; py: number; ox: number; oy: number; grip: boolean } | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const sim = useRef<Sim>({ x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, bx: 0, sk: 0, tx: 0, ty: 0, held: false, rest: 0, raf: 0, last: 0, minX: -1e4, maxX: 1e4, minY: -1e4, maxY: 1e4 });

  const apply = () => {
    const s = sim.current, el = paper.current; if (!el) return;
    el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0) rotate(${s.r.toFixed(2)}deg) perspective(1100px) rotateX(${s.bx.toFixed(2)}deg) skewX(${s.sk.toFixed(2)}deg)`;
    const speed = Math.hypot(s.vx, s.vy);
    root.current?.style.setProperty("--lift", String(clamp(speed / 1100 + (s.held ? 0.45 : 0.1), 0, 1).toFixed(3)));
  };
  /** Paper on a spring: it lags the hand, swings like a held sheet, flutters when let go, and slides to rest. */
  const loop = (now: number) => {
    const s = sim.current, dt = Math.min(0.032, (now - (s.last || now)) / 1000); s.last = now;
    const home = ph.current === "ready" && !s.held; // still in the slot: springs back to it
    if (s.held || home) {
      const tx = home ? 0 : s.tx, ty = home ? 0 : s.ty, k = ph.current === "ready" ? 520 : 230, d = ph.current === "ready" ? 36 : 21;
      s.vx += ((tx - s.x) * k - s.vx * d) * dt; s.vy += ((ty - s.y) * k - s.vy * d) * dt;
    } else { const f = Math.exp(-2.6 * dt); s.vx *= f; s.vy *= f; }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (!home) { // soft walls
      if (s.x < s.minX) { s.x = s.minX; s.vx = Math.abs(s.vx) * 0.35; } else if (s.x > s.maxX) { s.x = s.maxX; s.vx = -Math.abs(s.vx) * 0.35; }
      if (s.y < s.minY) { s.y = s.minY; s.vy = Math.abs(s.vy) * 0.35; } else if (s.y > s.maxY) { s.y = s.maxY; s.vy = -Math.abs(s.vy) * 0.35; }
    }
    const rT = s.held || home ? clamp(s.vx * 0.014, -16, 16) : s.rest; // a held sheet trails its own motion
    s.vr += ((rT - s.r) * 140 - s.vr * 9) * dt; s.r += s.vr * dt;
    const bT = clamp(-s.vy * 0.009, -13, 13), kT = clamp(-s.vx * 0.003, -5, 5); // the sheet bends against the air
    s.bx += (bT - s.bx) * Math.min(1, dt * 12); s.sk += (kT - s.sk) * Math.min(1, dt * 12);
    apply();
    const still = !s.held && Math.hypot(s.vx, s.vy) < 3 && Math.abs(s.vr) < 1 && Math.abs(s.r - (home ? 0 : s.rest)) < 0.2 && (!home || Math.hypot(s.x, s.y) < 0.4);
    if (still) { s.raf = 0; s.last = 0; s.bx = 0; s.sk = 0; if (home) { s.x = s.y = 0; s.r = 0; } apply(); return; }
    s.raf = requestAnimationFrame(loop);
  };
  const run = () => { const s = sim.current; if (!s.raf) { s.last = 0; s.raf = requestAnimationFrame(loop); } };
  const bounds = () => { // keep the slip on screen, measured from where it would sit with no offset
    const el = paper.current; if (!el) return; const s = sim.current, r = el.getBoundingClientRect();
    s.minX = -(r.left - s.x); s.maxX = window.innerWidth - (r.right - s.x); s.minY = -(r.top - s.y); s.maxY = window.innerHeight - 90 - (r.top - s.y);
  };
  useEffect(() => { // a fresh print starts clean, with no leftover offset to fight the feed animation
    if (phase === "idle" || phase === "printing") { const s = sim.current; cancelAnimationFrame(s.raf); s.raf = 0; Object.assign(s, { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, bx: 0, sk: 0, held: false }); if (paper.current) paper.current.style.transform = ""; }
    if (phase === "ready") { apply(); }
  }, [phase]);
  useEffect(() => () => cancelAnimationFrame(sim.current.raf), []);

  const audio = useCallback(() => {
    if (!ctx.current) { const A = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!A) return null; ctx.current = new A(); }
    if (ctx.current.state === "suspended") void ctx.current.resume().catch(() => {});
    return ctx.current.state === "running" ? ctx.current : null;
  }, []);

  const print = () => {
    stopSound.current?.(); stopSound.current = null;
    if (reduced()) { setPhase("ready"); return; }
    setPhase("printing"); // pressing the key is a tap, so the browser lets us make sound here
    if (soundOn()) { const c = audio(); if (c) stopSound.current = printSound(c, PRINT_MS / 1000); }
  };
  useEffect(() => {
    if (phase !== "printing") return;
    const t = setTimeout(() => setPhase("ready"), PRINT_MS + 350);
    return () => clearTimeout(t);
  }, [phase]);
  useEffect(() => () => { stopSound.current?.(); void ctx.current?.close().catch(() => {}); }, []);

  const tear = useCallback(() => {
    if (soundOn()) { const c = audio(); if (c) tearSound(c); }
    setPhase("torn"); setJolt(true); setTimeout(() => setJolt(false), 450);
  }, [audio]);

  /** let go with a little throw: it lifts, turns and settles a short way up the page */
  const fling = () => {
    const s = sim.current; bounds(); s.held = false; s.vy = -230; s.vx = 70; s.vr = 36; s.rest = 3 + Math.random() * 2; run();
  };
  const main = () => {
    if (phase === "idle" || phase === "torn") print();
    else if (phase === "printing") { stopSound.current?.(); stopSound.current = null; setPhase("ready"); }
    else if (phase === "ready") { tear(); fling(); }
  };

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = ph.current;
    if (p !== "ready" && p !== "torn") return;
    // a finger on the paper should still scroll the page until it is off the machine
    if (e.pointerType === "touch" && p === "ready" && !(e.target as HTMLElement).closest(".rp-grip")) return;
    const s = sim.current; bounds();
    grab.current = { id: e.pointerId, px: e.clientX, py: e.clientY, ox: s.x, oy: s.y, grip: !!(e.target as HTMLElement).closest(".rp-grip") };
    s.held = true; s.tx = s.x; s.ty = s.y; s.rest = (Math.random() - 0.5) * 8;
    if (reduced()) s.rest = 0;
    e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); run();
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = grab.current; if (!g || g.id !== e.pointerId) return;
    const s = sim.current, dx = e.clientX - g.px, dy = e.clientY - g.py;
    s.tx = clamp(g.ox + dx, s.minX, s.maxX); s.ty = clamp(g.oy + dy, s.minY, s.maxY);
    if (reduced()) { s.x = s.tx; s.y = s.ty; apply(); }
    if (ph.current === "ready" && Math.hypot(dx, dy) > TEAR_AT) { tear(); s.vr += 22; }
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = grab.current; if (!g || g.id !== e.pointerId) return;
    grab.current = null; setDrag(false);
    const s = sim.current; s.held = false;
    // a plain tap on the pill tears it off too
    if (ph.current === "ready" && Math.hypot(e.clientX - g.px, e.clientY - g.py) < 6 && g.grip) { tear(); fling(); return; }
    run(); // let go: a torn slip keeps its momentum and slides to rest; one still in the slot springs back
  };

  const cod = !!o.codFeePaise, n = o.lines.reduce((a, l) => a + l.qty, 0);
  const [whole, dec] = (o.totalPaise / 100).toFixed(2).split(".");
  const m = inrPaise;
  const say = phase === "idle" ? "Receipt printer ready. Choose Print receipt." : phase === "printing" ? "Printing your receipt. This takes a few seconds." : phase === "ready" ? "Your receipt is ready. Choose Tear off, or pull the paper up." : "Receipt torn off. You can drag it anywhere, or choose Print again.";
  const bc = bars(o.orderId);
  const lcd: [string, string] = phase === "idle" ? ["Receipt", "Press print"] : phase === "printing" ? ["Printing", "One moment"] : phase === "ready" ? ["Ready", "Tear it off"] : ["Taken", "Thank you"];
  return (
    <>
    <section ref={root} className={`rp rp-${phase}${drag ? " rp-dragging" : ""}${jolt ? " rp-jolt" : ""}`} aria-label="Receipt" style={{ ["--rp-ms" as string]: `${PRINT_MS}ms` }}>
      <p className="rp-sr" role="status" aria-live="polite">{say}</p>
      <div className="rp-feed">
        <div className="rp-feedin">
          <div ref={paper} className="rp-paper" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <header className="rp-head"><div className="rp-name"><h2>22° North</h2></div></header>
            <hr />
            <div className="rp-r"><span>{cod ? "Pay on delivery" : "Paid online"}</span><span>Order {o.orderId}</span></div>
            <p className="rp-cap">{cod ? "To pay on delivery" : "Total paid"}</p>
            <p className="rp-big">{m(o.totalPaise)}</p>
            <p className="rp-date">{placed} · {n} {n === 1 ? "item" : "items"}</p>
            <hr />
            <table className="rp-table">
              <caption className="rp-sr">Receipt for order {o.orderId}</caption>
              <tbody>
                {o.lines.map((l) => <tr key={l.name}><th scope="row">{l.qty} × {l.name}</th><td>{m(l.linePaise)}</td></tr>)}
              </tbody>
              <tbody className="rp-sum">
                {o.subtotalPaise != null && <tr><th scope="row">Subtotal</th><td>{m(o.subtotalPaise)}</td></tr>}
                {!!o.discountPaise && <tr><th scope="row">Saving</th><td>−{m(o.discountPaise)}</td></tr>}
                <tr><th scope="row">Shipping</th><td>{o.shippingPaise ? m(o.shippingPaise) : "Free"}</td></tr>
                {cod && <tr><th scope="row">Pay on delivery fee</th><td>{m(o.codFeePaise)}</td></tr>}
              </tbody>
              <tbody className="rp-fin"><tr><th scope="row">{cod ? "To pay on delivery" : "Total paid"}</th><td>{m(o.totalPaise)}</td></tr></tbody>
            </table>
            <hr />
            {o.to && <p className="rp-to"><b>Deliver to</b> {o.to.name}<br />{[o.to.line1, o.to.line2].filter(Boolean).join(", ")}, {o.to.city} {o.to.pincode}</p>}
            <p className="rp-thanks">{cod ? `Please keep ${m(o.totalPaise)} ready. ` : ""}Packed by hand and dispatched in 2 to 3 working days. Thank you.</p>
            {phase === "ready" && <span className="rp-grip" aria-hidden="true">Pull up or tap to tear off</span>}
          </div>
        </div>
      </div>
      <div className="rp-card">
        <span className="rp-led" aria-hidden="true" />
        <span className="rp-lid" aria-hidden="true"><span className="rp-slot" /></span>
        
          <p className="rp-lcd" aria-hidden="true"><small>{lcd[0]}</small><b>{lcd[1]}</b></p>
          
            <button type="button" className="rp-btn" onClick={main}>
              {phase === "printing" ? <>Skip<i aria-hidden="true" /></> : phase === "idle" ? <><Rc />Print</> : phase === "torn" ? <><Rc />Print again</> : <><Rc />Tear off</>}
            </button>
      </div>
    </section>
    </>
  );
}

function Rc() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10v17l-2.5-1.8-2.5 1.8-2.5-1.8L7 20.5zM9.8 8h4.4M9.8 11.5h4.4" /></svg>; }
