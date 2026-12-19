"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Api } from "./AdminViews";

type Item = { key: string; label: string; hint?: string; run: () => void };

/** Cmd-K: jump to any page, or search orders by id, name, email, phone or pincode. */
export default function Palette({ api, tabs, onClose, goTab, openOrders }: { api: Api; tabs: [string, string][]; onClose: () => void; goTab: (t: string) => void; openOrders: (q: string) => void }) {
  const [q, setQ] = useState(""), [sel, setSel] = useState(0), [orders, setOrders] = useState<{ id: string; name?: string; status?: string }[]>([]);
  const seq = useRef(0), inp = useRef<HTMLInputElement>(null);
  useEffect(() => { inp.current?.focus(); }, []);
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
  useEffect(() => setSel(0), [q]);
  function key(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); items[sel]?.run(); }
  }
  return (
    <div className="ad-palbg" onMouseDown={onClose}>
      <div className="ad-pal" role="dialog" aria-label="Search and jump" onMouseDown={(e) => e.stopPropagation()} onKeyDown={key}>
        <input ref={inp} className="ad-in" placeholder="Type a page, order id, name, email, phone or pincode" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <ul>{items.map((it, i) => <li key={it.key}><button className={i === sel ? "on" : ""} onMouseEnter={() => setSel(i)} onClick={it.run}><span>{it.label}</span><small>{it.hint}</small></button></li>)}{!items.length && <li className="ad-empty">Nothing found</li>}</ul>
      </div>
    </div>
  );
}
