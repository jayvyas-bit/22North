import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import CollectionsPage from "./site/CollectionsPage";
import ProductPage from "./site/ProductPage";
import Footer from "./site/Storyboard1";
import { setSound } from "./site/sound";
import { useLights, NIGHT_FOOTER } from "./site/lights";
import { usePageShutter } from "./site/PageShutter";

const footerCss = `
.fm .nf-info a { text-decoration-color: color-mix(in srgb, var(--navy) 40%, transparent); }
.fm .nf-art path[fill="#ffffff"] { fill: var(--cream); }
.fm linearGradient stop, .fm radialGradient stop { stop-color: #f5b020; }
`;
const light = { "--cream": "#F9F4E8", "--navy": "#241C17", "--ember": "#E0A010" } as React.CSSProperties;

function useWidth() {
  const get = () => Math.max(320, document.documentElement.clientWidth);
  const [w, setW] = useState(get);
  useEffect(() => { const f = () => setW(get()); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  return w;
}

// Sound is on by default on the live site. Browsers block audio until the visitor interacts,
// so it starts on the first tap, click or key press, unless they have switched it off before.
function startSoundOnFirstTouch() {
  let saved: string | null = null;
  try { saved = localStorage.getItem("22n-sound"); } catch { /* storage blocked */ }
  if (saved === "0") return;
  const go = () => { ["pointerdown", "keydown", "touchstart"].forEach((e) => window.removeEventListener(e, go)); setSound(true); };
  ["pointerdown", "keydown", "touchstart"].forEach((e) => window.addEventListener(e, go, { passive: true }));
}
startSoundOnFirstTouch();

function useRoute() {
  const get = () => (location.hash.startsWith("#/product") ? "product" : "home");
  const [r, setR] = useState(get);
  useEffect(() => { const f = () => { setR(get()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  return r;
}

function App() {
  const width = useWidth();
  const route = useRoute();
  const [lit] = useLights();
  const shutter = usePageShutter(lit ? "#F9F4E8" : "#241C17", lit ? "#241C17" : "#F9F4E8");
  const footer = (
    <div className="fm" style={{ width }}>
      <style>{footerCss}</style>
      <Footer style={{ ...light, ...(lit ? {} : NIGHT_FOOTER), width }} />
    </div>
  );
  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      {shutter.node}
      {route === "product"
        ? <ProductPage persist width={width} footer={footer} onHome={() => shutter.go("Collections", () => { location.hash = "#/"; })} />
        : <CollectionsPage persist width={width} footer={footer} onOpenProduct={(id) => shutter.go("Reusable Candle", () => { location.hash = `#/product/${id}`; })} />}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
