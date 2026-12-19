"use client";
import { Hint } from "./Icons";
import { useRef, useState } from "react";
import type { Api } from "./AdminViews";
import { importTemplate, stockTemplate, COLUMNS, type Plan } from "../../server/product-csv";

type Say = (t: string, bad?: boolean) => void;
type Mode = "import" | "stock";
type Applied = { created: number; edited: number; stockSet: number; costSet: number; failed: { label: string; reason: string }[] };
const WORD = { create: "Will add", update: "Will change", skip: "No change", error: "Problem" } as const;

function download(name: string, text: string) {
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ImportExport({ api, say }: { api: Api; say: Say }) {
  const [mode, setMode] = useState<Mode>("import"), [csv, setCsv] = useState(""), [file, setFile] = useState(""), [plan, setPlan] = useState<Plan | null>(null), [busy, setBusy] = useState(false), [done, setDone] = useState<Applied | null>(null), [hasCost, setHasCost] = useState<boolean | null>(null), [err, setErr] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const reset = () => { setPlan(null); setDone(null); setErr(""); };

  async function exportAll() {
    setBusy(true); const r = await api("/api/admin/products-import", { cache: "no-store" }); setBusy(false);
    if (!r.ok) return say("Could not prepare the export.", true);
    setHasCost(r.data.hasCost); download(`products-${new Date().toISOString().slice(0, 10)}.csv`, r.data.csv); say(`Exported ${r.data.count} rows.`);
  }
  async function onFile(f?: File) {
    if (!f) return;
    reset(); setFile(f.name);
    if (f.size > 1_400_000) return setErr("That file is too big. Split it into smaller files.");
    const text = await f.text(); setCsv(text); await check(text);
  }
  async function check(text = csv) {
    reset(); setBusy(true); const r = await api("/api/admin/products-import", { method: "POST", body: JSON.stringify({ mode, csv: text, apply: false }) }); setBusy(false);
    if (!r.ok) return setErr(r.data?.message ?? "Could not read that file.");
    setPlan(r.data.plan); setHasCost(r.data.hasCost);
  }
  async function apply() {
    setBusy(true); setErr("");
    const total: Applied = { created: 0, edited: 0, stockSet: 0, costSet: 0, failed: [] };
    for (let n = 0; n < 40; n++) { // the server does a slice at a time; applied items drop out of the next round
      const r = await api("/api/admin/products-import", { method: "POST", body: JSON.stringify({ mode, csv, apply: true }) });
      if (!r.ok) { setErr("Stopped part way: the server did not answer. Check the preview again to see what is left."); break; }
      const d = r.data; total.created += d.created; total.edited += d.edited; total.stockSet += d.stockSet; total.costSet += d.costSet; total.failed.push(...d.failed);
      if (d.remaining <= 0 || d.applied === 0) break;
    }
    setBusy(false); setDone(total); setPlan(null); say("Import finished.");
  }
  const bad = plan?.counts.error ?? 0, todo = plan ? plan.counts.create + plan.counts.update : 0;
  const tab = (m: Mode, l: string) => <button type="button" className={"ad-btn sm" + (mode === m ? " pri" : "")} aria-pressed={mode === m} onClick={() => { setMode(m); reset(); setCsv(""); setFile(""); }}>{l}</button>;

  return <div>
    <div className="ad-panel"><div className="ad-tools" style={{ padding: "12px 0", justifyContent: "space-between" }}><span><b>Export</b><br /><small className="ad-mute">Every product and option with price, stock{hasCost === false ? "" : ", cost price"}, HSN and status. Opens in Excel or Google Sheets.</small></span><button type="button" className="ad-btn pri" disabled={busy} onClick={exportAll}>Download CSV</button></div></div>

    <div className="ad-panel"><div className="ad-tools" style={{ padding: "12px 0 0" }}><b>Import</b>{tab("import", "Products")}{tab("stock", "Stock counts only")}</div>
      <p className="ad-mute" style={{ margin: "6px 0" }}>{mode === "import"
        ? "Change prices, status, stock and cost for many products at once, or add new ones. Prices are in rupees. Products missing from the file are left alone: nothing is ever deleted here."
        : "Update stock only. One row per option, using its SKU or option key and the counted quantity. Stock history in Inventory stays correct."}</p>
      <div className="ad-tools" style={{ padding: "0 0 12px" }}>
        <button type="button" className="ad-btn sm" onClick={() => download(mode === "import" ? "product-import-template.csv" : "stock-update-template.csv", mode === "import" ? importTemplate() : stockTemplate())}>Download template</button>
        <button type="button" className="ad-btn pri" disabled={busy} onClick={() => pick.current?.click()}>Choose a CSV file</button>
        <input ref={pick} type="file" accept=".csv,text/csv" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        {file && <span className="ad-mute">{file}</span>}</div>
      <div style={{ padding: "0 0 12px" }}><Hint label="Columns in the file">{mode === "import" ? `${COLUMNS.join(", ")}. Rows are matched by slug and option_key (export first to see them). hsn is shown for reference and is not imported. Leave a cell blank to keep what is there; type "untracked" for stock to stop counting. New products (a slug not in the shop) need name, collection and price, and are added hidden so you can add photos and wording in Products.` : "sku or option_key, and quantity. Use a whole number, or \"untracked\" for made-to-order."}</Hint></div></div>

    {err && <div className="ad-panel"><p className="ad-err" role="alert" style={{ margin: 0 }}>{err}</p></div>}
    {busy && !plan && <p className="ad-empty">Working…</p>}

    {plan && <div className="ad-panel"><div className="ad-tools" style={{ padding: "12px 0", justifyContent: "space-between" }}>
      <span><b>Preview, nothing saved yet</b><br /><small className="ad-mute">{plan.counts.create} to add, {plan.counts.update} to change, {plan.counts.skip} unchanged, {bad} with problems{hasCost === false ? ". Cost prices are not set up yet, so cost columns are ignored." : ""}</small></span>
      <button type="button" className="ad-btn pri" disabled={busy || !todo} onClick={apply}>{busy ? "Applying…" : bad ? `Apply ${todo} good rows, skip ${bad}` : `Apply ${todo} changes`}</button></div>
      <div className="ad-tablewrap"><table><thead><tr><th>Row</th><th>Item</th><th>Result</th><th>Details</th></tr></thead><tbody>
        {plan.rows.map((r) => <tr key={r.line}><td>{r.line}</td><td>{r.slug}{r.option ? ` · ${r.option}` : ""}</td><td><span className="ad-badge">{WORD[r.action]}</span></td><td>{[...r.errors, ...r.notes].join("; ") || "Same as now"}</td></tr>)}</tbody></table></div></div>}

    {done && <div className="ad-panel" role="status"><p style={{ margin: 0 }}><b>Done.</b> Added {done.created} products, changed {done.edited}, set stock on {done.stockSet} options{done.costSet ? `, set ${done.costSet} costs` : ""}.{done.failed.length ? ` ${done.failed.length} could not be saved: ${done.failed.map((f) => `${f.label} (${f.reason})`).join(", ")}.` : ""}</p></div>}
  </div>;
}
