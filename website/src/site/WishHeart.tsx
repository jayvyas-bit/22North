"use client";
import { useState } from "react";
import { useAuth, openAuth } from "./auth";
import "./wish-heart.css";

// Save / unsave a product for later. The list lives in the signed-in shopper's profile; signed-out shoppers are asked to sign in first.
export default function WishHeart({ slug, name, label = false, className = "" }: { slug?: string; name: string; label?: boolean; className?: string }) {
  const { sb, signedIn, profile, save } = useAuth();
  const [pop, setPop] = useState(false);
  if (!slug || !sb) return null;
  const list = profile.wishlist ?? [], on = list.includes(slug);
  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!signedIn) { openAuth("in", `/products/${slug}`); return; }
    setPop(!on);
    await save({ wishlist: on ? list.filter((s) => s !== slug) : [...list, slug] });
  };
  return (
    <button type="button" className={`wh ${label ? "wh--label" : ""} ${pop && on ? "wh--pop" : ""} ${className}`} aria-pressed={on} aria-label={on ? `Remove ${name} from wishlist` : `Save ${name} for later`} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.9a4.3 4.3 0 0 1 7.5 2.6c0 5.4-7.5 10-7.5 10Z" /></svg>
      {label && <span>{on ? "Saved" : "Save for later"}</span>}
    </button>
  );
}
