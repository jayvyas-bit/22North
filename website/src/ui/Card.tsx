import type { ReactNode } from "react";
import "../site/page.css";
import "./tokens.css";

export type CardProps = { title: string; children?: ReactNode; href?: string };

/**
 * A bordered content card with a display-font title. With `href` the whole card is one link.
 * The canvas for this component is at tempo/designs/design-system/surfaces/index.canvas.tsx.
 * If you adjust this component in any way, ensure the canvas and its asset declaration stay consistent.
 */
export function Card({ title, children, href }: CardProps) {
  const body = <><h3>{title}</h3>{children && <p>{children}</p>}</>;
  return href ? <a className="cx-card" href={href}>{body}</a> : <div className="cx-card">{body}</div>;
}
