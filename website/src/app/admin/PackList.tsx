"use client";
import { useEffect, useMemo, useState } from "react";
import type { Api, Order } from "./AdminViews";
import { optionName } from "./Icons";
import { useShop } from "../../site/catalog-context";

const shippable = (o: Order) => !o.trackingRef && ["paid", "placed", "packed"].includes(o.status) && (o.method !== "cod" || !!o.codConfirmed);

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

  const totals = useMemo(() => {
    const m = new Map<string, { name: string; option: string; qty: number }>();
    for (const o of rows ?? []) for (const l of o.lines) { const opt = optionName(l.option, fnames), k = l.name + "|" + opt; const e = m.get(k); if (e) e.qty += l.qty; else m.set(k, { name: l.name, option: opt, qty: l.qty }); }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name) || a.option.localeCompare(b.option));
  }, [rows]);

  if (err) return <p className="ad-empty">Could not load orders. Press Refresh to try again.</p>;
  if (!rows) return <p className="ad-empty">Loading…</p>;
  if (!rows.length) return <div className="ad-panel"><p className="ad-caught" style={{ margin: 0 }}>Nothing to pack. Every confirmed order already has a shipment.</p></div>;
  return <>
    <div className="ad-tools ad-noprint"><span><b>{rows.length}</b> order{rows.length > 1 ? "s" : ""} to pack, {totals.reduce((a, t) => a + t.qty, 0)} items</span><button className="ad-btn pri" onClick={() => window.print()}>Print list and slips</button></div>
    <div className="ad-panel"><h3>Pick list</h3>
      <div className="ad-tablewrap"><table><thead><tr><th>Item</th><th>Fragrance / option</th><th style={{ textAlign: "right" }}>Qty</th></tr></thead>
        <tbody>{totals.map((t) => <tr key={t.name + t.option}><td>{t.name}</td><td>{t.option || "–"}</td><td style={{ textAlign: "right" }}><b>{t.qty}</b></td></tr>)}</tbody></table></div></div>
    <div className="ad-slips">{rows.map((o) => <section key={o.id} className="ad-panel ad-slip">
      <h3>{o.id} {o.method === "cod" && <span className="ad-pill warn">COD</span>}</h3>
      <p className="ad-mute" style={{ margin: "0 0 8px" }}>{o.name || o.email} · {[o.city, o.pincode].filter(Boolean).join(" ")}</p>
      <ul>{o.lines.map((l, i) => <li key={i}><b>{l.qty} ×</b> {l.name}{optionName(l.option, fnames) ? `, ${optionName(l.option, fnames)}` : ""}</li>)}</ul>
      {o.note && <p className="ad-slipnote">Note: {o.note}</p>}
    </section>)}</div>
  </>;
}
