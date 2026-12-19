"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Api } from "./AdminViews";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { META, TAB_ORDER, isMore, matchScore, sectionOf, type Tab } from "./nav";
import { Plus, CornerDownLeft } from "lucide-react";

type Opts = { q?: string; filter?: string };
type Item = { key: string; label: string; hint?: string; run: () => void; add?: boolean };

/** Cmd-K (or "/"): quick actions, every screen by its plain name or its old name ("RTO" finds Failed deliveries), and a search of orders by id, name, email, phone or pincode. */
export default function Palette({ api, allowed, onClose, goTab }: { api: Api; allowed: (t: string) => boolean; onClose: () => void; goTab: (t: string, o?: Opts) => void }) {
  const [q, setQ] = useState(""), [orders, setOrders] = useState<{ id: string; name?: string; status?: string }[]>([]);
  const seq = useRef(0);
  // Give focus back to whatever opened the palette when it closes
  useEffect(() => { const from = document.activeElement as HTMLElement | null; return () => { setTimeout(() => { if (from && document.contains(from)) from.focus(); }, 0); }; }, []);
  useEffect(() => {
    const term = q.trim(); const n = ++seq.current;
    if (term.length < 2) { setOrders([]); return; }
    const t = setTimeout(() => { api(`/api/admin/orders?page=1&status=&q=${encodeURIComponent(term)}`, { cache: "no-store" }).then((r) => { if (n === seq.current && r.ok) setOrders((r.data?.orders ?? r.data?.items ?? []).slice(0, 5)); }); }, 200);
    return () => clearTimeout(t);
  }, [q, api]);
  const { actions, os, pages } = useMemo(() => {
    const t = q.trim();
    const quick: { tab: Tab; label: string; words: string[] }[] = [{ tab: "manual", label: "New order", words: ["new order", "add order", "create order", "phone order"] }, { tab: "products", label: "Add a product", words: ["add product", "new product", "create product"] }, { tab: "coupons", label: "Create a coupon", words: ["create coupon", "new coupon", "add coupon", "discount code"] }];
    const actions: Item[] = quick.filter((a) => allowed(a.tab) && (!t || a.words.some((w) => w.includes(t.toLowerCase()) || t.toLowerCase().includes(w)))).map((a) => ({ key: "a" + a.tab, label: a.label, hint: "Quick action", add: true, run: () => goTab(a.tab) }));
    const pages: Item[] = TAB_ORDER.filter((k) => allowed(k)).map((k) => ({ k, s: matchScore(k, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || TAB_ORDER.indexOf(a.k) - TAB_ORDER.indexOf(b.k)).map(({ k }) => ({ key: "p" + k, label: META[k].label, hint: isMore(k) ? `More, ${sectionOf(k)?.label}` : sectionOf(k)?.label, run: () => goTab(k) }));
    const os: Item[] = !t ? [] : [{ key: "os", label: `Search orders for “${t}”`, hint: "Orders", run: () => goTab("orders", { q: t }) }, ...orders.map((o) => ({ key: "o" + o.id, label: `${o.id}${o.name ? ", " + o.name : ""}`, hint: o.status ?? "Order", run: () => goTab("orders", { q: o.id }) }))];
    return { actions, os, pages };
  }, [q, allowed, orders, goTab]);
  const row = (it: Item) => <CommandItem key={it.key} value={it.key} onSelect={it.run}>{it.add && <Plus className="size-4" aria-hidden="true" />}<span>{it.label}</span>{it.hint && <span className="ml-auto text-xs text-muted-foreground">{it.hint}</span>}</CommandItem>;
  return (
    <CommandDialog open onOpenChange={(v) => !v && onClose()} title="Search and jump" description="Jump to a screen, start something new, or find an order">
      <Command shouldFilter={false} className="adm">
        <CommandInput aria-label="Search screens and orders" placeholder="Type a screen, an order, a name, email or phone" value={q} onValueChange={setQ} />
        <CommandList>
          <CommandEmpty>Nothing found. Try the old name or an order number.</CommandEmpty>
          {actions.length > 0 && <CommandGroup heading="Quick actions">{actions.map(row)}</CommandGroup>}
          {os.length > 0 && <CommandGroup heading="Orders">{os.map(row)}</CommandGroup>}
          {pages.length > 0 && <CommandGroup heading="Screens">{pages.map(row)}</CommandGroup>}
        </CommandList>
        <div className="adx-palfoot" aria-hidden="true"><span><CornerDownLeft size={12} /> to open</span><span>esc to close</span></div>
      </Command>
    </CommandDialog>
  );
}
