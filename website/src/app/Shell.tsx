"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import Storyboard1 from "../site/Storyboard1";
import { usePageShutter } from "../site/PageShutter";
import { useLights, useLightsReveal, NIGHT_FOOTER } from "../site/lights";
import { setSound, useSound } from "../site/sound";
import { NavCtx } from "../site/navctx";

const footerCss = `
.fm .nf-info a { text-decoration-color: color-mix(in srgb, var(--navy) 40%, transparent); }
.fm .nf-art path[fill="#ffffff"] { fill: var(--cream); }
.fm linearGradient stop, .fm radialGradient stop { stop-color: #f5b020; }
`;
const light = { "--cream": "#F9F4E8", "--navy": "#241C17", "--ember": "#E0A010" } as React.CSSProperties;

function useWidth() {
  const [w, setW] = useState(1440); // same on server and first paint, then measured
  useEffect(() => {
    const on = () => setW(Math.max(320, document.documentElement.clientWidth));
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

function startSoundOnFirstTouch() {
  try { if (localStorage.getItem("22n-sound") === "0") return; } catch { /* storage blocked */ }
  const go = () => { setSound(true); off(); };
  const off = () => ["pointerdown", "keydown", "touchstart"].forEach((e) => window.removeEventListener(e, go));
  ["pointerdown", "keydown", "touchstart"].forEach((e) => window.addEventListener(e, go, { once: true }));
}

type Ctx = { width: number; footer: ReactNode; go: (label: string, to: string) => void };
const C = createContext<Ctx | null>(null);
export const useShell = () => useContext(C)!;

export default function Shell({ children }: { children: ReactNode }) {
  const width = useWidth();
  const [lit] = useLights();
  useLightsReveal();
  const router = useRouter();
  const pathname = usePathname();
  const shutter = usePageShutter(lit ? "#F9F4E8" : "#241C17", lit ? "#241C17" : "#F9F4E8", pathname);
  // The admin is a workspace, not the shop: no sound there. Never start it on /admin, and switch it off if it was already on when the owner clicked through.
  const inAdmin = pathname.startsWith("/admin");
  const [soundOn] = useSound();
  useEffect(() => { if (!inAdmin) startSoundOnFirstTouch(); }, [inAdmin]);
  useEffect(() => { if (inAdmin && soundOn) setSound(false, false); }, [inAdmin, soundOn]);
  // Warm the destination as soon as a link is hovered or touched, so the route is ready by the time the shutter has covered the page.
  useEffect(() => {
    const warm = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("a[href^='/']") as HTMLAnchorElement | null;
      const h = a?.getAttribute("href");
      if (h && !h.startsWith("//")) { try { router.prefetch(h); } catch { /* ignore */ } }
    };
    document.addEventListener("pointerover", warm, { passive: true });
    document.addEventListener("touchstart", warm, { passive: true });
    return () => { document.removeEventListener("pointerover", warm); document.removeEventListener("touchstart", warm); };
  }, [router]);
  // Footer links are plain anchors: send a normal click through the same shutter and client-side route change as the rest of the site.
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.(".fm a[href^='/']") as HTMLAnchorElement | null;
      const h = a?.getAttribute("href");
      if (!a || !h || h.startsWith("//") || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      e.preventDefault();
      goRef.current((a.textContent ?? "").trim(), h);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);
  const footer = useMemo(() => (
    <div className="fm" style={{ width }}>
      <style>{footerCss}</style>
      <Storyboard1 style={{ ...light, ...(lit ? {} : NIGHT_FOOTER), width }} />
    </div>
  ), [width, lit]);
  const goRef = useRef<(label: string, to: string) => void>(() => {});
  goRef.current = (label: string, to: string) => { if (to.split(/[?#]/)[0] === pathname) { router.push(to); return; } try { router.prefetch(to); } catch { /* ignore */ } shutter.go(label, () => router.push(to)); };
  const ctx = useMemo(() => ({ width, footer, go: (l: string, t: string) => goRef.current(l, t) }), [width, footer]);  // eslint-disable-line react-hooks/exhaustive-deps
  const nav = useMemo(() => ({ go: (l: string, t: string) => goRef.current(l, t) }), []);  // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <C.Provider value={ctx}>
      <NavCtx.Provider value={nav}>
      <main id="main" tabIndex={-1} style={{ display: "flex", justifyContent: "center", outline: "none" }}>{children}</main>
      {shutter.node}
      </NavCtx.Provider>
    </C.Provider>
  );
}
