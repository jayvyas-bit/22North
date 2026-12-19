import { CircleAlert, CircleCheck, Info, Circle, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export type Tone = "ok" | "warn" | "bad" | "info" | "neutral";
const ICON = { ok: CircleCheck, warn: TriangleAlert, bad: CircleAlert, info: Info, neutral: Circle } as const;

/** A small status label. Always an icon AND words, so it never relies on colour alone. Use for order status, stock, payment, anything a row can be "in".
 *  Pick the tone by meaning: ok = done/healthy, warn = needs a look, bad = failed/blocked, info = in progress, neutral = nothing special. */
export function StatusPill({ tone = "neutral", children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  const I = ICON[tone];
  return <span className={"adx-pill " + tone} title={title}><I size={13} strokeWidth={2} aria-hidden="true" />{children}</span>;
}

/** A sentence-sized status line with an optional second line of detail, for panels and forms ("Email is connected", "Payments are not set up yet"). */
export function InlineStatus({ tone = "neutral", children, detail }: { tone?: Tone; children: ReactNode; detail?: ReactNode }) {
  const I = ICON[tone];
  return (
    <div className={"adx-istat " + tone} role={tone === "bad" ? "alert" : "status"}>
      <I size={18} strokeWidth={1.8} aria-hidden="true" />
      <div><b>{children}</b>{detail && <p>{detail}</p>}</div>
    </div>
  );
}
