import { useEffect, useRef, useState } from "react";
import "./cart.css";
import { sfx } from "./sound";

export type CartLine = { key: string; name: string; type: string; option: string; price: number; qty: number; img: string; contain?: boolean };

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

type Props = {
  embedded?: boolean;
  open: boolean;
  lines: CartLine[];
  freeAt: number;
  onClose: () => void;
  onQty: (key: string, qty: number) => void;
  onRemove: (key: string) => void;
};

// Slide-in cart: lines with quantity and remove, free-shipping progress, subtotal, checkout.
export default function CartDrawer({ open, lines, freeAt, onClose, onQty, onRemove, embedded }: Props) {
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
          <h2 className="cd-title">Your cart{count > 0 && <span> · {count}</span>}</h2>
          <button ref={closeRef} type="button" className="cd-x" aria-label="Close cart" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="cd-empty">
            <p className="cd-empty-t">Nothing lit yet.</p>
            <p className="cd-empty-s">Add something from the shelf and it will wait for you here.</p>
            <button type="button" className="cd-solid" onClick={onClose}>Keep browsing</button>
          </div>
        ) : (
          <>
            <ul className="cd-list">
              {lines.map((l) => (
                <li className="cd-line" key={l.key}>
                  <div className={`cd-thumb${l.contain ? " cd-contain" : ""}`}><img src={l.img} alt="" /></div>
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
                <p>{left > 0 ? `${inr(left)} away from complimentary shipping` : "Complimentary shipping unlocked"}</p>
                <div className="cd-bar" role="progressbar" aria-valuemin={0} aria-valuemax={freeAt} aria-valuenow={Math.min(total, freeAt)} aria-label="Progress to complimentary shipping">
                  <i style={{ width: `${Math.min(100, (total / freeAt) * 100)}%` }} />
                </div>
              </div>
              <div className="cd-sub"><span>Subtotal</span><strong>{inr(total)}</strong></div>
              <p className="cd-note">Shipping and taxes are worked out at checkout.</p>
              <button type="button" className="cd-solid" onClick={() => { sfx.tap(); setSoon(true); }}>Checkout</button>
              <p className="cd-soon" role="status">{soon ? "Checkout is not live yet. Your cart is saved." : ""}</p>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
