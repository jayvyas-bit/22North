"use client";
import { useState } from "react";

const STEPS = [
  ["Order placed", "We have your order and are getting the wax ready."],
  ["Packed", "Wrapped in tissue and boxed so nothing rattles."],
  ["Shipped", "With the courier and on its way to you."],
  ["Delivered", "Trim the wick to 5 mm, then light it."],
] as const;

// A wick-line: the flame sits at the stage your order has reached. Tap any stage to read it.
export default function TrackJourney({ at, tracking }: { at: number; tracking?: string }) {
  const [open, setOpen] = useState(at);
  return (
    <ol className="cx-jny" aria-label="Order progress">
      {STEPS.map(([name, text], i) => {
        const state = i < at ? "done" : i === at ? "now" : "next";
        return (
          <li key={name} data-state={state} data-open={open === i}>
            <span className="cx-jn-dot" aria-hidden="true" />
            {state === "now" && (
              <svg className="cx-jn-flame" viewBox="0 0 24 36" aria-hidden="true"><path d="M12 1c1 7 8 11 8 21a8 8 0 0 1-16 0c0-5 3-7 4-11 1 2 2 3 3 3 1-4 0-9 1-13z" /></svg>
            )}
            <button type="button" className="cx-jn-btn" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
              <span>{name}</span><small>{state === "now" ? "You are here" : state === "done" ? "Done" : "Next"}</small>
            </button>
            {open === i && (
              <p className="cx-jn-text">{text}{i === 2 && tracking ? <> Tracking: <b>{tracking}</b></> : null}</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
