"use client";
import { useEffect, useRef, useState } from "react";
import { StarMark } from "../../site/NorthStar";
import { STAR_DAYS, STAR_PERCENT } from "../../site/stars-rule";

// "You will earn N North Rituals": the number counts up to the new value, a star twinkles, a fine ring fills.
// All motion is CSS or one short rAF; with reduced motion the final number simply shows.
export default function EarnCard({ stars, signedIn, onSignIn }: { stars: number; signedIn: boolean; onSignIn: () => void }) {
  const [shown, setShown] = useState(stars), prev = useRef(stars), [bump, setBump] = useState(0);
  useEffect(() => {
    const from = prev.current; prev.current = stars;
    if (from === stars) return;
    setBump((b) => b + 1);
    if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(stars); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3); setShown(Math.round(from + (stars - from) * e)); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stars]);
  if (stars <= 0) return null;
  // A guest cannot spend them yet, so a loud card would promise nothing: one quiet line instead.
  if (!signedIn) return (
    <p className="co-earn-lite" role="status" aria-live="polite"><StarMark size={14} className="co-earn-star" /><span>Earn <b>{shown}</b> {shown === 1 ? "North Ritual" : "North Rituals"} with this order. <button type="button" className="co-add" onClick={onSignIn}>Sign in</button> to use them.</span></p>
  );
  return (
    <div className="co-earn" role="status" aria-live="polite">
      <span className="co-earn-orb" key={bump} aria-hidden="true"><svg className="co-earn-rg" viewBox="0 0 44 44"><circle className="co-earn-ring" cx="22" cy="22" r="19" /></svg><StarMark size={22} className="co-earn-star" /></span>
      <span className="co-earn-txt">
        <b><span className="co-earn-n">{shown}</span> {shown === 1 ? "North Ritual" : "North Rituals"}</b>
        <small>{`Yours when this order arrives. ${STAR_PERCENT}% back, ₹1 each, good for ${STAR_DAYS} days.`}</small>
      </span>
      <i className="co-earn-glint" aria-hidden="true" />
    </div>
  );
}
