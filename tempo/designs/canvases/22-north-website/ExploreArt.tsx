// Side-on product illustrations for the Explore page (placeholders).
// Every object stands on the same ground line (y = 186) and is lit from the top left,
// so real cut-out photographs can replace them one for one.

export type Tone = "bone" | "stone" | "char" | "clay" | "ink" | "sage";
export type Shape = "jar" | "pillar" | "taper" | "holder" | "box" | "cones" | "dhoop" | "vase" | "bowl" | "giftbox";

const T: Record<Tone, { rim: string; edge: string; mid: string; ctr: string; wax: string }> = {
  bone: { rim: "#ece6d6", edge: "#bdb299", mid: "#ddd4be", ctr: "#f4efe2", wax: "#f4efe2" },
  stone: { rim: "#cfc7b4", edge: "#968d78", mid: "#bdb49f", ctr: "#dcd5c3", wax: "#e2dccb" },
  char: { rim: "#4a4945", edge: "#0f0f0e", mid: "#2a2927", ctr: "#4c4b47", wax: "#d9d2c0" },
  clay: { rim: "#c79a76", edge: "#6f482d", mid: "#a67a58", ctr: "#cfa583", wax: "#eadfc9" },
  ink: { rim: "#5a6680", edge: "#141c2e", mid: "#36425a", ctr: "#5d6b86", wax: "#dcd6c6" },
  sage: { rim: "#bcc3af", edge: "#737b65", mid: "#a1a894", ctr: "#c6ccba", wax: "#e1ddcc" },
};

export function GlazeDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <filter id="ex-speck" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.09  0 0 0 0 0.06  0 0 0 -2.4 1.18" />
        </filter>
      </defs>
    </svg>
  );
}

// A shaded body: cylindrical gradient, optional glaze speckle, clipped to its own path.
function Body({ id, k, d, tone, speck = true, flat }: { id: string; k: string; d: string; tone: Tone; speck?: boolean; flat?: string }) {
  return (
    <>
      <clipPath id={`k${id}${k}`}><path d={d} /></clipPath>
      <path d={d} fill={flat ?? `url(#cyl${id})`} />
      {speck && !flat && (
        <g clipPath={`url(#k${id}${k})`} opacity={0.4}>
          <rect width="200" height="200" filter="url(#ex-speck)" />
        </g>
      )}
      <path d={d} fill="none" stroke="#000" strokeOpacity=".12" />
    </>
  );
}

const Ground = ({ rx = 56 }: { rx?: number }) => <ellipse cx="100" cy="187" rx={rx} ry="4.5" fill="#222" opacity=".16" />;
const Top = ({ cx = 100, cy, rx, ry, fill, stroke }: { cx?: number; cy: number; rx: number; ry: number; fill: string; stroke?: string }) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} stroke={stroke ?? "#000"} strokeOpacity=".16" />
);

