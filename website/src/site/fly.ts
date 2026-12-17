// Premium add-to-cart: a small copy of the product lifts off the tile, arcs up to the cart button, and the button answers.
export function flyToCart(root: HTMLElement | null, from: DOMRect, img: string, contain: boolean | undefined, onLand: () => void, live = true) {
  const target = root?.querySelector<HTMLElement>(".nb-grid");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!root || !target || still || !live || typeof Element.prototype.animate !== "function") { onLand(); return; }
  const t = target.getBoundingClientRect();
  const w = 96, h = 120;
  const sx = from.left + from.width / 2 - w / 2, sy = from.top + from.height / 2 - h / 2;
  const dx = t.left + t.width / 2 - (sx + w / 2), dy = t.top + t.height / 2 - (sy + h / 2);
  const outer = document.createElement("div");
  const inner = document.createElement("div");
  outer.setAttribute("aria-hidden", "true");
  Object.assign(outer.style, { position: "fixed", left: sx + "px", top: sy + "px", width: w + "px", height: h + "px", zIndex: "200", pointerEvents: "none" });
  Object.assign(inner.style, { width: "100%", height: "100%", borderRadius: "6px", overflow: "hidden", background: "#EDE7DA", boxShadow: "0 18px 40px rgba(36,28,23,.28)", willChange: "transform" });
  const im = document.createElement("img");
  im.src = img; im.alt = "";
  Object.assign(im.style, { width: "100%", height: "100%", objectFit: contain ? "contain" : "cover", display: "block" });
  inner.appendChild(im); outer.appendChild(inner); document.body.appendChild(outer);
  const ms = 820;
  // x eases evenly while y lingers then dives, which draws an arc without any path maths
  outer.animate([{ transform: "translateX(0)" }, { transform: `translateX(${dx}px)` }], { duration: ms, easing: "cubic-bezier(.45,.05,.25,1)", fill: "forwards" });
  const lift = Math.min(90, Math.abs(dy) * 0.25);
  const move = inner.animate([
    { transform: "translateY(0) scale(1) rotate(0deg)", opacity: 1, offset: 0 },
    { transform: `translateY(${lift}px) scale(1.08) rotate(-3deg)`, opacity: 1, offset: 0.22 },
    { transform: `translateY(${dy}px) scale(.12) rotate(6deg)`, opacity: 0.9, offset: 1 },
  ], { duration: ms, easing: "cubic-bezier(.5,0,.35,1)", fill: "forwards" });
  move.onfinish = () => {
    outer.remove();
    onLand();
    const pill = target.parentElement;
    pill?.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(.97)" }, { transform: "scale(1)" }], { duration: 520, easing: "cubic-bezier(.3,1.4,.5,1)" });
  };
}
