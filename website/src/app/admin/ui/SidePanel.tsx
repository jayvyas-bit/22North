"use client";
import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** A slide-in panel for looking at or editing ONE thing (an order, a product) without leaving the list.
 *  Layout: a fixed header (title, subtitle, optional `status` pill), a scrolling body, and a sticky footer for the primary action bar, so Save never scrolls away.
 *  `footer` is where the buttons go: the main action first, secondary after, destructive last. `wide` gives a 640px panel for forms. */
export function SidePanel({ open, onOpenChange, title, subtitle, status, footer, wide, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; subtitle?: string; status?: ReactNode; footer?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className={"adx-panel " + (wide ? "sm:max-w-2xl" : "sm:max-w-xl")} aria-describedby={undefined}>
        <div className="adx-panel-head">
          <div className="adx-panel-titles"><SheetTitle>{title}</SheetTitle>{subtitle ? <SheetDescription>{subtitle}</SheetDescription> : <SheetDescription className="sr-only">{title}</SheetDescription>}</div>
          {status && <div className="adx-panel-status">{status}</div>}
        </div>
        <div className="adx-panel-body">{children}</div>
        {footer && <div className="adx-panel-foot">{footer}</div>}
      </SheetContent>
    </Sheet>
  );
}
