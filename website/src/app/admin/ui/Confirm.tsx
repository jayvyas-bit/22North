"use client";
import { useCallback, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** The project's confirm pattern is the browser's own confirm box (window.confirm): it works on every phone, blocks double-taps, and cannot be missed.
 *  `useConfirm()` returns `ask(message)`; call it right before the risky action: `if (!ask("Delete this coupon?")) return;`.
 *  Write the message as a question that names the thing and the consequence ("Refund Rs 1,200 to Asha? This cannot be undone."). */
export function useConfirm() {
  return useCallback((message: string) => (typeof window === "undefined" ? false : window.confirm(message)), []);
}

/** A button that asks first. `message` is the question; `onConfirm` runs only on OK. `danger` styles it as destructive. */
export function ConfirmButton({ message, onConfirm, children, danger, disabled, size = "default", variant = "outline" }: { message: string; onConfirm: () => void; children: ReactNode; danger?: boolean; disabled?: boolean; size?: "default" | "sm"; variant?: "default" | "outline" | "ghost" }) {
  const ask = useConfirm();
  return <Button type="button" size={size} variant={danger ? "outline" : variant} className={danger ? "adx-danger" : undefined} disabled={disabled} onClick={() => { if (ask(message)) onConfirm(); }}>{children}</Button>;
}