function Defs({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  return (
    <defs>
      <linearGradient id={`cyl${id}`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor={c.edge} />
        <stop offset=".22" stopColor={c.rim} />
        <stop offset=".42" stopColor={c.ctr} />
        <stop offset=".8" stopColor={c.mid} />
        <stop offset="1" stopColor={c.edge} />
      </linearGradient>
      <linearGradient id={`wax${id}`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#c9bfa6" />
        <stop offset=".3" stopColor="#fbf7ea" />
        <stop offset=".7" stopColor={c.wax} />
        <stop offset="1" stopColor="#b9ae96" />
      </linearGradient>
      <linearGradient id={`brn${id}`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#1c1510" />
        <stop offset=".35" stopColor="#5b4636" />
        <stop offset="1" stopColor="#1c1510" />
      </linearGradient>
      <linearGradient id={`cone${id}`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#1a130e" />
        <stop offset=".35" stopColor="#5e4838" />
        <stop offset="1" stopColor="#1a130e" />
      </linearGradient>
    </defs>
  );
}

function Jar({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  const body = "M48 98 L48 176 Q48 186 58 186 L142 186 Q152 186 152 176 L152 98 Z";
  return (
    <>
      <Ground rx={60} />
      <Body id={id} k="a" d={body} tone={tone} />
      <Top cy={98} rx={52} ry={9} fill={c.rim} />
      <Top cy={99} rx={45} ry={7} fill={`url(#wax${id})`} />
      <path d="M100 99 L101 88" stroke="#2a2420" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="76" y="128" width="48" height="34" rx="1.5" fill="#f4efe2" stroke="#000" strokeOpacity=".12" />
      <rect x="84" y="138" width="32" height="1.6" fill="#222" opacity=".75" />
      <rect x="89" y="145" width="22" height="1.2" fill="#222" opacity=".4" />
      <rect x="92" y="151" width="16" height="1.2" fill="#222" opacity=".4" />
    </>
  );
}

function Pillar({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  return (
    <>
      <Ground rx={58} />
      <Body id={id} k="d" d="M50 178 L150 178 Q154 186 146 186 L54 186 Q46 186 50 178 Z" tone={tone} />
      <Top cy={178} rx={50} ry={6} fill={c.rim} />
      <path d="M66 52 L66 178 L134 178 L134 52 Z" fill={`url(#wax${id})`} />
      <path d="M66 52 L66 178 L134 178 L134 52 Z" fill="none" stroke="#000" strokeOpacity=".1" />
      <Top cy={52} rx={34} ry={6} fill="#fbf7ea" />
      <path d="M100 52 Q100 44 101 38" stroke="#2a2420" strokeWidth="1.7" strokeLinecap="round" fill="none" />
    </>
  );
}

function Taper({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  const one = (x: number, h: number, key: string) => (
    <g transform={`translate(${x} 0)`} key={key}>
      <rect x="-4.5" y={186 - h} width="9" height={h - 52} fill={`url(#wax${id})`} stroke="#000" strokeOpacity=".1" />
      <path d={`M0 ${186 - h} Q0 ${180 - h} .8 ${174 - h}`} stroke="#2a2420" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <Body id={id} k={key + "c"} d="M-12 134 L12 134 L8 142 L-8 142 Z" tone={tone} />
      <Body id={id} k={key + "s"} d="M-3.5 142 L3.5 142 L5 172 L-5 172 Z" tone={tone} />
      <Body id={id} k={key + "b"} d="M-24 186 Q-24 172 -6 172 L6 172 Q24 172 24 186 Z" tone={tone} />
    </g>
  );
  return (
    <>
      <Ground rx={64} />
      {one(66, 168, "l")}
      {one(134, 140, "r")}
      <circle cx="0" cy="0" r="0" fill={c.rim} />
    </>
  );
}

function Holder({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  const n = 13;
  const sticks = Array.from({ length: n }, (_, i) => {
    const k = i - (n - 1) / 2;
    return { rot: k * 4.6, len: 120 + ((i * 7) % 5) * 4 };
  });
  return (
    <>
      <Ground rx={34} />
      <g transform="translate(100 152)">
        {sticks.map((s, i) => (
          <g key={i} transform={`rotate(${s.rot})`}>
            <rect x="-1.1" y={-s.len} width="2.2" height={s.len} fill="#5b4636" rx="1" />
            <rect x="-1.1" y={-s.len} width="2.2" height="28" fill="#d4af7c" rx="1" />
          </g>
        ))}
      </g>
      <Body id={id} k="h" d="M70 156 L130 156 L126 180 Q126 186 118 186 L82 186 Q74 186 74 180 Z" tone={tone} />
      <Top cy={156} rx={30} ry={5.5} fill={c.rim} />
      <Top cy={156.5} rx={22} ry={3.4} fill="#1a1612" />
    </>
  );
}

function Box({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  const sticks = [-9, -4, 1, 6, 11];
  return (
    <>
      <Ground rx={72} />
      <g transform="translate(138 156) rotate(24)">
        {sticks.map((s, i) => (
          <rect key={i} x={s * 0.5 - 1} y="-98" width="2.2" height="104" rx="1" fill={i % 2 ? "#5b4636" : "#6a5240"} />
        ))}
      </g>
      <path d="M26 150 L174 150 L174 180 Q174 186 168 186 L32 186 Q26 186 26 180 Z" fill={c.ctr} />
      <path d="M26 150 L174 150 L174 180 Q174 186 168 186 L32 186 Q26 186 26 180 Z" fill="none" stroke="#000" strokeOpacity=".14" />
      <rect x="26" y="150" width="148" height="9" fill={c.rim} stroke="#000" strokeOpacity=".12" />
      <rect x="26" y="150" width="148" height="2" fill="#fff" opacity=".4" />
      <rect x="40" y="166" width="52" height="1.6" fill="#222" opacity=".8" />
      <rect x="40" y="173" width="30" height="1.2" fill="#222" opacity=".4" />
    </>
  );
}

function Cones({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  const cone = (x: number, h: number, k: string) => {
    const d = `M${x - 14} 164 L${x - 3} ${164 - h} Q${x} ${160 - h} ${x + 3} ${164 - h} L${x + 14} 164 Z`;
    return <Body key={k} id={id} k={k} d={d} tone={tone} flat={`url(#cone${id})`} />;
  };
  return (
    <>
      <Ground rx={72} />
      {cone(78, 54, "a")}
      {cone(122, 54, "b")}
      {cone(100, 62, "c")}
      <Body id={id} k="dish" d="M30 156 Q100 170 170 156 L162 176 Q160 186 148 186 L52 186 Q40 186 38 176 Z" tone={tone} />
      <Top cy={156} rx={70} ry={9} fill={c.rim} />
      <Top cy={157} rx={60} ry={6} fill={c.mid} />
      {cone(78, 54, "a2")}
      {cone(122, 54, "b2")}
      {cone(100, 62, "c2")}
    </>
  );
}

function Dhoop({ id, tone }: { id: string; tone: Tone }) {
  const cup = (x: number, y: number, k: string) => (
    <g key={k}>
      <Body id={id} k={k} d={`M${x - 13} ${y} L${x - 13} ${y + 22} Q${x - 13} ${y + 26} ${x - 9} ${y + 26} L${x + 9} ${y + 26} Q${x + 13} ${y + 26} ${x + 13} ${y + 22} L${x + 13} ${y} Z`} tone={tone} flat={`url(#brn${id})`} />
      <Top cx={x} cy={y} rx={13} ry={3.6} fill="#6b5442" />
      <Top cx={x} cy={y + 0.6} rx={9} ry={2.2} fill="#1a1410" />
    </g>
  );
  return (
    <>
      <Ground rx={72} />
      <Body id={id} k="tray" d="M28 172 L172 172 L166 183 Q165 186 160 186 L40 186 Q35 186 34 183 Z" tone={tone} />
      <Top cy={172} rx={72} ry={5} fill={T[tone].rim} />
      {cup(64, 144, "1")}
      {cup(100, 144, "2")}
      {cup(136, 144, "3")}
      {cup(82, 120, "4")}
      {cup(118, 120, "5")}
    </>
  );
}

function Vase({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  const d = "M82 186 C56 186 50 150 64 122 C72 106 88 98 88 84 L88 56 L112 56 L112 84 C112 98 128 106 136 122 C150 150 144 186 118 186 Z";
  return (
    <>
      <Ground rx={52} />
      <Body id={id} k="v" d={d} tone={tone} />
      <Top cy={56} rx={12} ry={3.6} fill={c.rim} />
      <Top cy={56.6} rx={8.6} ry={2.4} fill="#1a1612" />
    </>
  );
}

function Bowl({ id, tone }: { id: string; tone: Tone }) {
  const c = T[tone];
  const d = "M24 128 Q26 176 80 184 L120 184 Q174 176 176 128 Z";
  return (
    <>
      <Ground rx={60} />
      <Body id={id} k="b" d={d} tone={tone} />
      <Top cy={128} rx={76} ry={11} fill={c.rim} />
      <Top cy={130} rx={68} ry={8.4} fill={c.mid} />
      <path d="M70 130 Q100 138 130 130" stroke="#000" strokeOpacity=".1" fill="none" />
    </>
  );
}

function GiftBox() {
  // Isometric white box: lit from the top left, standing on the common ground line.
  const k = 26 / 56;
  return (
    <>
      <Ground rx={78} />
      <path d="M44 116 L100 142 L100 186 L44 160 Z" fill="#e9e4d6" />
      <path d="M100 142 L156 116 L156 160 L100 186 Z" fill="#d3ccba" />
      <path d="M100 90 L156 116 L100 142 L44 116 Z" fill="#fcfaf4" />
      <path d="M44 116 L100 142 L100 186 L44 160 Z M100 142 L156 116 L156 160 L100 186 Z M100 90 L156 116 L100 142 L44 116 Z" fill="none" stroke="#000" strokeOpacity=".12" strokeLinejoin="round" />
      {/* lid band */}
      <path d="M44 126 L100 152 M100 152 L156 126" stroke="#000" strokeOpacity=".14" fill="none" />
      <path d="M44 116 L100 142 L100 152 L44 126 Z" fill="#fff" opacity=".35" />
      <path d="M100 142 L156 116 L156 126 L100 152 Z" fill="#000" opacity=".04" />
      {/* label on the left face */}
      <g transform={`translate(44 116) matrix(1 ${k} 0 1 0 0)`}>
        <rect x="9" y="26" width="30" height="1.4" fill="#222" opacity=".85" />
        <text x="9" y="22" fontSize="4.6" fontFamily="Hanken Grotesk, system-ui, sans-serif" fill="#222" letterSpacing=".6">THE WHITE HOUR</text>
        <rect x="9" y="30" width="18" height="1" fill="#222" opacity=".4" />
      </g>
      <g transform={`translate(100 142) matrix(1 ${-k} 0 1 0 0)`}>
        <text x="36" y="26" fontSize="4" fontFamily="Hanken Grotesk, system-ui, sans-serif" fill="#222" opacity=".55" textAnchor="middle">22° North</text>
      </g>
      <path d="M100 90 L156 116" stroke="#fff" strokeWidth="1.2" opacity=".9" />
    </>
  );
}

export default function Art({ shape, tone, id }: { shape: Shape; tone: Tone; id: string }) {
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" style={{ overflow: "visible" }}>
      <Defs id={id} tone={tone} />
      {shape === "jar" && <Jar id={id} tone={tone} />}
      {shape === "pillar" && <Pillar id={id} tone={tone} />}
      {shape === "taper" && <Taper id={id} tone={tone} />}
      {shape === "holder" && <Holder id={id} tone={tone} />}
      {shape === "box" && <Box id={id} tone={tone} />}
      {shape === "cones" && <Cones id={id} tone={tone} />}
      {shape === "dhoop" && <Dhoop id={id} tone={tone} />}
      {shape === "vase" && <Vase id={id} tone={tone} />}
      {shape === "bowl" && <Bowl id={id} tone={tone} />}
      {shape === "giftbox" && <GiftBox />}
    </svg>
  );
}
