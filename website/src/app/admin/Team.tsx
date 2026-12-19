"use client";
import { useEffect, useState } from "react";
import { ASSIGNABLE, ROLE_INFO, normalizeRole, type Role } from "../../server/permissions";
import type { Api } from "./AdminViews";
import { DataTable, EmptyState, Field, FormSection, SidePanel, SkeletonRows, StatusPill, useConfirm, type Col } from "./ui";
import { SaveBar } from "./settings/SaveBar";
import { Button } from "@/components/ui/button";
import { UserPlus, Users } from "lucide-react";

type Say = (t: string, bad?: boolean) => void;
type Member = { email: string; role: Role; active: boolean; added_by: string | null; created_at: string };
type Row = { email: string; role: Role; active: boolean; addedBy: string; fixed: boolean; m?: Member };
const ERR: Record<string, string> = { already_owner: "That person is already an owner.", last_owner: "There must always be at least one owner.", migration_needed: "The new roles need the latest database update (migration 0022). Ask whoever manages the database to run it.", not_yourself: "You cannot change your own access." };
const rs = (n: number) => "₹" + n.toLocaleString("en-IN");

/** The role pill. Owner is warm, the rest are quiet: a role is a label, not a status. */
const RolePill = ({ role }: { role: Role }) => <span className={"adx-role " + role}>{ROLE_INFO[role].label}</span>;

/** One choice per role, each saying in plain words what that person can do. */
function RolePicker({ value, onChange, name, current, disabled }: { value: Role; onChange: (r: Role) => void; name: string; current?: Role; disabled?: boolean }) {
  const list: Role[] = current === "staff" ? ["staff", ...ASSIGNABLE] : ASSIGNABLE;
  return <fieldset className="adx-roles" disabled={disabled}><legend>Role</legend>
    {list.map((r) => <label key={r} className={"adx-role-opt" + (value === r ? " on" : "")}><input type="radio" name={name} checked={value === r} onChange={() => onChange(r)} /><span><b>{ROLE_INFO[r].label}</b><small>{ROLE_INFO[r].text}</small></span></label>)}
  </fieldset>;
}

