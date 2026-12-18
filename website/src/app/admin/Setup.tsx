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
  return <div>
    <div className="ad-panel"><h3>Database</h3>
      {lateMigrations.length ? <p>Not set up yet: run {lateMigrations.join(", ")} in the Supabase SQL editor (files are in website/supabase/migrations).</p> : <p>Every table is in place.</p>}
      <table><thead><tr><th>Feature</th><th>Table</th><th>Status</th></tr></thead><tbody>{d.tables.map((t) => <tr key={t.name}><td>{t.label}</td><td>{t.name}</td><td>{t.ok ? "Ready" : `Missing, run ${t.migration}`}</td></tr>)}</tbody></table></div>
    <div className="ad-panel" style={{ marginTop: 12 }}><h3>Settings in Vercel</h3>
      {lateEnv.length ? <p>Needed and not set: {lateEnv.map((e) => e.name).join(", ")}. Add them in Vercel, then redeploy.</p> : <p>All the required settings are set.</p>}
      <table><thead><tr><th>Setting</th><th>What it does</th><th>Status</th></tr></thead><tbody>{d.env.map((e) => <tr key={e.name}><td>{e.name}</td><td>{e.label}</td><td>{e.ok ? "Set" : e.needed ? "Missing" : "Not set (optional)"}</td></tr>)}</tbody></table></div>
  </div>;
}
