"use client";
import type { ReactNode } from "react";
import Navbar from "./Navbar";
import { usePersistedLines } from "./cart";
import { useLights, NIGHT_PAGE } from "./lights";
import { useShell } from "../app/Shell";
import "./page.css";

// Navbar + content + footer, for every page that is not the collection or product page.
export default function PageChrome({ children, active = "collections" }: { children: ReactNode; active?: string }) {
  const { width, footer, go } = useShell();
  const [lines] = usePersistedLines(true, []);
  const [lit] = useLights();
  const count = lines.reduce((n, l) => n + l.qty, 0);
  return (
    <div className={`cx${lit ? "" : " cx-night"}`} style={{ width, ...(lit ? {} : NIGHT_PAGE) }}>
      <Navbar style={{ width }} active={active} cartCount={count} onCart={() => go("checkout", "/checkout")} />
      <div className="cx-body">{children}</div>
      {footer}
    </div>
  );
}
