"use client";
import { useEffect, useRef, useState } from "react";
import Link from "./Link";
import "./lost.css";

const N = 6;
// 404 page: a small game. Wicks keep blowing out; light them again. Shared by the site and the canvas.
export default function LostBody({ preview = false }: { preview?: boolean }) {
  const [on, setOn] = useState<boolean[]>(Array(N).fill(true));
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [state, setState] = useState<"idle" | "play" | "over">(preview ? "play" : "idle");
  const live = useRef(on); live.current = on;
  const sc = useRef(0); sc.current = score;

  useEffect(() => {
    if (state !== "play" || preview) return;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const lit = live.current.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
      if (lit.length) {
        const k = lit[Math.floor(Math.random() * lit.length)];
        const next = live.current.slice(); next[k] = false; live.current = next; setOn(next);
      }
      if (live.current.filter((v) => !v).length >= 4) { setBest((b) => Math.max(b, sc.current)); setState("over"); return; }
      t = setTimeout(tick, Math.max(380, 1100 - sc.current * 18));
    };
    t = setTimeout(tick, 900);
    return () => clearTimeout(t);
  }, [state, preview]);

  const start = () => { setOn(Array(N).fill(true)); setScore(0); setState("play"); };
  const light = (i: number) => {
    if (state !== "play" || on[i]) return;
    const next = on.slice(); next[i] = true; setOn(next); setScore((s) => s + 1);
  };
  const dark = preview ? [false, true, false, true, true, false] : on;

  return (
    <div className="cx-ritual lost">
      <div className="cx-center">
        <h1>Lost the thread</h1>
        <p className="cx-lede" style={{ margin: "0 0 24px" }}>That page is not here. The shop is. While you are here, keep the candles lit.</p>
        <div className="lost-row" role="group" aria-label="Candles. Select an unlit one to light it.">
          {dark.map((v, i) => (
            <button key={i} type="button" className="lost-c" data-lit={v} aria-label={`Candle ${i + 1}, ${v ? "lit" : "out"}`} onClick={() => light(i)}>
              <span className="lost-f" /><span className="lost-w" /><span className="lost-b" />
            </button>
          ))}
        </div>
        <p className="lost-s" aria-live="polite">
          {state === "idle" && "Four out and the room goes dark."}
          {state === "play" && `Lit again: ${preview ? 12 : score}`}
          {state === "over" && `The room went dark. You relit ${score}. Best ${best}.`}
        </p>
        <div className="lost-cta">
          {state !== "play" && <button type="button" className="cx-btn ghost" onClick={start}>{state === "idle" ? "Play" : "Play again"}</button>}
          <Link to="/" label="Collections" className="cx-btn">Back to the collection</Link>
        </div>
      </div>
    </div>
  );
}
