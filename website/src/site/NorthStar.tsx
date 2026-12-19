// North Stars artwork: one fine-line language (thin strokes, currentColor) so it sits quietly on the warm page.
// The mark is a compass star with a long northern ray; the illustration is a small constellation that grows with the balance.
const star = (cx: number, cy: number, r: number, tall = 1.9) => `M${cx} ${cy - r * tall}L${cx + r * 0.2} ${cy - r * 0.2}L${cx + r} ${cy}L${cx + r * 0.2} ${cy + r * 0.2}L${cx} ${cy + r}L${cx - r * 0.2} ${cy + r * 0.2}L${cx - r} ${cy}L${cx - r * 0.2} ${cy - r * 0.2}Z`;

/** Small mark for buttons, rows and tabs. */
export function StarMark({ size = 18, className }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true"><path d={star(12, 13, 7.5)} /><circle cx="12" cy="13" r="1.1" fill="currentColor" stroke="none" /></svg>;
}

/** Larger illustration: a horizon arc, a bright North Star, and fainter stars that light up as the balance grows. */
export function StarSky({ level = 0, className }: { level?: 0 | 1 | 2 | 3; className?: string }) {
  const dots: [number, number, number][] = [[34, 70, 4], [62, 48, 3], [150, 62, 4.5], [176, 38, 3]];
  return (
    <svg className={className} viewBox="0 0 210 130" fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round" role="img" aria-label="A night sky with the North Star">
      <path d="M8 118Q105 74 202 118" opacity=".45" />
      <path d="M26 118Q105 88 184 118" opacity=".25" />
      <path d="M105 14V118" strokeDasharray="1 5" opacity=".4" />
      <path d={star(105, 54, 17)} strokeWidth="1.3" />
      <circle cx="105" cy="54" r="2.2" fill="currentColor" stroke="none" />
      <circle cx="105" cy="54" r="28" opacity=".22" />
      {dots.map(([x, y, r], i) => i < level + 1 && level > 0 && <g key={i} opacity={0.9 - i * 0.12}><path d={star(x, y, r, 1.5)} /></g>)}
      {level > 0 && <path d={["M34 70", "L62 48", "L105 54", "L150 62"].slice(0, level + 1).join("")} opacity=".35" strokeDasharray="2 4" />}
      <text x="105" y="127" textAnchor="middle" fontSize="7" letterSpacing="2.5" fill="currentColor" stroke="none" opacity=".6">22° NORTH</text>
    </svg>
  );
}
