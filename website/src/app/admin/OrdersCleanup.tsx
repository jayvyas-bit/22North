"use client";
// Owner-only: erase the leftovers (abandoned checkouts, cancelled orders) that have no money, shipment or invoice behind them.
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Api } from "./AdminViews";

type Say = (t: string, bad?: boolean) => void;

export default function OrdersCleanup({ api, say, reload, tick }: { api: Api; say: Say; reload: () => void; tick: number }) {
  const [n, setN] = useState<number | null>(null), [open, setOpen] = useState(false), [word, setWord] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { api("/api/admin/orders?view=purgeable").then((r) => setN(r.ok ? r.data.count : null)); }, [api, tick]);
  if (!n) return null;
  async function go() {
    setBusy(true);
    const r = await api("/api/admin/orders", { method: "DELETE", body: JSON.stringify({ confirm: "DELETE" }) });
    setBusy(false);
    if (!r.ok) return say(r.data?.message ?? "Could not clean up. Nothing was changed.", true);
    say(`Erased ${r.data.deleted} order${r.data.deleted === 1 ? "" : "s"}.`);
    setOpen(false); setWord(""); reload();
  }
  return <div className="adx-results" role="region" aria-label="Clean up orders">
    <div className="adx-results-h">
      <b>{n} leftover order{n === 1 ? "" : "s"} can be cleaned up</b>
      {!open && <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Clean up…</Button>}
    </div>
    {open && <div>
      <p>This permanently erases unpaid and cancelled orders that are over an hour old and have no payment, refund, shipment or invoice. Paid, shipped and invoiced orders are never touched. This cannot be undone.</p>
      <p><label>Type <b>DELETE</b> to confirm <input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" /></label></p>
      <Button disabled={word !== "DELETE" || busy} onClick={go}>{busy ? "Erasing…" : `Erase ${n} order${n === 1 ? "" : "s"}`}</Button>{" "}
      <Button variant="ghost" disabled={busy} onClick={() => { setOpen(false); setWord(""); }}>Cancel</Button>
    </div>}
  </div>;
}
