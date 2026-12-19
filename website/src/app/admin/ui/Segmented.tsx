"use client";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type Seg = { key: string; label: string; badge?: number };
/** A row of sibling screens or views of the same task (All orders / Pack list / Returns). Keyboard: arrow keys move, Enter selects. Scrolls sideways on phones instead of wrapping.
 *  Use it only for the same task family; anything else belongs in the sidebar. `badge` shows a waiting count with text, not just a dot. */
export function Segmented({ items, value, onChange, label }: { items: Seg[]; value: string; onChange: (key: string) => void; label?: string }) {
  return (
    <Tabs value={value} onValueChange={onChange} className="adx-seg">
      <TabsList aria-label={label ?? "Sections"}>
        {items.map((i) => <TabsTrigger key={i.key} value={i.key}>{i.label}{!!i.badge && i.badge > 0 && <span className="adx-seg-n" aria-label={`${i.badge} waiting`}>{i.badge}</span>}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  );
}
