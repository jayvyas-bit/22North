"use client";
import { useEffect, useState } from "react";
import { Hint } from "./Icons";
import { ASSIGNABLE, ROLE_INFO, normalizeRole, type Role } from "../../server/permissions";
import type { Api } from "./AdminViews";

type Say = (t: string, bad?: boolean) => void;
type Member = { email: string; role: Role; active: boolean; added_by: string | null; created_at: string };
const ERR: Record<string, string> = { already_owner: "That person is already an owner.", last_owner: "There must always be at least one owner.", migration_needed: "The new roles need the latest database update (migration 0022). Ask whoever manages the database to run it.", not_yourself: "You cannot change your own access." };

// Who can open the admin, and what each person can do. Separate from shoppers: only people listed here (or in ADMIN_EMAILS) get in, whatever accounts exist.
export default function Team({ api, say, me }: { api: Api; say: Say; me: string }) {
  const [d, setD] = useState<{ fixed: string[]; members: Member[]; canEdit: boolean; managerRefundLimitRupees: number } | null>(null);
  const [email, setEmail] = useState(""), [role, setRole] = useState<Role>("packer"), [busy, setBusy] = useState(false), [limit, setLimit] = useState("");
  const load = () => api("/api/admin/team").then((r) => { if (r.ok) { setD(r.data); setLimit(String(r.data.managerRefundLimitRupees ?? 5000)); } });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const r = await api("/api/admin/team", { method: "POST", body: JSON.stringify({ email, role }) });
    setBusy(false);
    if (r.ok) { say(r.data.invited ? "Added. They have an email to set a password." : "Added. They already have an account, so they can sign in now."); setEmail(""); load(); }
    else say(ERR[r.data?.error] ?? "Check the email address.", true);
  }
  async function patch(m: Member, body: object, ok: string) { const r = await api("/api/admin/team", { method: "PATCH", body: JSON.stringify({ email: m.email, ...body }) }); say(r.ok ? ok : ERR[r.data?.error] ?? "Could not update.", !r.ok); load(); }
  async function del(m: Member) { if (!window.confirm(`Remove ${m.email} from the admin?`)) return; const r = await api("/api/admin/team", { method: "DELETE", body: JSON.stringify({ email: m.email }) }); say(r.ok ? "Removed." : ERR[r.data?.error] ?? "Could not remove.", !r.ok); load(); }
  async function saveLimit() { const n = Math.round(Number(limit)); if (!Number.isFinite(n) || n < 0) return say("Type an amount in rupees.", true); const r = await api("/api/admin/team", { method: "PUT", body: JSON.stringify({ managerRefundLimitRupees: n }) }); say(r.ok ? "Refund limit saved." : "Could not save.", !r.ok); load(); }
  if (!d) return <p className="ad-empty">Loading…</p>;
  const opts = (cur?: Role) => <>{cur === "staff" && <option value="staff">{ROLE_INFO.staff.label}</option>}{ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_INFO[r].label}</option>)}</>;
  return <div>
    <div className="ad-panel" style={{ marginBottom: 12 }}><h3>What each role can do</h3>
      {ASSIGNABLE.map((r) => <div className="ad-row" key={r}><b style={{ minWidth: 80 }}>{ROLE_INFO[r].label}</b><span className="ad-mute" style={{ flex: 1 }}>{ROLE_INFO[r].text}</span></div>)}
      <div className="ad-tools" style={{ marginTop: 8 }}><label className="ad-mute" htmlFor="tm-limit">Managers can refund up to Rs</label><input id="tm-limit" className="ad-in" inputMode="numeric" style={{ width: 120 }} value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} /><button className="ad-btn sm" onClick={saveLimit} disabled={!d.canEdit || Number(limit) === d.managerRefundLimitRupees}>Save limit</button></div>
    </div>
    <form className="ad-panel" style={{ marginBottom: 12 }} onSubmit={add}>
      <h3>Add a team member</h3>
      <Hint label="Who can do what">Pick the role that fits the job. You can change it any time. Shoppers' accounts never get admin access unless you add them here.</Hint>
      <div className="ad-tools"><input className="ad-in" type="email" required placeholder="name@example.com" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select className="ad-in" aria-label="Role" style={{ width: "auto" }} value={role} onChange={(e) => setRole(e.target.value as Role)}>{opts()}</select>
        <button className="ad-btn pri" disabled={busy || !d.canEdit}>{busy ? "Adding…" : "Add"}</button></div>
      <p className="ad-mute" style={{ margin: "6px 0 0" }}>{ROLE_INFO[role].text}</p>
    </form>
    <div className="ad-panel"><div className="ad-tablewrap"><table><thead><tr><th>Email</th><th>Role</th><th>Status</th><th>Added by</th><th /></tr></thead><tbody>
      {d.fixed.map((e) => <tr key={e}><td className="ad-wrapcell">{e}{e === me && " (you)"}</td><td>Owner</td><td><span className="ad-pill ok">Active</span></td><td className="ad-mute">Set in Vercel (ADMIN_EMAILS)</td><td /></tr>)}
      {d.members.map((m) => { const r = normalizeRole(m.role); return <tr key={m.email}><td className="ad-wrapcell">{m.email}{m.email === me && " (you)"}</td>
        <td>{m.email === me ? ROLE_INFO[r].label : <select className="ad-in" aria-label={`Role for ${m.email}`} style={{ width: "auto" }} value={r} onChange={(e) => patch(m, { role: e.target.value }, "Role changed.")}>{opts(r)}</select>}</td>
        <td>{m.active ? <span className="ad-pill ok">Active</span> : <span className="ad-pill warn">Switched off</span>}</td><td className="ad-mute">{m.added_by ?? "–"}</td>
        <td>{m.email !== me && <div className="ad-tools"><button className="ad-btn sm" onClick={() => { if (m.active && !window.confirm(`Switch off ${m.email}? They will be signed out of the admin until you switch them back on.`)) return; patch(m, { active: !m.active }, m.active ? "Switched off." : "Switched on."); }}>{m.active ? "Switch off" : "Switch on"}</button><button className="ad-btn sm bad" onClick={() => del(m)}>Remove</button></div>}</td></tr>; })}
      {d.members.length === 0 && d.fixed.length === 0 && <tr><td colSpan={5} className="ad-empty">No one yet.</td></tr>}
    </tbody></table></div></div>
  </div>;
}
