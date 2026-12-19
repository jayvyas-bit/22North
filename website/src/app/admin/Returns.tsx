"use client";
import { useCallback, useEffect, useState } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Api } from "./AdminViews";
import { plainError } from "./plain";
import { DataTable, EmptyState, Field, FilterBar, SidePanel, StatusPill, useConfirm, type Col, type Tone } from "./ui";

type Item = { id: number; orderId: string; email: string; kind: string; reason: string; details: string; status: string; note: string; createdAt: string };
const REASON: Record<string, string> = { damaged: "Damaged or broken", wrong_item: "Not what was ordered", defective: "Defective", other: "Something else" };
const LABEL: Record<string, string> = { requested: "Waiting for you", approved: "Approved", completed: "Done", rejected: "Rejected" };
const TONE: Record<string, Tone> = { requested: "warn", approved: "info", completed: "ok", rejected: "bad" };
const code = (id: number) => `R-${String(id).padStart(4, "0")}`;
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function Returns({ api, say }: { api: Api; say: (t: string, bad?: boolean) => void }) {
  const [items, setItems] = useState<Item[] | null>(null), [notes, setNotes] = useState<Record<number, string>>({}), [pending, setPending] = useState<number | null>(null), [f, setF] = useState("requested"), [open, setOpen] = useState<number | null>(null), [err, setErr] = useState(false);
  const ask = useConfirm();
  const load = useCallback(() => { api("/api/admin/returns").then((r) => { if (r.ok) { setErr(false); setItems(r.data.items); setNotes(Object.fromEntries(r.data.items.map((i: Item) => [i.id, i.note]))); } else { setErr(true); say("Could not load returns.", true); } }); }, [api, say]);
  useEffect(load, [load]);
  async function set(i: Item, status: string) {
    if (pending !== null) return;
    if (status === "rejected" && !ask(`Reject ${code(i.id)}? ${i.email} will be emailed${(notes[i.id] ?? "").trim() ? " with your note" : " without a note"}.`)) return;
    if (status === "approved" && !ask(`Approve ${code(i.id)}? ${i.email} will be emailed${(notes[i.id] ?? "").trim() ? " with your note" : ""}.`)) return;
    setPending(i.id);
    const r = await api("/api/admin/returns", { method: "PATCH", body: JSON.stringify({ id: i.id, status, note: notes[i.id] ?? "" }) });
    setPending(null);
    const next = status === "approved" ? (i.kind === "refund" ? "Next: refund the money from the order." : "Next: send the replacement, then mark it done.") : status === "completed" ? "Nothing more to do." : "";
    if (r.ok) { const m = `${code(i.id)} is ${(LABEL[status] ?? status).toLowerCase()}. ${next}`.trim(); say(r.data?.warning ? `${m} ${r.data.warning}` : m, !!r.data?.warning); load(); } else { say(plainError(r, "Could not save that."), true); if (r.status === 409) load(); }
  }
  const n = (s: string) => (items ?? []).filter((i) => i.status === s).length;
  const shown = (items ?? []).filter((i) => f === "all" || i.status === f), cur = items?.find((i) => i.id === open) ?? null;
  const cols: Col<Item>[] = [
    { key: "id", header: "Return", primary: true, render: (i) => <><b>{code(i.id)}</b><small className="adx-sub">Order {i.orderId}</small></> },
    { key: "st", header: "Status", render: (i) => <StatusPill tone={TONE[i.status] ?? "neutral"}>{LABEL[i.status] ?? i.status}</StatusPill> },
    { key: "who", header: "Customer", render: (i) => <span className="adx-brk">{i.email}</span> },
    { key: "want", header: "Wants", render: (i) => <>{i.kind === "refund" ? "A refund" : "A replacement"}<small className="adx-sub">{REASON[i.reason] ?? i.reason}</small></> },
    { key: "d", header: "Asked on", render: (i) => day(i.createdAt) },
  ];
  const hint = <p className="adx-hint">Customers ask for a return from the Returns page on your shop. Approving or rejecting emails them.</p>;
  return <div className="adx-orders">
    {hint}
    <FilterBar chips={[{ key: "requested", label: "Waiting for you", count: n("requested") }, { key: "approved", label: "Approved", count: n("approved") }, { key: "completed", label: "Done", count: n("completed") }, { key: "rejected", label: "Rejected", count: n("rejected") }, { key: "all", label: "All", count: items?.length ?? 0 }]} active={f} onChip={setF} />
    <DataTable columns={cols} rows={shown} rowKey={(i) => String(i.id)} onRowClick={(i) => setOpen(i.id)} rowLabel={(i) => `Open return ${code(i.id)}`} loading={!items && !err} mobileCards
      empty={err ? <EmptyState icon={Undo2} title="Could not load returns." hint="Check your connection, then press Refresh at the top." /> : <EmptyState icon={Undo2} title={!items?.length ? "No return requests yet." : f === "requested" ? "Nothing waiting for you." : "Nothing here."} hint={!items?.length ? "When a customer asks to send something back, it shows up here." : "Pick another filter to see the rest."} />} />
    {cur && <SidePanel open onOpenChange={(v) => !v && setOpen(null)} title={code(cur.id)} subtitle={`Order ${cur.orderId} · ${day(cur.createdAt)}`} status={<span className="adm"><StatusPill tone={TONE[cur.status] ?? "neutral"}>{LABEL[cur.status] ?? cur.status}</StatusPill></span>}
      footer={<div className="adm adx-ord-foot">
        {cur.status === "requested" && <><Button size="lg" className="adx-primary" disabled={pending !== null} onClick={() => set(cur, "approved")}>Approve</Button><Button size="lg" variant="outline" className="adx-danger" disabled={pending !== null} onClick={() => set(cur, "rejected")}>Reject</Button></>}
        {cur.status === "approved" && <Button size="lg" className="adx-primary" disabled={pending !== null} onClick={() => set(cur, "completed")}>Mark done</Button>}
        {cur.status !== "requested" && <Button size="lg" variant="outline" disabled={pending !== null} onClick={() => set(cur, "requested")}>Reopen</Button>}
      </div>}>
      <div className="adm ad adx-ord">
        <section className="adx-ord-sec" style={{ borderTop: 0, marginTop: 0, paddingTop: 0 }}><h3>What the customer says</h3>
          <p className="adx-addr"><b>{cur.email}</b> wants {cur.kind === "refund" ? "a refund" : "a replacement"}. Reason: {REASON[cur.reason] ?? cur.reason}.</p>
          {cur.details && <p className="adx-addr" style={{ whiteSpace: "pre-wrap" }}>{cur.details}</p>}</section>
        <section className="adx-ord-sec"><Field label="Note to the customer" hint="Sent with the email when you approve or reject. Optional."><textarea className="ad-in" rows={3} maxLength={1000} value={notes[cur.id] ?? ""} onChange={(e) => setNotes({ ...notes, [cur.id]: e.target.value })} /></Field></section>
        {cur.status === "approved" && cur.kind === "refund" && <p className="adx-hint">To send the money back, open the order in Orders and use More, then Refund.</p>}
      </div>
    </SidePanel>}
  </div>;
}