// Who can open the admin, and what each person can do. Separate from shoppers: only people listed here (or in ADMIN_EMAILS) get in, whatever accounts exist.
export default function Team({ api, say, me }: { api: Api; say: Say; me: string }) {
  const [d, setD] = useState<{ fixed: string[]; members: Member[]; canEdit: boolean; managerRefundLimitRupees: number } | null>(null), [failed, setFailed] = useState(false);
  const [email, setEmail] = useState(""), [role, setRole] = useState<Role>("packer"), [busy, setBusy] = useState(false), [limit, setLimit] = useState(""), [lbusy, setLbusy] = useState(false);
  const [edit, setEdit] = useState<Row | null>(null), [editRole, setEditRole] = useState<Role>("packer"), [pbusy, setPbusy] = useState(false);
  const ask = useConfirm();
  const load = () => api("/api/admin/team", { cache: "no-store" }).then((r) => { if (r.ok) { setD(r.data); setLimit(String(r.data.managerRefundLimitRupees ?? 5000)); } else setFailed(true); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!d) return failed ? <EmptyState icon={Users} title="Could not load the team" hint="Press Refresh at the top to try again." /> : <div className="ad-panel" aria-busy="true" aria-label="Loading"><SkeletonRows rows={4} cols={4} /></div>;
  const canEdit = d.canEdit;
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const limitN = Math.round(Number(limit)), limitOk = limit !== "" && Number.isFinite(limitN) && limitN >= 0, limitDirty = limitOk && limitN !== d.managerRefundLimitRupees;

  async function add(e: React.FormEvent) {
    e.preventDefault(); if (!emailOk) return;
    setBusy(true);
    const r = await api("/api/admin/team", { method: "POST", body: JSON.stringify({ email: email.trim(), role }) });
    setBusy(false);
    if (r.ok) { say(r.data.invited ? `${email.trim()} is added as ${ROLE_INFO[role].label}. They have an email to set a password.` : `${email.trim()} is added as ${ROLE_INFO[role].label}. They already have an account, so they can sign in now.`); setEmail(""); load(); }
    else say(ERR[r.data?.error] ?? "Check the email address.", true);
  }
  async function patch(m: Member, body: object, ok: string) { setPbusy(true); const r = await api("/api/admin/team", { method: "PATCH", body: JSON.stringify({ email: m.email, ...body }) }); setPbusy(false); say(r.ok ? ok : ERR[r.data?.error] ?? "Could not update.", !r.ok); if (r.ok) setEdit(null); load(); }
  async function del(m: Member) { if (!ask(`Remove ${m.email} from the admin? They will lose access straight away. You can add them again later.`)) return; setPbusy(true); const r = await api("/api/admin/team", { method: "DELETE", body: JSON.stringify({ email: m.email }) }); setPbusy(false); say(r.ok ? `${m.email} is removed.` : ERR[r.data?.error] ?? "Could not remove.", !r.ok); if (r.ok) setEdit(null); load(); }
  async function saveLimit() { if (!limitOk) return say("Type an amount in rupees.", true); setLbusy(true); const r = await api("/api/admin/team", { method: "PUT", body: JSON.stringify({ managerRefundLimitRupees: limitN }) }); setLbusy(false); say(r.ok ? `Saved. Managers can now refund up to ${rs(limitN)} per order.` : "Could not save.", !r.ok); load(); }
  function changeRole(m: Member) {
    const from = normalizeRole(m.role);
    if (editRole === from) return;
    if (!ask(`Change ${m.email} from ${ROLE_INFO[from].label} to ${ROLE_INFO[editRole].label}?\n\n${ROLE_INFO[editRole].label}: ${ROLE_INFO[editRole].text}`)) return;
    patch(m, { role: editRole }, `${m.email} is now ${ROLE_INFO[editRole].label}.`);
  }
  function toggle(m: Member) {
    if (m.active && !ask(`Switch off ${m.email}? They will be signed out of the admin until you switch them back on. Their history stays.`)) return;
    patch(m, { active: !m.active }, m.active ? `${m.email} is switched off.` : `${m.email} is switched on.`);
  }

  const rows: Row[] = [
    ...d.fixed.map((e): Row => ({ email: e, role: "owner", active: true, addedBy: "Set in Vercel", fixed: true })),
    ...d.members.map((m): Row => ({ email: m.email, role: normalizeRole(m.role), active: m.active, addedBy: m.added_by ?? "–", fixed: false, m })),
  ];
  const open = (r: Row) => { if (r.fixed || !r.m || r.email === me) return; setEdit(r); setEditRole(r.role); };
  const cols: Col<Row>[] = [
    { key: "who", header: "Person", primary: true, render: (r) => <span className="adx-who2"><b>{r.email}</b>{r.email === me && <i>You</i>}</span> },
    { key: "role", header: "Role", render: (r) => <RolePill role={r.role} /> },
    { key: "st", header: "Access", render: (r) => r.active ? <StatusPill tone="ok">Active</StatusPill> : <StatusPill tone="warn">Switched off</StatusPill> },
    { key: "by", header: "Added by", render: (r) => <span className="adx-mute">{r.fixed ? "Set in Vercel (ADMIN_EMAILS)" : r.addedBy}</span> },
    { key: "act", header: "", actions: true, render: (r) => r.fixed || r.email === me || !r.m ? <span className="adx-mute">{r.fixed ? "Fixed owner" : ""}</span> : <Button type="button" variant="outline" size="sm" onClick={() => open(r)}>Manage</Button> },
  ];
  const cur = edit?.m;

  return <div className="adx-team">
    <div className="ad-panel adx-team-list"><FormSection title="People with access" description="Only people listed here can open this admin, whatever shopper accounts exist.">
      <DataTable columns={cols} rows={rows} rowKey={(r) => r.email} mobileCards onRowClick={open} rowLabel={(r) => `Manage ${r.email}`}
        empty={<EmptyState icon={Users} title="No one yet" hint="Add the first person using the form." />} />
      {d.members.length === 0 && <p className="adx-fine">Only owners so far. Add a packer or support person to share the daily work without giving away the keys.</p>}
    </FormSection></div>

    <form className="ad-panel adx-team-add" onSubmit={add}><FormSection title="Add a person" description="They get an email to set a password. You can change their role any time.">
      <Field label="Email" error={email && !emailOk ? "Check the email address." : undefined}><input type="email" autoComplete="off" placeholder="name@example.com" value={email} disabled={!canEdit} onChange={(e) => setEmail(e.target.value)} /></Field>
      <RolePicker value={role} onChange={setRole} name="new-role" disabled={!canEdit} />
      <div><Button disabled={busy || !canEdit || !emailOk}><UserPlus size={16} aria-hidden="true" />{busy ? "Adding…" : `Add as ${ROLE_INFO[role].label}`}</Button></div>
      {!canEdit && <p className="adx-fine">The database is not connected, so people cannot be added yet.</p>}
    </FormSection></form>

    <div className="ad-panel adx-team-limit"><FormSection title="Refund limit for managers" description="Managers can refund up to this amount on one order. Anything bigger needs an owner.">
      <Field label="Largest refund a manager can give" error={limit !== "" && !limitOk ? "Type a whole number of rupees." : undefined}><span className="adx-money"><i aria-hidden="true">₹</i><input inputMode="numeric" disabled={!canEdit} value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} /></span></Field>
    </FormSection></div>

    <div className="adx-split-foot"><SaveBar hideWhenClean dirty={limitDirty} busy={lbusy} canEdit={canEdit} saveLabel="Save refund limit" onSave={saveLimit} onDiscard={() => setLimit(String(d.managerRefundLimitRupees))} problems={limit !== "" && !limitOk ? "Type the refund limit as a whole number." : undefined} note="Applies to refunds from now on." /></div>

    <SidePanel open={!!edit} onOpenChange={(o) => { if (!o) setEdit(null); }} title={edit?.email ?? ""} subtitle="Change what this person can do, or stop their access."
      status={cur && (cur.active ? <StatusPill tone="ok">Active</StatusPill> : <StatusPill tone="warn">Switched off</StatusPill>)}
      footer={cur && <>
        <Button type="button" disabled={pbusy || editRole === normalizeRole(cur.role)} onClick={() => changeRole(cur)}>Save role</Button>
        <Button type="button" variant="outline" disabled={pbusy} onClick={() => toggle(cur)}>{cur.active ? "Switch off" : "Switch on"}</Button>
        <Button type="button" variant="outline" className="adx-danger" disabled={pbusy} onClick={() => del(cur)}>Remove</Button></>}>
      {cur && <div className="adx-panel-stack">
        <RolePicker value={editRole} onChange={setEditRole} name="edit-role" current={normalizeRole(cur.role)} disabled={!canEdit} />
        <p className="adx-fine">Switch off keeps their history but stops them signing in. Remove deletes their access; you can add them again later.</p>
      </div>}
    </SidePanel>
  </div>;
}
