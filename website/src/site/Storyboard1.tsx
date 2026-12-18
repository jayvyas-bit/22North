"use client";
import { useEffect, useRef } from "react";
import "./footer.css";

const smallA = ["Our Story", "Care & Safety", "Track an order"];
const HREF: Record<string, string> = { "Our Story": "/about", "Care & Safety": "/care-and-safety", "Track an order": "/track", "Shipping & Delivery": "/shipping-and-returns", Returns: "/returns", "Cancellation & Refunds": "/refunds", Grievance: "/grievance", "Privacy Policy": "/privacy-policy", Terms: "/terms", Cookies: "/cookies" };
const smallB = ["Shipping & Delivery", "Returns", "Cancellation & Refunds", "Privacy Policy", "Terms", "Cookies", "Grievance"];
const iconProps = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
// Real profile URLs, set once the accounts exist. Until then the icons are hidden rather than linking nowhere.
const SOCIAL_URL: Record<string, string | undefined> = { Instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL || "https://www.instagram.com/22north.in", YouTube: process.env.NEXT_PUBLIC_YOUTUBE_URL || "https://www.youtube.com/@22north" };
const social = [
  {
    label: "Instagram",
    icon: (
      <svg {...iconProps}>
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <path d="M17.5 6.5h.01" />
      </svg>
    ),
  },
  {
    label: "YouTube",
    icon: (
      <svg {...iconProps}>
        <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
        <path d="m10 15 5-3-5-3z" />
      </svg>
    ),
  },
];

