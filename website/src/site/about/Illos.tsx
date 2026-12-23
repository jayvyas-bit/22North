/* Flat paper-cut illustrations for the About page: orange, ink black and cream with heavy outlines. */
/* Ink and paper follow the page theme: dark on cream, cream on dark. */
const K = "var(--navy)", O = "#FF5400", C = "var(--bg)", S = 6;
const line = { stroke: K, strokeWidth: S, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const Flame = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M0 0C-26 -30 -20 -62 0 -92C20 -62 26 -30 0 0Z" fill={O} {...line} /><path d="M0 -6C-9 -18 -7 -32 0 -44C7 -32 9 -18 0 -6Z" fill={C} stroke="none" /></g>
);

export function HeroIllo() {
  return (
    <svg viewBox="0 60 793 494" role="img" aria-label="Two people with a lit candle between them" style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}>
      <polygon points="40,330 150,250 130,300 230,215 190,290 290,250 230,330" fill={O} />
      <circle cx="610" cy="120" r="36" fill={O} {...line} />
      {/* left person: sunglasses */}
      <path d="M40 554C40 470 120 440 250 440C380 440 440 480 440 554Z" fill={O} {...line} />
      <ellipse cx="240" cy="300" rx="120" ry="150" fill={C} {...line} />
      <path d="M118 290C100 170 190 110 260 130C330 110 380 190 360 280C330 230 300 205 250 205C190 205 150 235 118 290Z" fill={K} />
      <path d="M150 292h80v48a40 40 0 0 1-80 0zM250 292h80v48a40 40 0 0 1-80 0z" fill={K} /><path d="M228 304h24" {...line} />
      <path d="M210 398q32 24 66 0" fill="none" {...line} />
      <path d="M358 290q22 8 10 36" fill="none" {...line} />
      {/* right person: closed eyes, bun */}
      <path d="M440 554C440 478 500 452 590 452C690 452 760 480 760 554Z" fill={K} />
      <circle cx="610" cy="118" r="50" fill={K} />
      <ellipse cx="590" cy="290" rx="112" ry="142" fill={C} {...line} />
      <path d="M478 270C470 170 550 130 600 142C660 134 712 190 700 270C668 226 640 206 592 206C540 206 500 232 478 270Z" fill={K} />
      <path d="M526 296q22 18 44 0M620 296q22 18 44 0" fill="none" {...line} />
      <path d="M552 372q42 40 84 0" fill="none" {...line} />
      {/* candle between */}
      <rect x="372" y="360" width="62" height="130" rx="6" fill={C} {...line} />
      <path d="M403 360v-26" {...line} /><Flame x={403} y={336} s={.7} />
      <path d="M372 400h62" {...line} />
    </svg>
  );
}

export function StoryIlloA() {
  return (
    <svg viewBox="0 0 622 656" role="img" aria-label="Hands holding a candle jar, with shapes floating around it" style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}>
      <circle cx="120" cy="120" r="44" fill={O} {...line} />
      <polygon points="500,80 560,180 440,180" fill={C} {...line} />
      <rect x="470" y="300" width="80" height="80" rx="10" fill={O} {...line} transform="rotate(14 510 340)" />
      {/* jar */}
      <rect x="205" y="250" width="212" height="230" rx="22" fill={O} {...line} />
      <rect x="205" y="226" width="212" height="40" rx="12" fill={K} />
      <rect x="248" y="340" width="126" height="84" rx="8" fill={C} {...line} /><text x="311" y="394" textAnchor="middle" fontFamily="Redmarsh, serif" fontWeight="700" fontSize="40" fill={K}>22°N</text>
      <path d="M311 226v-34" {...line} /><Flame x={311} y={196} s={.85} />
      {/* hands */}
      <path d="M0 520c60-20 120-24 200-10l10 70c-70 16-130 18-200 6z" fill={C} {...line} />
      <path d="M20 520l30 66M60 514l30 66M100 512l30 66" fill="none" {...line} stroke={O} />
      <path d="M622 330c-60 0-120 30-170 100l50 60c60-30 100-56 120-70z" fill={C} {...line} />
      <path d="M622 470c-50 16-100 40-150 90l-12 70h162z" fill={K} />
      {/* word pills */}
      <g fontFamily="transat, Helvetica Neue, sans-serif" fontSize="22" fontWeight="600" fill={C}>
        <g transform="rotate(-12 150 220)"><rect x="70" y="200" width="150" height="44" rx="22" fill={K} /><text x="145" y="230" textAnchor="middle">slow</text></g>
        <g transform="rotate(10 470 250)"><rect x="400" y="230" width="150" height="44" rx="22" fill={K} /><text x="475" y="260" textAnchor="middle">warm</text></g>
        <g transform="rotate(-6 300 560)"><rect x="230" y="538" width="150" height="44" rx="22" fill={K} /><text x="305" y="568" textAnchor="middle">hand-poured</text></g>
      </g>
    </svg>
  );
}

export function StoryIlloB() {
  return (
    <svg viewBox="0 0 682 619" role="img" aria-label="Incense sticks in a holder, a dish of dhoop cones and a lantern" style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}>
      <ellipse cx="340" cy="552" rx="300" ry="38" fill={K} />
      {/* lantern */}
      <rect x="502" y="190" width="128" height="300" rx="10" fill={C} {...line} />
      <path d="M492 190L566 120L640 190Z" fill={O} {...line} /><circle cx="566" cy="100" r="16" fill={C} {...line} />
      <rect x="528" y="236" width="76" height="214" rx="6" fill={O} opacity=".25" /><rect x="538" y="370" width="56" height="80" fill={C} {...line} /><Flame x={566} y={366} s={.55} />
      <rect x="494" y="490" width="144" height="28" rx="8" fill={K} />
      {/* incense holder */}
      <rect x="190" y="420" width="170" height="100" rx="10" fill={O} {...line} /><path d="M190 456h170M190 488h170" {...line} />
      <path d="M240 420L170 110M275 420L280 70M310 420L380 130" {...line} strokeWidth={9} />
      {[[170, 110], [280, 70], [380, 130]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="11" fill={O} {...line} />)}
      <path d="M170 90c-24-30 24-50 0-84M280 50c-24-30 24-50 0-84M380 110c-24-30 24-50 0-84" fill="none" stroke={K} strokeWidth="4" strokeLinecap="round" />
      {/* dhoop dish */}
      <path d="M30 470h150c0 54-34 70-75 70s-75-16-75-70z" fill={C} {...line} />
      <path d="M62 470l22-80 22 80M106 470l20-62 20 62" fill={O} {...line} />
    </svg>
  );
}
