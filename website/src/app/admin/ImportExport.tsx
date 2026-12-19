"use client";
import { useRef, useState } from "react";
import { Check, Download, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Api } from "./AdminViews";
import { importTemplate, stockTemplate, COLUMNS, type Plan } from "../../server/product-csv";
import { DataTable, InlineStatus, Segmented, StatCard, StatusPill, type Col, type Tone } from "./ui";

type Say = (t: string, bad?: boolean) => void;
type Mode = "import" | "stock";
type Applied = { created: number; edited: number; stockSet: number; costSet: number; failed: { label: string; reason: string }[] };
type PRow = Plan["rows"][number];
const WORD = { create: "Will add", update: "Will change", skip: "No change", error: "Problem" } as const;
const TONE: Record<PRow["action"], Tone> = { create: "ok", update: "info", skip: "neutral", error: "bad" };

function download(name: string, text: string) {
  const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Three steps: 1 download a template (or export what you have), 2 upload your file, 3 check the preview and apply. Nothing is saved until step 3.
export default function ImportExport({ api, say }: { api: Api; say: Say }) {
  const [mode, setMode] = useState<Mode>("import"), [csv, setCsv] = useState(""), [file, setFile] = useState(""), [plan, setPlan] = useState<Plan | null>(null), [busy, setBusy] = useState<"" | "export" | "check" | "apply">(""), [done, setDone] = useState<Applied | null>(null), [hasCost, setHasCost] = useState<boolean | null>(null), [err, setErr] = useState(""), [round, setRound] = useState(0), [drag, setDrag] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const reset = () => { setPlan(null); setDone(null); setErr(""); };
  const step = done ? 4 : plan ? 3 : file ? 2 : 1;

  async function exportAll() {
    setBusy("export"); const r = await api("/api/admin/products-import", { cache: "no-store" }); setBusy("");
    if (!r.ok) return say("Could not prepare the export. Try again.", true);
    setHasCost(r.data.hasCost); download(`products-${new Date().toISOString().slice(0, 10)}.csv`, r.data.csv); say(`Exported ${r.data.count} rows. Edit the file, then upload it in step 2.`);
  }
  async function onFile(f?: File) {
    if (!f) return;
    reset(); setFile(f.name);
    if (f.size > 1_400_000) return setErr("That file is too big. Split it into smaller files.");
    const text = await f.text(); setCsv(text); await check(text);
  }
  async function check(text = csv) {
    reset(); setBusy("check"); const r = await api("/api/admin/products-import", { method: "POST", body: JSON.stringify({ mode, csv: text, apply: false }) }); setBusy("");
    if (!r.ok) return setErr(r.data?.message ?? "Could not read that file. Make sure it is a CSV made from the template.");
    setPlan(r.data.plan); setHasCost(r.data.hasCost);
  }
  async function apply() {
    setBusy("apply"); setErr(""); setRound(0);
    const total: Applied = { created: 0, edited: 0, stockSet: 0, costSet: 0, failed: [] };
    for (let n = 0; n < 40; n++) { // the server does a slice at a time; applied items drop out of the next round
      setRound(n + 1);
      const r = await api("/api/admin/products-import", { method: "POST", body: JSON.stringify({ mode, csv, apply: true }) });
      if (!r.ok) { setErr("Stopped part way: the server did not answer. Check the preview again to see what is left."); break; }
      const d = r.data; total.created += d.created; total.edited += d.edited; total.stockSet += d.stockSet; total.costSet += d.costSet; total.failed.push(...d.failed);
      if (d.remaining <= 0 || d.applied === 0) break;
    }
    setBusy(""); setDone(total); setPlan(null); say("Import finished.");
  }
  const startOver = () => { reset(); setCsv(""); setFile(""); };
  const bad = plan?.counts.error ?? 0, todo = plan ? plan.counts.create + plan.counts.update : 0;
  const steps = ["Get the file", "Upload it", "Check and apply"];
  const cols: Col<PRow>[] = [
    { key: "l", header: "Row", num: true, render: (r) => r.line },
    { key: "i", header: "Item", primary: true, render: (r) => <span>{r.slug}{r.option ? ` · ${r.option}` : ""}</span> },
    { key: "a", header: "Result", render: (r) => <StatusPill tone={TONE[r.action]}>{WORD[r.action]}</StatusPill> },
    { key: "d", header: "Details", render: (r) => <span className="adp-sentence">{[...r.errors, ...r.notes].join("; ") || "Same as now"}</span> },
  ];

  return <div className="adp-list adp-import">
    <ol className="adp-steps" aria-label="Steps">{steps.map((s, i) => { const n = i + 1, st = n < step ? "done" : n === step ? "now" : "next"; return <li key={s} className={st} aria-current={st === "now" ? "step" : undefined}><span className="adp-stepn">{st === "done" ? <Check size={14} aria-label="Done" /> : n}</span><span>{s}</span></li>; })}</ol>

    <div className="adx-block adp-modebar"><div><b>What do you want to change?</b><p className="adx-note">{mode === "import"
      ? "Prices, status, stock and cost for many products at once, or add new ones. Prices are in rupees. Products missing from the file are left alone: nothing is ever deleted here."
      : "Stock counts only. One row per option, using its SKU or option key and the counted quantity. Stock history stays correct."}</p></div>
      <Segmented label="What to import" value={mode} onChange={(k) => { setMode(k as Mode); startOver(); }} items={[{ key: "import", label: "Products" }, { key: "stock", label: "Stock counts only" }]} /></div>

    {step < 3 && <>
      <section className="adx-block adp-step" aria-labelledby="st1"><h2 id="st1">1. Get the file</h2>
        <p className="adx-note">Start from a blank template, or export what is in the shop now and edit that. {mode === "import" ? "Rows are matched by slug and option_key, so exporting first is the safest way to change existing products." : "Use the SKU shown in Stock."}</p>
        <div className="adp-acts"><Button type="button" variant="outline" onClick={() => download(mode === "import" ? "product-import-template.csv" : "stock-update-template.csv", mode === "import" ? importTemplate() : stockTemplate())}><Download size={16} />Download blank template</Button>
          <Button type="button" variant="outline" disabled={!!busy} onClick={exportAll}><Download size={16} />{busy === "export" ? "Preparing..." : "Export what I have now"}</Button></div>
        <details className="adp-cols"><summary>What the columns mean</summary><p className="adx-note">{mode === "import" ? `${COLUMNS.join(", ")}. hsn is shown for reference and is not imported. Leave a cell blank to keep what is there; type "untracked" for stock to stop counting. New products (a slug not in the shop) need name, collection and price, and are added hidden so you can add photos and wording in Products.` : 'sku or option_key, and quantity. Use a whole number, or "untracked" for made-to-order.'}{hasCost === false && " Cost prices are not set up yet, so cost columns are ignored."}</p></details></section>
      <section className="adx-block adp-step" aria-labelledby="st2"><h2 id="st2">2. Upload your file</h2>
        <div className={"adp-drop" + (drag ? " over" : "")} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files?.[0]); }}>
          <FileUp size={22} aria-hidden="true" />
          <p>{busy === "check" ? `Reading ${file}...` : file && !err ? file : "Drop a CSV file here, or choose one."}</p>
          <Button type="button" disabled={!!busy} onClick={() => pick.current?.click()}>{busy === "check" ? "Reading..." : "Choose a CSV file"}</Button>
          <input ref={pick} type="file" accept=".csv,text/csv" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <p className="adx-note">Nothing is saved yet. You will see exactly what changes first.</p>
        {err && <InlineStatus tone="bad">{err}</InlineStatus>}</section></>}

    {step === 3 && plan && <section className="adx-block adp-step" aria-labelledby="st3"><h2 id="st3">3. Check, then apply</h2>
      <InlineStatus tone="info" detail={file ? `From ${file}. Nothing is saved until you press the button.` : "Nothing is saved until you press the button."}>Here is what will happen</InlineStatus>
      <div className="adx-stats"><StatCard label="To add" value={plan.counts.create} /><StatCard label="To change" value={plan.counts.update} /><StatCard label="Unchanged" value={plan.counts.skip} /><StatCard label="Problems" value={bad} hint={bad ? "These rows are skipped" : undefined} /></div>
      <div className="adx-skgap" />
      <DataTable<PRow> mobileCards rows={plan.rows} rowKey={(r) => String(r.line)} columns={cols} />
      {busy === "apply" && <div className="adp-progress" role="progressbar" aria-label="Applying changes" aria-valuemin={0} aria-valuemax={40} aria-valuetext={`Working through batch ${round}`}><span style={{ width: `${Math.min(95, round * 12 + 8)}%` }} /><small>Applying, batch {round}. Please keep this page open.</small></div>}
      {err && <InlineStatus tone="bad">{err}</InlineStatus>}
      <div className="adp-savebar" role="region" aria-label="Apply">
        <span className="adp-savemsg" role="status">{todo ? `${todo} ${todo === 1 ? "change" : "changes"} ready${bad ? `, ${bad} ${bad === 1 ? "row" : "rows"} with problems will be skipped` : ""}.` : "Nothing to apply."}</span>
        <Button type="button" variant="outline" disabled={busy === "apply"} onClick={startOver}>Choose another file</Button>
        <Button type="button" disabled={!!busy || !todo} onClick={apply}>{busy === "apply" ? "Applying..." : bad ? `Apply ${todo}, skip ${bad}` : `Apply ${todo} ${todo === 1 ? "change" : "changes"}`}</Button></div></section>}

    {done && <section className="adx-block adp-step" aria-labelledby="st4" role="status"><h2 id="st4">Done</h2>
      <InlineStatus tone={done.failed.length ? "warn" : "ok"} detail={done.failed.length ? `${done.failed.length} could not be saved: ${done.failed.map((f) => `${f.label} (${f.reason})`).join(", ")}.` : "Everything in the file was saved. Changes are live on the site within a minute."}>
        Added {done.created} {done.created === 1 ? "product" : "products"}, changed {done.edited}, set stock on {done.stockSet} {done.stockSet === 1 ? "option" : "options"}{done.costSet ? `, set ${done.costSet} cost prices` : ""}</InlineStatus>
      <div className="adp-acts"><Button type="button" onClick={startOver}>Import another file</Button></div></section>}
  </div>;
}
