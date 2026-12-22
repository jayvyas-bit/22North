"use client";
import { useState } from "react";
import { courierName, courierOf, trackUrl } from "../server/couriers/model";
import { isClaim } from "../server/order-flow";

const STEPS = [
  ["Order placed", "We have your order and are getting it ready."],
  ["Packed", "Wrapped in tissue and boxed so nothing rattles."],
  ["Shipped", "With the courier and on its way to you."],
  ["Delivered", "We hope you enjoy it. Care tips are on the Care and safety page."],
] as const;

// A wick-line: the flame sits at the stage your order has reached. Tap any stage to read it.
export default function TrackJourney({ at, tracking, courier }: { at: number; tracking?: string | null; courier?: string | null }) {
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
              <p className="cx-jn-text">{text}{i === 2 && tracking && !isClaim(tracking) ? <> {courierName(courier)} tracking: <a className="cx-jn-awb" href={trackUrl(courierOf({ courier }), tracking)} target="_blank" rel="noopener noreferrer"><b>{tracking}</b></a></> : null}</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
