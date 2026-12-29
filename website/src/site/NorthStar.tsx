// Rewards artwork, drawn from the 22° North symbol: a sun rising over the horizon.
// StarMark is the small symbol for buttons, rows and tabs; StarSky is the larger scene whose rays appear as the balance grows.
// (The file and component names are historical. The programme is called Rays, see stars-rule.ts.)
const ARC = "M54.2449 19.2673C44.7239 11.1493 31.2942 11.3999 22.0487 19.6681C17.4887 23.8524 14.5321 29.4397 13.6051 35.7286H0C0.676495 26.7839 4.33458 18.5657 10.3729 12.0513C21.2219 0.350444 38.3347 -3.23247 53.0172 3.08149C66.0209 8.9695 74.9657 21.422 76.0431 35.7537H63.0894C62.1874 29.3145 59.1557 23.6018 54.2699 19.3174L54.2449 19.2673Z";
const BOWL = "M66.1943 64.2417L63.9393 66.4716C50.5597 79.1496 30.2899 80.3272 15.5073 69.1776C8.26627 63.7155 2.77915 55.798 0.724609 46.3772H75.3896C74.0116 53.092 70.7544 59.0803 66.1692 64.2166L66.1943 64.2417Z";

/** The 22° North symbol. Takes its colour from the text colour; the brand's vermilion is set where it is used. */
export function StarMark({ size = 18, className }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 77 77" fill="currentColor" aria-hidden="true"><path d={ARC} /><path d={BOWL} /></svg>;
}

/** Larger scene: the symbol on a horizon, with fine rays that appear as the balance grows. */
export function StarSky({ level = 0, className }: { level?: 0 | 1 | 2 | 3; className?: string }) {
  const rays = [-60, -30, 0, 30, 60].map((deg, i) => ({ deg, on: i === 2 ? level > 0 : i === 1 || i === 3 ? level > 1 : level > 2 }));
  return (
    <svg className={className} viewBox="0 0 210 130" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" role="img" aria-label="The 22 North sun rising over the horizon">
      <path d="M8 112H202" opacity=".45" />
      <path d="M40 120H170" opacity=".25" />
      {rays.map((r) => r.on && <path key={r.deg} d="M105 28V14" transform={`rotate(${r.deg} 105 88)`} opacity=".6" />)}
      <g transform="translate(75 58) scale(.78)" fill="currentColor" stroke="none"><path d={ARC} transform="translate(0 -14)" /><path d={BOWL} transform="translate(0 -14)" /></g>
      <text x="105" y="127" textAnchor="middle" fontSize="10" letterSpacing="2.5" fill="currentColor" stroke="none" opacity=".75">22° NORTH</text>
    </svg>
  );
}
