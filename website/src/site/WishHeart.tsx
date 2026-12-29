"use client";
import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import "./wish-heart.css";

// Save / unsave a product for later. Signed in, the list lives in the shopper's profile. Signed out, it is kept on this device
// (no sign-in wall, no page reload) and moves into the account the moment they sign in (see WishSync in auth.tsx).
export const WISH_KEY = "22n-wish";
export const readLocalWish = (): string[] => { try { const v = JSON.parse(localStorage.getItem(WISH_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 100) : []; } catch { return []; } };
export default function WishHeart({ slug, name, label = false, className = "" }: { slug?: string; name: string; label?: boolean; className?: string }) {
  const { sb, signedIn, profile, save } = useAuth();
  const [pop, setPop] = useState(false), [local, setLocal] = useState<string[]>([]);
  useEffect(() => { const read = () => setLocal(readLocalWish()); read(); window.addEventListener("22n-wish", read); window.addEventListener("storage", read); return () => { window.removeEventListener("22n-wish", read); window.removeEventListener("storage", read); }; }, []);
  if (!slug || !sb) return null;
  const list = signedIn ? (profile.wishlist ?? []) : local, on = list.includes(slug);
  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    setPop(!on);
    if (!signedIn) { const n = on ? local.filter((x) => x !== slug) : [...local, slug].slice(-100); try { localStorage.setItem(WISH_KEY, JSON.stringify(n)); } catch { /* private mode */ } setLocal(n); window.dispatchEvent(new Event("22n-wish")); return; }
    await save({ wishlist: on ? list.filter((s) => s !== slug) : [...list, slug] });
  };
  return (
    <button type="button" className={`wh ${label ? "wh--label" : ""} ${pop && on ? "wh--pop" : ""} ${className}`} aria-pressed={on} aria-label={on ? `Remove ${name} from wishlist` : `Save ${name} for later`} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.9a4.3 4.3 0 0 1 7.5 2.6c0 5.4-7.5 10-7.5 10Z" /></svg>
      {label && <span>{on ? "Saved" : "Save for later"}</span>}
    </button>
  );
}
