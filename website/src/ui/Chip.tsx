import type { ButtonHTMLAttributes } from "react";
import "../site/page.css";
import "./tokens.css";

export type ChipProps = { selected?: boolean } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "aria-pressed">;

/**
 * A toggle chip for choosing one answer among a few (when to light it, how it should feel). Selected state is exposed as aria-pressed.
 * Not for navigation (use a link) and not for status (use Message).
 * The canvas for this component is at tempo/designs/design-system/surfaces/index.canvas.tsx.
 * If you adjust this component in any way, ensure the canvas and its asset declaration stay consistent.
 */
export function Chip({ selected = false, children, ...rest }: ChipProps) {
  return <button type="button" {...rest} className="cx-chip" aria-pressed={selected}>{children}</button>;
}
