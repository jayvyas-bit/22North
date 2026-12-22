"use client";
import { useEffect, useState } from "react";
import { MessageSquareText, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Api } from "./AdminViews";
import { ConfirmButton, EmptyState, FilterBar, InlineStatus, SkeletonRows, StatusPill, type Tone } from "./ui";

type Say = (t: string, bad?: boolean) => void;
type Rv = { id: number; product_slug: string; order_id: string; name: string; rating: number; body: string; status: "pending" | "approved" | "rejected"; created_at: string; photos?: string[] };
const when = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const LAB: Record<Rv["status"], { tone: Tone; text: string }> = { pending: { tone: "warn", text: "Waiting for your OK" }, approved: { tone: "ok", text: "Showing on the site" }, rejected: { tone: "neutral", text: "Hidden" } };

export default function Reviews({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<Rv[] | null>(null), [failed, setFailed] = useState(false), [only, setOnly] = useState("pending"), [q, setQ] = useState(""), [busy, setBusy] = useState<number | null>(null), [first, setFirst] = useState(true);
  const load = () => api("/api/admin/reviews").then((r) => (r.ok ? (setRows(r.data.reviews), setFailed(false)) : setFailed(true)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Open on "Waiting" when something needs a decision, otherwise on everything.
  useEffect(() => { if (rows && first) { setFirst(false); if (!rows.some((r) => r.status === "pending")) setOnly("all"); } }, [rows, first]);
  async function set(id: number, status: Rv["status"]) { setBusy(id); const r = await api("/api/admin/reviews", { method: "PATCH", body: JSON.stringify({ id, status }) }); say(r.ok ? (status === "approved" ? "Review is showing on the site." : "Review is hidden from the site.") : "Could not update. Try again.", !r.ok); await load(); setBusy(null); }
  async function del(id: number) { setBusy(id); const r = await api("/api/admin/reviews", { method: "DELETE", body: JSON.stringify({ id }) }); say(r.ok ? "Review deleted." : "Could not delete. Try again.", !r.ok); await load(); setBusy(null); }

  if (!rows) return failed ? <EmptyState icon={MessageSquareText} title="Reviews did not load" hint="Check your connection, then try again." action={<Button onClick={() => { setFailed(false); load(); }}>Try again</Button>} /> : <div aria-busy="true" aria-label="Loading reviews"><SkeletonRows rows={4} cols={2} /></div>;
  const n = (s: Rv["status"]) => rows.filter((r) => r.status === s).length;
  const shown = rows.filter((r) => (only === "all" || r.status === only) && (!q.trim() || `${r.name} ${r.body} ${r.product_slug} ${r.order_id}`.toLowerCase().includes(q.trim().toLowerCase())));
  return <div className="adp-list">
    <FilterBar search={{ value: q, onChange: setQ, placeholder: "Search reviews", label: "Search reviews" }}
      chips={[{ key: "pending", label: "Waiting", count: n("pending") }, { key: "approved", label: "Showing", count: n("approved") }, { key: "rejected", label: "Hidden", count: n("rejected") }, { key: "all", label: "All", count: rows.length }]} active={only} onChip={setOnly} />
    {n("pending") > 0 && only !== "pending" && <InlineStatus tone="warn">{n("pending")} {n("pending") === 1 ? "review is" : "reviews are"} waiting for your OK</InlineStatus>}
    {rows.length === 0 ? <EmptyState icon={MessageSquareText} title="No reviews yet" hint="Buyers get a review link in the email sent when their order is marked delivered. Only reviews you approve show on the site." />
      : shown.length === 0 ? <EmptyState icon={MessageSquareText} title={only === "pending" && !q.trim() ? "Nothing is waiting for you" : "No reviews match"} hint={only === "pending" && !q.trim() ? "New reviews appear here for you to approve." : "Try a different search or filter."} action={<Button variant="outline" onClick={() => { setOnly("all"); setQ(""); }}>Show all reviews</Button>} />
        : <ul className="adp-reviews">{shown.map((r) => <li key={r.id} className="adx-block adp-review">
          <div className="adp-review-top"><span className="adp-stars" role="img" aria-label={`${r.rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((s) => <Star key={s} size={16} className={s <= r.rating ? "on" : ""} aria-hidden="true" />)}</span>
            <b>{r.name}</b><StatusPill tone={LAB[r.status].tone}>{LAB[r.status].text}</StatusPill></div>
          <p className="adp-review-body">{r.body}</p>
          {!!r.photos?.length && <div className="adp-review-ph">{r.photos.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Photo from the buyer" /></a>)}</div>}
          <small className="adx-note">{r.product_slug} · order {r.order_id} · {when(r.created_at)}</small>
          <div className="adp-acts">
            {r.status !== "approved" && <Button type="button" disabled={busy === r.id} onClick={() => set(r.id, "approved")}>Show on site</Button>}
            {r.status !== "rejected" && <Button type="button" variant="outline" disabled={busy === r.id} onClick={() => set(r.id, "rejected")}>Hide</Button>}
            <ConfirmButton danger disabled={busy === r.id} message="Delete this review for good? This cannot be undone." onConfirm={() => del(r.id)}>Delete</ConfirmButton>
          </div></li>)}</ul>}
  </div>;
}
