"use client";
import { useEffect, useState } from "react";
import { lightDevice } from "../light-device";
import "./PaperHero.css";

export default function PaperHero({ line1 = "We make your home", line2 = "smell good", bare = false }: { line1?: string; line2?: string; bare?: boolean }) {
  // The 3.9 MB film loads only on phones that can take it; everyone else keeps the photo.
  const [film, setFilm] = useState(false);
  const [ready, setReady] = useState(false);
  // Start the film only after the page has loaded and the browser is idle, so the 3.9 MB download never competes with the first paint.
  useEffect(() => {
    if (lightDevice()) return;
    let t: ReturnType<typeof setTimeout>;
    const go = () => { t = setTimeout(() => setFilm(true), 1200); };
    if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
    return () => { clearTimeout(t); window.removeEventListener("load", go); };
  }, []);
  return (
    <section className={"ph" + (bare ? " ph-bare" : "") + (ready ? " ph-vready" : "")} aria-label="22° North">
      <svg className="ph-loop ph-loop-l" viewBox="0 0 229 599" aria-hidden="true"><path pathLength={1} d="M33.502 584.112C104.502 557.112 147.911 474.964 143.002 393.612C139.502 335.612 106.002 281.612 59.0025 252.612C7.82072 221.032 -4.20053 385.572 52.5031 405.612C140.218 436.612 225.002 369.112 212.002 252.612C208.376 220.111 192.539 178.612 152.002 121.612C117.866 73.6124 42.0029 11.6124 42.0029 11.6124" /></svg>
      <svg className="ph-loop ph-loop-r" viewBox="0 0 354 487" aria-hidden="true"><path pathLength={1} d="M250.687 12.2982C192.69 52.7982 114.69 199.814 245.687 315.798C376.684 431.783 364.19 140.889 235.187 83.2982C153.19 46.6926 54.8365 106.798 30.1893 172.298C-59.5565 410.798 277.687 471.798 277.687 471.798" /></svg>
      {!bare && <h1><span><i>{line1}</i></span><span><i>{line2}</i></span></h1>}
      <img className="ph-crew ph-crew-img" src="/hero/people.webp" width={1604} height={815} alt="Three people carrying signs for candles, incense and home objects" fetchPriority="high" decoding="async" />
      {film && <video className="ph-crew ph-vid" src="/hero/people.mp4" poster="/hero/people-poster.webp" width={1280} height={720} autoPlay muted loop playsInline preload="auto" aria-hidden="true" onCanPlay={() => setReady(true)} />}
    </section>
  );
}
