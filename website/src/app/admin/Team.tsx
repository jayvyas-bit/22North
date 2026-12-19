"use client";
import { useEffect, useState } from "react";
import { Hint } from "./Icons";
import type { Api } from "./AdminViews";

type Say = (t: string, bad?: boolean) => void;
type Member = { email: string; role: "owner" | "staff"; active: boolean; added_by: string | null; created_at: string };

// Who can open the admin. Separate from shoppers: only people listed here (or in ADMIN_EMAILS) get in, whatever accounts exist.
export default function Team({ api, say, me }: { api: Api; say: Say; me: string }) {
  const [d, setD] = useState<{ fixed: string[]; members: Member[]; canEdit: boolean } | null>(null);
  const [email, setEmail] = useState(""), [role, setRole] = useState<"owner" | "staff">("staff"), [busy, setBusy] = useState(false);
  const load = () => api("/api/admin/team").then((r) => r.ok && setD(r.data));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const r = await api("/api/admin/team", { method: "POST", body: JSON.stringify({ email, role }) });
    setBusy(false);
    if (r.ok) { say(r.data.invited ? "Added. They have an email to set a password." : "Added. They already have an account, so they can sign in now."); setEmail(""); load(); }
    else say(r.data?.error === "already_owner" ? "That person is already an owner." : "Check the email address.", true);
  }
  async function patch(m: Member, body: object, ok: string) { const r = await api("/api/admin/team", { method: "PATCH", body: JSON.stringify({ email: m.email, ...body }) }); say(r.ok ? ok : "Could not update.", !r.ok); load(); }
  async function del(m: Member) { if (!window.confirm(`Remove ${m.email} from the admin?`)) return; const r = await api("/api/admin/team", { method: "DELETE", body: JSON.stringify({ email: m.email }) }); say(r.ok ? "Removed." : "Could not remove.", !r.ok); load(); }
  if (!d) return <p className="ad-empty">Loading…</p>;
  return <div>
    <form className="ad-panel" style={{ marginBottom: 12 }} onSubmit={add}>
      <h3>Add a team member</h3>
      <Hint label="Who can do what">Staff can handle orders, stock, messages, returns and reviews. Owners can do everything, including this page. Shoppers' accounts never get admin access unless you add them here.</Hint>
      <div className="ad-tools"><input className="ad-in" type="email" required placeholder="name@example.com" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select className="ad-in" aria-label="Role" style={{ width: "auto" }} value={role} onChange={(e) => setRole(e.target.value as "owner" | "staff")}><option value="staff">Staff</option><option value="owner">Owner</option></select>
        <button className="ad-btn pri" disabled={busy || !d.canEdit}>{busy ? "Adding…" : "Add"}</button></div>
    </form>
    <div className="ad-panel"><div className="ad-tablewrap"><table><thead><tr><th>Email</th><th>Role</th><th>Status</th><th>Added by</th><th /></tr></thead><tbody>
      {d.fixed.map((e) => <tr key={e}><td>{e}{e === me && " (you)"}</td><td>Owner</td><td><span className="ad-pill ok">Active</span></td><td className="ad-mute">Set in Vercel (ADMIN_EMAILS)</td><td /></tr>)}
      {d.members.map((m) => <tr key={m.email}><td>{m.email}{m.email === me && " (you)"}</td>
        <td>{m.email === me ? (m.role === "owner" ? "Owner" : "Staff") : <select className="ad-in" aria-label={`Role for ${m.email}`} style={{ width: "auto" }} value={m.role} onChange={(e) => patch(m, { role: e.target.value }, "Role changed.")}><option value="staff">Staff</option><option value="owner">Owner</option></select>}</td>
        <td>{m.active ? <span className="ad-pill ok">Active</span> : <span className="ad-pill warn">Switched off</span>}</td><td className="ad-mute">{m.added_by ?? "–"}</td>
        <td>{m.email !== me && <div className="ad-tools"><button className="ad-btn sm" onClick={() => patch(m, { active: !m.active }, m.active ? "Switched off." : "Switched on.")}>{m.active ? "Switch off" : "Switch on"}</button><button className="ad-btn sm bad" onClick={() => del(m)}>Remove</button></div>}</td></tr>)}
      {d.members.length === 0 && d.fixed.length === 0 && <tr><td colSpan={5} className="ad-empty">No one yet.</td></tr>}
    </tbody></table></div></div>
  </div>;
}
