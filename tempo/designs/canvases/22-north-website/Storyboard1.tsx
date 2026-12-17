import "./footer.css";

const smallA = ["Our Story", "Gifting", "Journal", "Care & Safety"];
const smallB = ["Shipping & Returns", "Refunds", "Privacy Policy", "Terms", "Cookies"];
const iconProps = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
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
    label: "Pinterest",
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="10" />
        <path d="M10.2 20.5l1.8-8.2" />
        <path d="M9.4 14C8 11.5 9 7.5 12.6 7.5c2.9 0 4.1 2.300 3.500 4.500-.6 2.100-2.300 3-3.900 2.400-.8-.3-1.300-.9-1.500-1.600" />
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
  {
    label: "Facebook",
    icon: (
      <svg {...iconProps}>
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    ),
  },
];

export default function Footer({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <footer className={`nf ${className ?? ""}`} style={style}>
      <div className="nf-main">
        {/* left column intentionally empty: reserved for the image */}
        <div className="nf-left">
        </div>

        <div className="nf-right">
          {/* band A: art standing on the first rule */}
          <div className="nf-band a">
            <svg className="nf-art" style={{ right: 330 }} width="200" height="205" viewBox="0 0 200 205" aria-hidden="true">
              <path d="M92 150 L62 54 M100 148 L104 38 M108 150 L140 62" />
              <circle cx="62" cy="54" r="2.5" className="ember" />
              <circle cx="104" cy="38" r="2.5" className="ember" />
              <circle cx="140" cy="62" r="2.5" className="ember" />
              <path className="ember smoke s1" d="M62 48 C54 38 70 32 62 20 M104 32 C96 22 112 16 104 4 M140 56 C132 46 148 40 140 28" />
              <ellipse cx="100" cy="152" rx="44" ry="7" />
              <path d="M56 152 L50 204 M144 152 L150 204" />
              <path d="M54 172 H146 M52 184 H148" />
              <path d="M78 194 H122" />
            </svg>
            <svg className="nf-art" style={{ right: 590 }} width="170" height="110" viewBox="0 -18 170 110" aria-hidden="true">
              <ellipse cx="85" cy="68" rx="78" ry="8" />
              <path d="M8 69 Q16 91 85 91 Q154 91 162 69" />
              <g transform="translate(0 9)">
                <path d="M49 62 L63 22 Q66 15 69 22 L83 62 A17 4 0 0 1 49 62 Z" fill="#fffbe5" />
                <path d="M92 62 L103 38 Q106 31 109 38 L120 62 A14 3.5 0 0 1 92 62 Z" fill="#fffbe5" />
                <path className="ember smoke s2" d="M66 9 C58 0 74 -5 66 -14 M106 24 C98 15 114 9 106 0" />
              </g>
            </svg>
          </div>

          {/* band B: studio details */}
          <div className="nf-band b">
            <div className="nf-info">
              <section>
                <h3>Studio</h3>
                <p>Studio address line<br />Ahmedabad, Gujarat<br />Mon–Sat, 10am–6pm</p>
              </section>
              <section>
                <h3>Write</h3>
                <p><a href="mailto:hello@22north.in">hello@22north.in</a><br /><a href="tel:+910000000000">+91 00000 00000</a><br />Call or WhatsApp</p>
              </section>
              <section>
                <h3>Gifting</h3>
                <p><a href="mailto:gifts@22north.in">gifts@22north.in</a><br />Corporate and wedding<br />orders, made to order</p>
              </section>
            </div>
          </div>

          {/* band C: navigation */}
          <div className="nf-band c h-[var(--container-3xs)]">
            <div className="nf-small">
              <ul>{smallA.map((s) => <li key={s}><a href="#">{s}</a></li>)}</ul>
              <ul>{smallB.map((s) => <li key={s}><a href="#">{s}</a></li>)}</ul>
            </div>
            <svg className="nf-art" style={{ right: 210 }} width="230" height="162" viewBox="0 -12 230 162" aria-hidden="true">
              <rect x="6" y="62" width="66" height="87" rx="6" />
              <rect x="10" y="46" width="58" height="16" rx="3" />
              <path d="M39 46 V40" />
              <rect x="18" y="82" width="42" height="42" rx="2" />
              <path d="M26 96 H52 M26 104 H46" />
              <path d="M92 30 V149 M146 30 V149" />
              <ellipse cx="119" cy="30" rx="27" ry="5" />
              <path d="M92 58 Q100 66 106 54" />
              <path d="M119 26 V16" />
              <path className="ember flame f1" d="M119 14 C112 7 121 1 119 -8 C128 1 127 7 119 14 Z" />
              <rect x="186" y="52" width="8" height="86" />
              <path d="M190 52 V45" />
              <path className="ember flame f2" d="M190 43 C185 38 191 33 190 27 C196 33 195 38 190 43 Z" />
              <path d="M178 138 H202 M176 149 Q178 138 190 138 Q202 138 204 149 M166 149 H214" />
            </svg>
            <svg className="nf-art" style={{ right: 28 }} width="90" height="234" viewBox="0 0 100 260" aria-hidden="true">
              <circle cx="50" cy="16" r="6" />
              <path d="M26 46 Q50 22 74 46 Z" />
              <path d="M36 46 V66 M64 46 V66" />
              <path d="M36 66 C6 82 6 132 14 172 C18 202 18 232 20 259 M64 66 C94 82 94 132 86 172 C82 202 82 232 80 259" />
              <path d="M11 124 H89 M16 196 H84" />
              <path d="M30 140 C38 150 38 170 30 180 M70 140 C62 150 62 170 70 180" className="ember" />
            </svg>
          </div>

          {/* band D */}
          <div className="nf-band d">
            <div className="nf-social">
              {social.map((s) => <a key={s.label} href="#" aria-label={s.label}>{s.icon}</a>)}
            </div>
            <span>Crafted in India</span>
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
              <path d="M50 160 V152" />
              <path className="ember flame f3" d="M50 150 C42 141 56 134 50 118 C60 134 58 142 50 150 Z" />
              <rect x="14" y="224" width="72" height="10" />
              <path d="M22 234 L26 259 M78 234 L74 259" />
            </svg>
        </div>
      </div>

      <div className="nf-strip">
        <span>© 22° North</span>
        <span>Secure payments · UPI · Cards · Netbanking · Razorpay</span>
      </div>
    </footer>
  );
}
