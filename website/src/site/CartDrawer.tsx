"use client";
import { inr } from "../lib/money";
import { useEffect, useRef, useState } from "react";
import { Button } from "../ui";
import "./cart.css";
import { sfx } from "./sound";
import { useShop, useCatalog } from "./catalog-context";
import Link from "./Link";
const candle = "/assets/candle-22n.webp";
const cone = "/assets/cone-holder-22n.webp";
const incenseLit = "/assets/incense-lit.webp";
const terracotta = "/assets/terracotta.webp";
const clayWhite = "/assets/clay-white.webp";
const shelves = "/assets/clay-shelves.webp";

// A saved cart keeps image URLs from an older build, which can go stale. Thumbnails come from the product id instead.
const THUMBS: Record<string, { src: string; contain?: boolean }> = {
  p1: { src: candle, contain: true }, p2: { src: incenseLit }, p3: { src: terracotta },
  p4: { src: cone, contain: true }, p5: { src: clayWhite }, p6: { src: shelves },
};
export const thumbOf = (l: { key: string; img: string; contain?: boolean }) => THUMBS[l.key.split("-")[0]] ?? { src: l.img, contain: l.contain };

export type AddedNote = { id: number; text: string } | null;
// Quiet confirmation under the cart button, in place of throwing the whole cart open on every add.
export function AddedToast({ note, onView, onDone }: { note: AddedNote; onView: () => void; onDone: () => void }) {
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(onDone, 4000);
    return () => window.clearTimeout(t);
  }, [note?.id]);
  if (!note) return null;
  return (
    <div className="cd-toast" role="status" key={note.id}>
      <span className="cd-toast-t">{note.text}</span>
      <button type="button" className="cd-toast-b" onClick={onView}>View cart</button>
    </div>
  );
}

export type CartLine = { key: string; name: string; type: string; option: string; price: number; qty: number; img: string; contain?: boolean };


type Props = {
  embedded?: boolean;
  open: boolean;
  lines: CartLine[];
  onClose: () => void;
  onQty: (key: string, qty: number) => void;
  onRemove: (key: string) => void;
  onCheckout?: () => void;
};

// One quiet suggestion, shown as a pairing and not a sale: something from a different family than what is already in the bag.
export const PAIRS: Record<string, string[]> = { Candles: ["Dhoop", "Incense", "Home decor"], Incense: ["Candles", "Home decor"], Dhoop: ["Candles", "Home decor"], "Dhoop cones": ["Candles", "Home decor"], "Home decor": ["Candles", "Incense"] };

// Slide-in cart: lines with quantity and remove, free-shipping progress, subtotal, checkout.
export default function CartDrawer({ open, lines, onClose, onQty, onRemove, onCheckout, embedded }: Props) {
  const shop = useShop(), freeAt = shop.freeShippingRupees;
  const catalog = useCatalog();
  const inBag = new Set(lines.map((l) => l.key.split("-")[0]));
  const lead = lines[0] && catalog.find((p) => p.id === lines[0].key.split("-")[0]);
  const pair = lead && (PAIRS[lead.type] ?? []).flatMap((t) => catalog.filter((p) => p.type === t && !inBag.has(p.id)))[0];
  const closeRef = useRef<HTMLButtonElement>(null);
  const [soon, setSoon] = useState(false);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + l.qty * l.price, 0);
  const left = freeAt - total;

  useEffect(() => {
    if (!open) { setSoon(false); return; }
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const away = (e: PointerEvent) => { const t = e.target as Element; if (!t.closest?.(".cd-panel") && !t.closest?.(".nb-center")) onClose(); };
    window.addEventListener("keydown", onKey); document.addEventListener("pointerdown", away);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", away); prev?.focus?.(); };
  }, [open]);

  return (
    <div className={`cd${embedded ? " cd-embed" : ""}`} data-open={open} aria-hidden={!open}>
            <aside className="cd-panel" role="dialog" aria-label="Your cart" inert={!open}>
        <header className="cd-head">
          <h2 className="cd-title">Your cart{count > 0 && <span> ({count})</span>}</h2>
          <button ref={closeRef} type="button" className="cd-x" aria-label="Close cart" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="cd-empty">
            <p className="cd-empty-t">Nothing lit yet.</p>
            <p className="cd-empty-s">Add something from the shelf and it will wait for you here.</p>
            <Button onClick={onClose}>Keep browsing</Button>
          </div>
        ) : (
          <>
            <ul className="cd-list">
              {lines.map((l) => (
                <li className="cd-line" key={l.key}>
                  <div className={`cd-thumb${thumbOf(l).contain ? " cd-contain" : ""}`}><img src={thumbOf(l).src} alt="" loading="lazy" decoding="async" /></div>
                  <div className="cd-info">
                    <span className="cd-type">{l.type}</span>
                    <span className="cd-name">{l.name}</span>
                    <span className="cd-opt">{l.option}</span>
                    <div className="cd-row">
                      <div className="cd-qty" role="group" aria-label={`Quantity of ${l.name}`}>
                        <button type="button" aria-label={`Decrease quantity of ${l.name}`} onClick={() => { sfx.tick(0); onQty(l.key, l.qty - 1); }}>
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
                        </button>
                        <span aria-live="polite">{l.qty}</span>
                        <button type="button" aria-label={`Increase quantity of ${l.name}`} onClick={() => { sfx.tick(2); onQty(l.key, l.qty + 1); }}>
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
                        </button>
                      </div>
                      <button type="button" className="cd-remove" onClick={() => { sfx.tap(); onRemove(l.key); }}>
                        Remove<span className="cd-sr"> {l.name}</span>
                      </button>
                    </div>
                  </div>
                  <span className="cd-price">{inr(l.price * l.qty)}</span>
                </li>
              ))}
              {pair && lead && (
                <li className="cd-pair" onClick={onClose}>
                  <div className={`cd-thumb${pair.cartContain ? " cd-contain" : ""}`}><img src={pair.cartImg} alt="" loading="lazy" decoding="async" /></div>
                  <div className="cd-info">
                    <span className="cd-type">Pairs well with your {lead.name}</span>
                    <span className="cd-name">{pair.name}</span>
                    <Link to={`/products/${pair.slug}`} label={pair.name} className="cd-remove">View<span className="cd-sr"> {pair.name}</span></Link>
                  </div>
                  <span className="cd-price">{inr(pair.price)}</span>
                </li>
              )}
            </ul>

            <footer className="cd-foot">
              <div className="cd-ship">
                <p>{left > 0 ? `Add ${inr(left)} more for free shipping` : "Free shipping unlocked"}</p>
                <div className="cd-bar" role="progressbar" aria-valuemin={0} aria-valuemax={freeAt} aria-valuenow={Math.min(total, freeAt)} aria-label="Progress to free shipping">
                  <i style={{ width: `${Math.min(100, (total / freeAt) * 100)}%` }} />
                </div>
              </div>
              <div className="cd-sub"><span>Subtotal</span><strong>{inr(total)}</strong></div>
              <p className="cd-note">Delivery from {inr(Math.min(...Object.values(shop.zoneRupees)))} (by pincode), free above {inr(freeAt)}.{shop.codEnabled ? ` Cash on delivery adds ${inr(shop.codFeeRupees)}.` : ""} Prices include GST.</p>
              <Button block onClick={() => { sfx.tap(); if (onCheckout) onCheckout(); else setSoon(true); }}>Checkout</Button>
              <p className="cd-guest">No account needed to check out.</p>
              <p className="cd-soon" role="status">{soon ? "Checkout is not live yet. Your cart is saved." : ""}</p>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
