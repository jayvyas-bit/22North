"use client";
import { useEffect, useRef, useState } from "react";

// A gallery slot that plays a short silent loop. The photo shows first (poster); it plays only while on screen, and people who ask for less motion just get the photo.
export default function ShotVideo({ src, poster, alt, className }: { src: string; poster: string; alt: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setStill(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  if (still) return <img className={className} src={poster} alt={alt} />;
  return <video ref={ref} className={className} src={src} poster={poster} aria-label={alt} muted loop playsInline preload="metadata" />;
}
