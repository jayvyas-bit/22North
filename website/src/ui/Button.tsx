import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import "./tokens.css";
import "./controls.css";

type Common = { variant?: "primary" | "ghost"; size?: "sm" | "md" | "lg"; block?: boolean; children?: ReactNode; className?: string };
export type ButtonProps = Common & ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children"> | { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">);

/**
 * The one action control. `primary` is the single main action on a surface; `ghost` is every other action.
 * Sizes: sm 44px, md 52px (default), lg 60px. `block` fills the row. Colours follow --navy/--bg, so night mode and per-scent themes recolour it.
 * Pass `href` for navigation (renders an anchor), otherwise it is a real button.
 * The canvas for this component is at tempo/designs/design-system/actions/index.canvas.tsx.
 * If you adjust this component in any way, ensure the canvas and its asset declaration stay consistent.
 */
export function Button({ variant = "primary", size = "md", block, className, children, ...rest }: ButtonProps) {
  const cls = `cx-btn${size !== "md" ? ` cx-btn--${size}` : ""}${block ? " cx-btn--block" : ""}${variant === "ghost" ? " ghost" : ""}${className ? " " + className : ""}`;
  if ("href" in rest && rest.href !== undefined) return <a {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)} className={cls}>{children}</a>;
  return <button type="button" {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)} className={cls}>{children}</button>;
}
