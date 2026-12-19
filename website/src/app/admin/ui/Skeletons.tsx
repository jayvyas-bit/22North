/** Placeholders shaped like what they stand in for, with fixed heights so content arriving causes no layout shift. Honour reduced-motion via CSS. */
export const SkeletonBar = ({ w = "100%", h = 14 }: { w?: number | string; h?: number }) => <span className="adx-sk" style={{ width: w, height: h, display: "block" }} />;

/** n rows of a list or table body. */
export function SkeletonRows({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="adx-skrows" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, r) => <div className="adx-skrow" key={r} style={{ gridTemplateColumns: `1.6fr repeat(${cols - 1}, 1fr)` }}>{Array.from({ length: cols }, (_, c) => <SkeletonBar key={c} w={c === 0 ? "70%" : "55%"} />)}</div>)}
    </div>
  );
}

/** A row of stat cards. */
export function SkeletonStats({ n = 3 }: { n?: number }) {
  return <div className="adx-stats" aria-busy="true" aria-label="Loading">{Array.from({ length: n }, (_, i) => <div className="adx-stat" key={i}><SkeletonBar w={80} h={12} /><SkeletonBar w={110} h={26} /><SkeletonBar w={90} h={12} /></div>)}</div>;
}