export default function Footer({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLElement>(null);
  // pause the endless animation while the footer is offscreen
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle("nf-paused", !e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // smoke leans away from the pointer, like a breath of air passing by
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const wisps = Array.from(el.querySelectorAll<SVGElement>(".wisp"));
    const move = (e: PointerEvent) => {
      for (const w of wisps) {
        const b = w.getBoundingClientRect();
        const dx = b.left + b.width / 2 - e.clientX;
        const dy = Math.abs(b.top + b.height / 2 - e.clientY);
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / 170);
        w.style.setProperty("--bend", String(Math.sign(dx) * near * 14));
      }
    };
    const leave = () => wisps.forEach((w) => w.style.setProperty("--bend", "0"));
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, []);
  return (
    <footer ref={ref} className={`nf ${className ?? ""}`} style={style}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <linearGradient id="nf-wax" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f08a3c" stopOpacity=".28" />
            <stop offset="1" stopColor="#f08a3c" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="nf-side" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#f08a3c" stopOpacity="0" />
            <stop offset="1" stopColor="#f08a3c" stopOpacity=".14" />
          </linearGradient>
          <radialGradient id="nf-glow">
            <stop offset="0" stopColor="#f08a3c" stopOpacity=".42" />
            <stop offset="0.55" stopColor="#f08a3c" stopOpacity=".12" />
            <stop offset="1" stopColor="#f08a3c" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
      <div className="nf-main">
        {/* left column intentionally empty: reserved for the image */}
        <div className="nf-left"></div>

        <div className="nf-right">
          {/* band A: art standing on the first rule */}
          <div className="nf-band a">
            <svg className="nf-art a-incense" style={{ right: 330 }} width="200" height="205" viewBox="0 0 200 205" aria-hidden="true">
              <path d="M92 152 L62 54 M100 152 L104 38 M108 152 L140 62" />
              <circle cx="62" cy="54" r="2.5" className="ember tip" />
              <circle cx="104" cy="38" r="2.5" className="ember tip t2" />
              <circle cx="140" cy="62" r="2.5" className="ember tip t3" />
              <path pathLength="1" className="ember wisp w1" d="M62 49 C53 40 71 33 62 22 C57 15 64 10 61 4" />
              <path pathLength="1" className="ember wisp w2" d="M104 33 C95 24 113 17 104 6 C99 3 106 0 103 -4" />
              <path pathLength="1" className="ember wisp w3" d="M140 57 C131 48 149 41 140 30 C135 23 142 18 139 12" />
              <path d="M56 152 H144" />
              <path d="M56 152 L50 204 M144 152 L150 204" />
              <path d="M54 172 H146 M52 184 H148" />
              <path d="M78 194 H122" />
            </svg>
            <svg className="nf-art a-cones" style={{ right: 590 }} width="170" height="110" viewBox="0 -18 170 110" aria-hidden="true">
              <g transform="translate(0 6)">
                <path d="M49 62 L63 22 Q66 15 69 22 L83 62 Z" fill="#ffffff" />
                <path d="M92 62 L103 38 Q106 31 109 38 L120 62 Z" fill="#ffffff" />
                <path pathLength="1" className="ember wisp w2" d="M66 9 C58 0 74 -5 66 -14 C62 -19 68 -23 65 -28" />
                <path pathLength="1" className="ember wisp w1" d="M106 24 C98 15 114 9 106 0 C102 -5 108 -9 105 -14" />
              </g>
              <path d="M8 68 H162" />
              <path d="M8 68 Q16 91 85 91 Q154 91 162 68" />
            </svg>
          </div>

          {/* band B: studio details */}
          <div className="nf-band b">
            <address className="nf-info">
              <section>
                <h2>Studio</h2>
                <p>{process.env.NEXT_PUBLIC_STUDIO_ADDRESS && <>{process.env.NEXT_PUBLIC_STUDIO_ADDRESS}<br /></>}India<br />Mon–Sat, 10am–6pm</p>
              </section>
              <section>
                <h2>Write</h2>
                <p><a href="mailto:hello@22north.in">hello@22north.in</a>{process.env.NEXT_PUBLIC_PHONE && <><br /><a href={`tel:${process.env.NEXT_PUBLIC_PHONE.replace(/[^+\d]/g, "")}`}>{process.env.NEXT_PUBLIC_PHONE}</a></>}</p>
              </section>
              <section>
                <h2>Gifting</h2>
                <p><a href="mailto:gifts@22north.in">gifts@22north.in</a><br />Corporate and wedding<br />orders, made to order</p>
              </section>
            </address>
          </div>

          {/* band C: navigation */}
          <div className="nf-band c">
            <div className="nf-small">
              <nav aria-label="Company">
                <ul>{smallA.map((s) => <li key={s}><a href={HREF[s] ?? "#"}>{s}</a></li>)}</ul>
              </nav>
              <nav aria-label="Customer care and legal">
                <ul>{smallB.map((s) => <li key={s}><a href={HREF[s] ?? "#"}>{s}</a></li>)}</ul>
              </nav>
            </div>
            <svg className="nf-art c-jar" style={{ right: 210 }} width="230" height="162" viewBox="0 -12 230 162" aria-hidden="true">
              <rect x="40" y="62" width="32" height="87" fill="url(#nf-side)" stroke="none" />
              <ellipse className="glow g1" cx="119" cy="149" rx="52" ry="7" fill="url(#nf-glow)" stroke="none" />
              <ellipse className="glow g2" cx="190" cy="149" rx="30" ry="5" fill="url(#nf-glow)" stroke="none" />
              <rect x="93" y="31" width="52" height="46" fill="url(#nf-wax)" stroke="none" />
              <rect x="187" y="52" width="6" height="40" fill="url(#nf-wax)" stroke="none" />
              <rect x="6" y="62" width="66" height="87" rx="3" />
              <rect x="10" y="46" width="58" height="16" rx="3" />
              <path d="M39 46 V40" />
              <rect x="18" y="82" width="42" height="42" rx="2" />
              <path d="M26 96 H52 M26 104 H46" />
              <path d="M92 30 V149 M146 30 V149" />
              <path d="M92 30 H146" />
              <path d="M92 58 Q100 66 106 54" />
              <path d="M119 30 V16" />
              <circle className="glow g1" cx="119" cy="6" r="24" fill="url(#nf-glow)" stroke="none" />
              <path className="ember flame f1" d="M119 14 C112 7 121 1 119 -8 C128 1 127 7 119 14 Z" />
              <rect x="186" y="52" width="8" height="86" />
              <path d="M190 52 V45" />
              <circle className="glow g2" cx="190" cy="36" r="18" fill="url(#nf-glow)" stroke="none" />
              <path className="ember flame f2" d="M190 43 C185 38 191 33 190 27 C196 33 195 38 190 43 Z" />
              <path d="M178 138 H202 M176 149 Q178 138 190 138 Q202 138 204 149 M166 149 H214" />
            </svg>
            <svg className="nf-art c-bottle" style={{ right: 28 }} width="90" height="234" viewBox="0 0 100 260" aria-hidden="true">
              <path d="M36 46 H64" />
              <path d="M46 46 L26 6 M50 46 L48 2 M54 46 L74 8" />
              <path d="M36 46 V66 M64 46 V66" />
              <path d="M36 66 C6 82 6 132 14 172 C18 202 18 232 20 259 M64 66 C94 82 94 132 86 172 C82 202 82 232 80 259" />
              <path d="M11 124 H89 M16 196 H84" />
            </svg>
          </div>

          {/* band D */}
          <div className="nf-band d">
            <nav className="nf-social" aria-label="Social media">
              {social.map((s) => { const u = SOCIAL_URL[s.label]; return u ? <a key={s.label} href={u} target="_blank" rel="noopener noreferrer" aria-label={`22° North on ${s.label} (opens in a new tab)`}>{s.icon}</a> : null; })}
            </nav>
            <p>© 22° North. Crafted in India.</p>
          </div>

          {/* tall lantern spanning bands A + B, standing on the second rule */}
          <svg className="nf-art tall" width="142" height="370" viewBox="0 0 100 260" aria-hidden="true">
              <rect x="6" y="60" width="88" height="170" stroke="none" />
              <circle cx="50" cy="12" r="9" />
              <path d="M50 21 V34" />
              <path d="M18 62 L50 34 L82 62 Z" />
              <rect x="14" y="62" width="72" height="10" />
              <rect x="20" y="72" width="60" height="152" />
              <rect x="26" y="78" width="48" height="140" />
              <rect x="40" y="160" width="20" height="58" />
              <rect x="41" y="161" width="18" height="34" fill="url(#nf-wax)" stroke="none" />
              <ellipse className="glow g3" cx="50" cy="259" rx="58" ry="7" fill="url(#nf-glow)" stroke="none" />
              <path d="M50 160 V152" />
              <circle className="glow g3" cx="50" cy="134" r="30" fill="url(#nf-glow)" stroke="none" />
              <path className="ember flame f3" d="M50 150 C42 141 56 134 50 118 C60 134 58 142 50 150 Z" />
              <rect x="14" y="224" width="72" height="10" />
              <path d="M22 234 L26 259 M78 234 L74 259" />
            </svg>
        </div>
      </div>
    </footer>
  );
}

export function FooterTablet() {
  return <Footer style={{ width: 768 }} />;
}

export function FooterMobile() {
  return <Footer style={{ width: 390 }} />;
}
