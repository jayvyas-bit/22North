"use client";
import "./PaperHero.css";

type P = { jacket: string; jd: string; pants: string; skin: string; hair: string; board: string; bd: string; text: string; lean: number; a: number; b: number };
const PEOPLE: P[] = [
  { jacket: "#E0A010", jd: "#B98308", pants: "#40332B", skin: "#E3B48F", hair: "#150F0C", board: "#F3E9D6", bd: "#D9C7A8", text: "Candles", lean: -4, a: -22, b: 18 },
  { jacket: "#F3E9D6", jd: "#D9C7A8", pants: "#E0A010", skin: "#B97A52", hair: "#241C17", board: "#FCB414", bd: "#E0A010", text: "Incense", lean: 3, a: -14, b: 26 },
  { jacket: "#8A6A4F", jd: "#6F523B", pants: "#F3E9D6", skin: "#D9A27C", hair: "#241C17", board: "#F3E9D6", bd: "#D9C7A8", text: "Dhoop", lean: -2, a: -26, b: 14 },
];

function Person({ p }: { p: P }) {
  const { a, b } = p;
  return (
    <svg viewBox="0 0 260 540" aria-hidden="true"><g transform={`rotate(${p.lean} 130 300)`}>
      <polygon points={`118,300 150,300 ${150 + b},470 ${112 + b},476`} fill={p.pants} /><polygon points={`${112 + b},470 ${150 + b},466 ${170 + b},508 ${104 + b},510`} fill="#150F0C" />
      <polygon points={`102,300 140,300 ${128 + a},464 ${92 + a},470`} fill={p.pants} opacity=".92" /><polygon points={`${92 + a},466 ${128 + a},462 ${112 + a},506 ${60 + a},508`} fill="#241C17" />
      <polygon points="96,116 168,112 184,300 90,306" fill={p.jacket} /><polygon points="130,116 168,112 184,300 132,303" fill={p.jd} opacity=".55" />
      <polygon points="122,92 146,92 142,120 126,120" fill={p.skin} />
      <polygon points="104,52 124,30 152,34 160,58 150,88 124,96 108,84" fill={p.skin} /><polygon points="102,50 122,22 156,26 164,50 140,44 118,56 112,84 100,70" fill={p.hair} />
      <g transform="rotate(-7 130 230)"><polygon points="36,164 224,152 232,292 44,306" fill={p.board} /><polygon points="36,164 224,152 228,196 40,208" fill="#fff" opacity=".18" /><polygon points="44,306 232,292 230,300 46,314" fill={p.bd} />
        <text x="136" y="244" textAnchor="middle" fontFamily="Redmarsh, serif" fontSize={p.text.length > 6 ? 26 : 32} fill="#241C17" transform="rotate(-3 136 238)" style={{ textTransform: "uppercase" }}>{p.text}</text></g>
      <polygon points="164,126 190,150 200,196 182,196 172,160 152,140" fill={p.jacket} /><polygon points="182,190 202,190 204,214 184,216" fill={p.skin} />
      <polygon points="98,130 80,170 70,214 90,216 100,176 112,146" fill={p.jd} />
    </g></svg>
  );
}

export default function PaperHero({ line1 = "We make your home", line2 = "smell good" }: { line1?: string; line2?: string }) {
  return (
    <section className="ph" aria-label="22° North">
      <h1><span>{line1}</span><span>{line2}</span></h1>
      <span className="ph-pill ph-p1">Hand-poured in India</span><span className="ph-pill ph-p2">Burns 30 hours</span><span className="ph-pill ph-p3">Slow, clean fragrance</span>
      <div className="ph-crew">{PEOPLE.map((p) => <Person key={p.text} p={p} />)}</div>
    </section>
  );
}
