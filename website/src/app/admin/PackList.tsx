"use client";
import { useEffect, useMemo, useState } from "react";
import { PackageCheck, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Api, Order } from "./AdminViews";
import { optionName } from "./Icons";
import { useShop } from "../../site/catalog-context";
import { DataTable, EmptyState, StatusPill, type Col } from "./ui";
import { ageText } from "./orders-model";

const shippable = (o: Order) => !o.trackingRef && ["paid", "placed", "packed"].includes(o.status) && (o.method !== "cod" || !!o.codConfirmed);
type Line = { key: string; name: string; option: string; qty: number };

/** Packing day: everything waiting to be packed, totalled by item and fragrance, with one printable slip per order. */
export default function PackList({ api, tick }: { api: Api; tick: number }) {
  const fnames = useShop().fragrances.map((x) => x.name);
  const [rows, setRows] = useState<Order[] | null>(null), [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      const all: Order[] = [];
      for (let p = 1; p <= 20; p++) {
        const r = await api(`/api/admin/orders?page=${p}&status=ship&q=`);
        if (!r.ok) { if (live) setErr(true); return; }
        all.push(...r.data.orders);
        if (p >= r.data.pages) break;
      }
      if (live) { setRows(all.filter(shippable).reverse()); setErr(false); } // oldest first: pack in the order people paid
    })();
    return () => { live = false; };
  }, [api, tick]);

  const totals = useMemo<Line[]>(() => {
    const m = new Map<string, Line>();
    for (const o of rows ?? []) for (const l of o.lines) { const opt = optionName(l.option, fnames), k = l.name + "|" + opt; const e = m.get(k); if (e) e.qty += l.qty; else m.set(k, { key: k, name: l.name, option: opt, qty: l.qty }); }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name) || a.option.localeCompare(b.option));
  }, [rows, fnames]);

  if (err) return <EmptyState icon={PackageCheck} title="Could not load the pack list." hint="Check your connection, then press Refresh at the top." />;
  if (!rows) return <DataTable columns={[]} rows={[]} rowKey={() => ""} loading />;
  if (!rows.length) return <EmptyState icon={PackageCheck} title="Nothing to pack. You're caught up." hint="Paid orders and confirmed cash on delivery orders appear here until a shipment is booked." />;
  const items = totals.reduce((a, t) => a + t.qty, 0);
  const cols: Col<Line>[] = [
    { key: "n", header: "Item", primary: true, render: (t) => t.name },
    { key: "o", header: "Fragrance or option", render: (t) => t.option || "–" },
    { key: "q", header: "Quantity", num: true, render: (t) => <b>{t.qty}</b> },
  ];
  return <div className="adx-orders">
    <div className="adx-pack-bar ad-noprint">
      <p><b>{rows.length}</b> order{rows.length > 1 ? "s" : ""} to pack, <b>{items}</b> item{items > 1 ? "s" : ""} in all. Oldest first.</p>
      <Button size="lg" onClick={() => window.print()}><Printer size={16} aria-hidden="true" />Print list and slips</Button>
    </div>
    <section aria-label="Pick list"><h2 className="adx-h2">Pick list</h2><DataTable columns={cols} rows={totals} rowKey={(t) => t.key} mobileCards /></section>
    <section aria-label="Slips"><h2 className="adx-h2">One slip per order</h2>
      <div className="ad-slips">{rows.map((o) => <article key={o.id} className="adx-slipcard ad-slip">
        <header><b>{o.id}</b>{o.method === "cod" && <StatusPill tone="warn">Cash on delivery</StatusPill>}</header>
        <p className="adx-sub">{o.name || o.email} · {[o.city, o.pincode].filter(Boolean).join(" ")} · {ageText(o.createdAt)}</p>
        <ul>{o.lines.map((l, i) => <li key={i}><b>{l.qty} ×</b> {l.name}{optionName(l.option, fnames) ? `, ${optionName(l.option, fnames)}` : ""}</li>)}</ul>
        {o.note && <p className="ad-slipnote">Note: {o.note}</p>}
      </article>)}</div></section>
  </div>;
}
