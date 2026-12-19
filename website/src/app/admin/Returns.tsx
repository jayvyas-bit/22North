"use client";
import { plainError } from "./plain";
import { useCallback, useEffect, useState } from "react";
import type { Api } from "./AdminViews";

type Item = { id: number; orderId: string; email: string; kind: string; reason: string; details: string; status: string; note: string; createdAt: string };
const REASON: Record<string, string> = { damaged: "Damaged or broken", wrong_item: "Not what was ordered", defective: "Defective", other: "Something else" };

export default function Returns({ api, say }: { api: Api; say: (t: string, bad?: boolean) => void }) {
  const [items, setItems] = useState<Item[] | null>(null), [notes, setNotes] = useState<Record<number, string>>({}), [pending, setPending] = useState<number | null>(null);
  const load = useCallback(() => { api("/api/admin/returns").then((r) => { if (r.ok) { setItems(r.data.items); setNotes(Object.fromEntries(r.data.items.map((i: Item) => [i.id, i.note]))); } else say("Could not load returns.", true); }); }, [api, say]);
  useEffect(load, [load]);
  async function set(i: Item, status: string) {
    if (pending !== null) return;
    if (status === "rejected" && !window.confirm(`Reject R-${String(i.id).padStart(4, "0")}? ${i.email} will be emailed${(notes[i.id] ?? "").trim() ? " with your note" : " without a note"}.`)) return;
    setPending(i.id);
    const r = await api("/api/admin/returns", { method: "PATCH", body: JSON.stringify({ id: i.id, status, note: notes[i.id] ?? "" }) });
    setPending(null);
    if (r.ok) { say(r.data?.warning ? `R-${String(i.id).padStart(4, "0")} is ${status}. ${r.data.warning}` : `R-${String(i.id).padStart(4, "0")} is ${status}.`, !!r.data?.warning); load(); } else { say(plainError(r, "Could not save that."), true); if (r.status === 409) load(); }
  }
  if (!items) return <p role="status" aria-busy="true">Loading…</p>;
  if (!items.length) return <p>No return requests yet. Customers start them at /returns/request.</p>;
  return <div>{items.map((i) => <div className="ad-panel" key={i.id} style={{ marginBottom: 12 }}>
    <h3>R-{String(i.id).padStart(4, "0")}, order {i.orderId} ({i.status})</h3>
    <p>{i.email}. Wants {i.kind === "refund" ? "a refund" : "a replacement"}. {REASON[i.reason] ?? i.reason}. {new Date(i.createdAt).toLocaleDateString("en-IN")}</p>
    <p style={{ whiteSpace: "pre-wrap" }}>{i.details}</p>
    <label className="ad-lab" htmlFor={`rn-${i.id}`}>Note to the customer (sent when you approve or reject)</label>
    <input id={`rn-${i.id}`} className="ad-in" maxLength={1000} value={notes[i.id] ?? ""} onChange={(e) => setNotes({ ...notes, [i.id]: e.target.value })} />
    <div className="ad-tools" style={{ marginTop: 8 }}>
      {i.status === "requested" && <><button className="ad-btn pri" disabled={pending !== null} onClick={() => set(i, "approved")}>Approve</button><button className="ad-btn bad" disabled={pending !== null} onClick={() => set(i, "rejected")}>Reject</button></>}
      {i.status === "approved" && <button className="ad-btn pri" disabled={pending !== null} onClick={() => set(i, "completed")}>Mark done</button>}
      {i.status !== "requested" && <button className="ad-btn" disabled={pending !== null} onClick={() => set(i, "requested")}>Reopen</button>}
    </div>
    {i.status === "approved" && i.kind === "refund" && <p style={{ color: "var(--ad-mute)", fontSize: 13 }}>To refund the money, open the order in Orders and use Refund.</p>}
  </div>)}</div>;
}
