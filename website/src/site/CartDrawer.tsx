"use client";
import { inr } from "../lib/money";
import { useEffect, useRef, useState } from "react";
import { Button } from "../ui";
import "./cart.css";
import { sfx } from "./sound";
import { useShop } from "./catalog-context";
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

export type CartLine = { bundle?: boolean; key: string; name: string; type: string; option: string; price: number; qty: number; img: string; contain?: boolean };


type Props = {
  embedded?: boolean;
  open: boolean;
  lines: CartLine[];
  onClose: () => void;
  onQty: (key: string, qty: number) => void;
  onRemove: (key: string) => void;
  onCheckout?: (to?: "bag" | "pay") => void;
};


// Slide-in cart: lines with quantity and remove, free-shipping progress, subtotal, checkout.
export default function CartDrawer({ open, lines, onClose, onQty, onRemove, onCheckout, embedded }: Props) {
  const shop = useShop(), freeAt = shop.freeShippingRupees;
  const closeRef = useRef<HTMLButtonElement>(null);
  const [soon, setSoon] = useState(false), [tip, setTip] = useState(false);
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
            </ul>

            <footer className="cd-foot">
              <div className="cd-ship">
                <p>{left > 0 ? `Add ${inr(left)} more for free shipping` : "Free shipping unlocked"}</p>
                <div className="cd-bar" role="progressbar" aria-valuemin={0} aria-valuemax={freeAt} aria-valuenow={Math.min(total, freeAt)} aria-label="Progress to free shipping">
                  <i style={{ width: `${Math.min(100, (total / freeAt) * 100)}%` }} />
                </div>
              </div>
              <div className="cd-sub">
                <span className="cd-sublabel">Subtotal
                  <button type="button" className="cd-tipbtn" aria-label="Delivery and tax details" aria-describedby="cd-tip" aria-expanded={tip} onClick={() => setTip((v) => !v)} onBlur={() => setTip(false)}>i</button>
                  <span id="cd-tip" role="tooltip" className="cd-tip" data-show={tip}>Delivery from {inr(Math.min(...Object.values(shop.zoneRupees)))} (by pincode), free above {inr(freeAt)}.{shop.codEnabled ? ` Cash on delivery adds ${inr(shop.codFeeRupees)}.` : ""} Prices include GST.</span>
                </span>
                <strong>{inr(total)}</strong>
              </div>
              <div className="cd-actions">
                <Button variant="ghost" block onClick={() => { sfx.tap(); if (onCheckout) onCheckout("bag"); else setSoon(true); }}>View bag</Button>
                <Button block onClick={() => { sfx.tap(); if (onCheckout) onCheckout("pay"); else setSoon(true); }}>Checkout</Button>
              </div>
              <p className="cd-guest">No account needed to check out.</p>
              <p className="cd-soon" role="status">{soon ? "Checkout is not live yet. Your cart is saved." : ""}</p>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
