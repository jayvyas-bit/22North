import type { ReactNode } from "react";

/** One number with its name. `delta` is a short comparison such as "up 12% on the month before" (pass `up` so the arrow and colour agree; the words carry the meaning, never colour alone).
 *  `loading` renders a placeholder of the same size so nothing jumps when data arrives. */
export function StatCard({ label, value, delta, up, hint, loading }: { label: string; value: ReactNode; delta?: string; up?: boolean; hint?: string; loading?: boolean }) {
  return (
    <div className="adx-stat" aria-busy={loading || undefined}>
      <span className="adx-stat-label">{label}</span>
      {loading ? <span className="adx-sk adx-stat-skv" /> : <b className="adx-stat-value">{value}</b>}
      <span className={"adx-stat-sub" + (delta ? (up ? " up" : " down") : "")}>{loading ? " " : delta ? `${up ? "▲" : "▼"} ${delta}` : hint ?? " "}</span>
    </div>
  );
}
