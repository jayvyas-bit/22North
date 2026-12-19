"use client";
import { useEffect, useState } from "react";
import type { Api } from "./AdminViews";

type Data = { tables: { name: string; migration: string; label: string; ok: boolean }[]; env: { name: string; label: string; needed: boolean; ok: boolean }[] };

export default function Setup({ api }: { api: Api }) {
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(false);
  useEffect(() => { api("/api/admin/setup").then((r) => (r.ok ? setD(r.data) : setErr(true))); }, [api]);
  if (err) return <p>Could not run the check.</p>;
  if (!d) return <p>Checking…</p>;
  const lateMigrations = [...new Set(d.tables.filter((t) => !t.ok).map((t) => t.migration))];
  const lateEnv = d.env.filter((e) => e.needed && !e.ok);
  const optional = d.env.filter((e) => !e.ok && !e.needed);
  const Row = ({ ok, bad, title, sub }: { ok: boolean; bad?: boolean; title: string; sub: string }) => <div className="ad-setrow"><span><span className={"ad-dot " + (ok ? "ok" : bad ? "bad" : "off")} /> <b>{title}</b></span><small className="ad-mute">{sub}</small></div>;
  return <div>
    <div className="ad-panel ad-setlist"><h3>Setup status</h3>
      <Row ok={!lateMigrations.length} bad={!!lateMigrations.length} title="Database" sub={lateMigrations.length ? `Run ${lateMigrations.join(", ")} in the Supabase SQL editor` : `All ${d.tables.length} tables ready`} />
      <Row ok={!lateEnv.length} bad={!!lateEnv.length} title="Required settings" sub={lateEnv.length ? `Missing: ${lateEnv.map((e) => e.name).join(", ")}. Add in Vercel, then redeploy` : "All set"} />
      <Row ok={!optional.length} title="Optional settings" sub={optional.length ? `${optional.length} not set: ${optional.map((e) => e.name).join(", ")}` : "All set"} /></div>
    <details className="ad-more"><summary>Show every table and setting</summary><div className="ad-morebody">
      <div className="ad-panel"><table><thead><tr><th>Feature</th><th>Table</th><th>Status</th></tr></thead><tbody>{d.tables.map((t) => <tr key={t.name}><td>{t.label}</td><td><code>{t.name}</code></td><td>{t.ok ? "Ready" : `Missing, run ${t.migration}`}</td></tr>)}</tbody></table></div>
      <div className="ad-panel"><table><thead><tr><th>Setting</th><th>What it does</th><th>Status</th></tr></thead><tbody>{d.env.map((e) => <tr key={e.name}><td><code>{e.name}</code></td><td>{e.label}</td><td>{e.ok ? "Set" : e.needed ? "Missing" : "Not set (optional)"}</td></tr>)}</tbody></table></div></div></details>
  </div>;
}
