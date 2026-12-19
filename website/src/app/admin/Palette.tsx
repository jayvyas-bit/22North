"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Api } from "./AdminViews";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

type Item = { key: string; label: string; hint?: string; run: () => void };

/** Cmd-K: jump to any page, or search orders by id, name, email, phone or pincode. */
export default function Palette({ api, tabs, onClose, goTab, openOrders }: { api: Api; tabs: [string, string][]; onClose: () => void; goTab: (t: string) => void; openOrders: (q: string) => void }) {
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
  const items = useMemo<Item[]>(() => {
    const t = q.trim().toLowerCase();
    const pages = tabs.filter(([, l]) => !t || l.toLowerCase().includes(t)).map(([k, l]) => ({ key: "p" + k, label: l, hint: "Page", run: () => goTab(k) }));
    const os = orders.map((o) => ({ key: "o" + o.id, label: `${o.id}${o.name ? " · " + o.name : ""}`, hint: o.status ?? "Order", run: () => openOrders(o.id) }));
    const all = t ? [{ key: "s", label: `Search orders for “${q.trim()}”`, hint: "Orders", run: () => openOrders(q.trim()) }, ...os, ...pages] : pages;
    return all;
  }, [q, tabs, orders, goTab, openOrders]);
  const orderItems = items.filter((i) => i.key[0] !== "p"), pageItems = items.filter((i) => i.key[0] === "p");
  return (
    <CommandDialog open onOpenChange={(v) => !v && onClose()} title="Search and jump" description="Jump to a page or find an order">
      <Command shouldFilter={false} className="adm">
        <CommandInput aria-label="Search pages and orders" placeholder="Type a page, order id, name, email, phone or pincode" value={q} onValueChange={setQ} />
        <CommandList>
          <CommandEmpty>Nothing found</CommandEmpty>
          {orderItems.length > 0 && <CommandGroup heading="Orders">{orderItems.map((it) => <CommandItem key={it.key} value={it.key} onSelect={it.run}><span>{it.label}</span><span className="ml-auto text-xs text-muted-foreground">{it.hint}</span></CommandItem>)}</CommandGroup>}
          {pageItems.length > 0 && <CommandGroup heading="Pages">{pageItems.map((it) => <CommandItem key={it.key} value={it.key} onSelect={it.run}>{it.label}</CommandItem>)}</CommandGroup>}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
