"use client";
import { useNav } from "./navctx";
// An ordinary link that uses the page shutter when the app shell provides one.
export default function Link({ to, label, className, children }: { to: string; label?: string; className?: string; children: React.ReactNode }) {
  const nav = useNav();
  return <a href={to} className={className} onClick={nav ? (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); nav.go(label ?? to.replace(/^\//, "").split("?")[0] ?? "", to); } : undefined}>{children}</a>;
}
