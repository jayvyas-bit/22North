import type { ReactNode } from "react";
import "../site/page.css";
import "./tokens.css";

export type MessageProps = { tone?: "info" | "error"; children: ReactNode };

/**
 * Inline notice. `info` is a warm tinted note; `error` is the clay-red failure notice and is announced to screen readers.
 * Not a toast: it stays in the flow of the page.
 * The canvas for this component is at tempo/designs/design-system/surfaces/index.canvas.tsx.
 * If you adjust this component in any way, ensure the canvas and its asset declaration stay consistent.
 */
export function Message({ tone = "info", children }: MessageProps) {
  return <p className={`cx-msg${tone === "error" ? " cx-bad" : ""}`} role={tone === "error" ? "alert" : undefined}>{children}</p>;
}
