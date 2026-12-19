"use client";
import { useEffect, useMemo, useState } from "react";
import type { Api } from "./AdminViews";
import { INFO } from "../../site/info-pages";
import type { Resolved } from "../../site/content-schema";
import { EmptyState, Field, FormSection, InlineStatus, Segmented, SkeletonBar, StatusPill, useConfirm } from "./ui";
import { SaveBar } from "./settings/SaveBar";
import { Button } from "@/components/ui/button";
import { ArrowDown, ArrowUp, CircleHelp, ExternalLink, Plus, RotateCcw, Trash2 } from "lucide-react";

type Say = (t: string, bad?: boolean) => void;
type Part = "announcement" | "home" | "faq" | "pages";
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const NAMES: Record<string, string> = { "shipping-and-returns": "Shipping and delivery", "refunds": "Cancellation and refunds" };
// Same rule the server applies: empty, a page on this shop (/collections) or a full https:// address.
const linkOk = (v: string) => v.trim() === "" || /^\/(?!\/)[\w\-./?=&#%]*$/.test(v.trim()) || /^https:\/\/[^\s]+$/.test(v.trim());
const paras = (t: string) => t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);

// Words, links and questions on the shop that the owner can change without code.
export default function Content({ api, say }: { api: Api; say: Say }) {
  const [c, setC] = useState<Resolved | null>(null), [d, setD] = useState<Resolved | null>(null), [saved, setSaved] = useState(""), [canEdit, setCan] = useState(true), [busy, setBusy] = useState(false), [page, setPage] = useState(INFO[0].slug), [part, setPart] = useState<Part>("announcement"), [failed, setFailed] = useState(false);
  const ask = useConfirm();
  useEffect(() => { api("/api/admin/content", { cache: "no-store" }).then((r) => { if (r.ok) { setC(r.data.content); setD(r.data.defaults); setSaved(JSON.stringify(r.data.content)); setCan(r.data.canEdit); } else { setFailed(true); say("Could not load the site content.", true); } }); }, [api, say]);

  // Problems that would make the server refuse the save, in plain words, grouped by the tab they live on.
  const problems = useMemo(() => {
    const p: Record<Part, string[]> = { announcement: [], home: [], faq: [], pages: [] };
    if (!c) return p;
    if (c.announcement.on && !c.announcement.text.trim()) p.announcement.push("The bar is on but has no text.");
    if (!linkOk(c.announcement.link)) p.announcement.push("The link must be a page like /collections or an address starting with https://");
    if (!c.hero.headline.trim()) p.home.push("The headline is empty.");
    if (!c.hero.subline.trim()) p.home.push("The line under the headline is empty.");
    c.faq.forEach((f, i) => { if (!f.q.trim() || !f.a.trim()) p.faq.push(`Question ${i + 1} needs both a question and an answer, or remove it.`); });
    for (const [slug, pol] of Object.entries(c.policies)) { const nm = NAMES[slug] ?? INFO.find((i) => i.slug === slug)?.title ?? slug; if (!pol.intro.trim() || pol.sections.some((s) => !s.h.trim() || !s.p.trim())) p.pages.push(`${nm} has an empty heading or text.`); }
    return p;
  }, [c]);

  if (!c || !d) return failed ? <EmptyState title="Could not load the site content" hint="Press Refresh at the top to try again." /> : <div className="adx-set-sk" aria-busy="true" aria-label="Loading"><SkeletonBar h={40} w={420} /><SkeletonBar h={260} /></div>;
  const dirty = JSON.stringify(c) !== saved;
  const set = (p: Partial<Resolved>) => setC({ ...c, ...p });
  const total = Object.values(problems).flat();
  const where = (Object.keys(problems) as Part[]).filter((k) => problems[k].length).map((k) => ({ announcement: "Announcement", home: "Homepage", faq: "Questions", pages: "Pages" })[k]);
  async function save() {
    if (!c || total.length) return;
    setBusy(true); const r = await api("/api/admin/content", { method: "PUT", body: JSON.stringify(c) }); setBusy(false);
    if (r.ok) { setSaved(JSON.stringify(c)); say("Saved. It shows on the site within a minute."); }
    else say(r.data?.error === "migration_missing" ? "Saving needs one setup step first: run migration 0023_content.sql in Supabase." : "Could not save. Check that nothing is empty or too long, and that links start with / or https://", true);
  }
  const reset = (label: string, on: boolean, fn: () => void) => <Button type="button" variant="outline" size="sm" disabled={!on || !canEdit} onClick={() => { if (ask(`Put the original wording back for ${label}? Your edits to it are dropped once you save.`)) fn(); }}><RotateCcw size={14} aria-hidden="true" />Reset to original</Button>;
  const edited = (on: boolean) => on ? <StatusPill tone="info">Edited</StatusPill> : <StatusPill>Original wording</StatusPill>;
  const move = (i: number, by: number) => { const f = [...c.faq], j = i + by; if (j < 0 || j >= f.length) return; [f[i], f[j]] = [f[j], f[i]]; set({ faq: f }); };
  const pol = c.policies[page], pdef = d.policies[page];
  const setPol = (p: typeof pol) => set({ policies: { ...c.policies, [page]: p } });
  const title = (s: string, t: string) => NAMES[s] ?? t;
  const errs = (k: Part) => problems[k].length > 0 && <div className="adx-errs" role="alert">{problems[k].map((m) => <p key={m}>{m}</p>)}</div>;
  const dis = !canEdit;

  const tabs = <Segmented label="Parts of the site" value={part} onChange={(k) => setPart(k as Part)} items={[{ key: "announcement", label: "Announcement" }, { key: "home", label: "Homepage" }, { key: "faq", label: "Questions" }, { key: "pages", label: "Pages" }]} />;

  return <div className="adx-split">
    <div className="adx-split-top">
      {!canEdit && <InlineStatus tone="warn" detail="You can read this, but it cannot be saved until the database is connected. See the Setup checklist.">The database is not connected</InlineStatus>}
      {tabs}
    </div>

    <div className="adx-split-main">
      {part === "announcement" && <div className="ad-panel"><FormSection title="Announcement bar" description="A slim line above every page, for a sale or a delay notice.">
        <div className="adx-sechead">{edited(!same(c.announcement, d.announcement))}{reset("the announcement bar", !same(c.announcement, d.announcement), () => set({ announcement: d.announcement }))}</div>
        <label className="adx-toggle"><span><b>Show the bar</b><small>{c.announcement.on ? "Visitors see it now (after you save)." : "Hidden. Visitors do not see it."}</small></span><input type="checkbox" className="ad-switch" checked={c.announcement.on} disabled={dis} onChange={(e) => set({ announcement: { ...c.announcement, on: e.target.checked } })} /></label>
        <Field label="Text" hint={`Keep it to one short line. ${c.announcement.text.length}/120`}><input maxLength={120} value={c.announcement.text} disabled={dis} onChange={(e) => set({ announcement: { ...c.announcement, text: e.target.value } })} /></Field>
        <Field label="Link (optional)" hint="Where the bar takes people: a page like /collections, or a full https:// address." error={linkOk(c.announcement.link) ? undefined : "Start with / for a page on this shop, or https:// for another site."}><input maxLength={200} placeholder="/collections" value={c.announcement.link} disabled={dis} onChange={(e) => set({ announcement: { ...c.announcement, link: e.target.value } })} /></Field>
        {errs("announcement")}
      </FormSection></div>}

      {part === "home" && <div className="ad-panel"><FormSection title="Home page headline" description="The first words a visitor reads.">
        <div className="adx-sechead">{edited(!same(c.hero, d.hero))}{reset("the home page headline", !same(c.hero, d.hero), () => set({ hero: d.hero }))}</div>
        <Field label="Headline" hint={`Press Enter to start a new row on the page. ${c.hero.headline.length}/80`} error={c.hero.headline.trim() ? undefined : "Write a headline."}><textarea rows={2} maxLength={80} value={c.hero.headline} disabled={dis} onChange={(e) => set({ hero: { ...c.hero, headline: e.target.value } })} /></Field>
        <Field label="Line under it" hint={`One or two sentences. ${c.hero.subline.length}/220`} error={c.hero.subline.trim() ? undefined : "Write a line under the headline."}><textarea rows={3} maxLength={220} value={c.hero.subline} disabled={dis} onChange={(e) => set({ hero: { ...c.hero, subline: e.target.value } })} /></Field>
      </FormSection></div>}

      {part === "faq" && <div className="ad-panel"><FormSection title="Questions and answers" description="Shown on your /faq page. Customers read this before they write to you.">
        <div className="adx-sechead">{edited(!same(c.faq, d.faq))}<span className="adx-sechead-r">
          <Button type="button" size="sm" disabled={dis || c.faq.length >= 30} onClick={() => set({ faq: [...c.faq, { q: "", a: "" }] })}><Plus size={14} aria-hidden="true" />Add a question</Button>
          {reset("the questions", !same(c.faq, d.faq), () => set({ faq: d.faq }))}</span></div>
        {c.faq.length === 0 ? <EmptyState icon={CircleHelp} title="No questions yet" hint="The FAQ page will be empty. Add the questions customers ask you most, such as delivery time and returns." action={<Button type="button" disabled={dis} onClick={() => set({ faq: [{ q: "", a: "" }] })}><Plus size={14} aria-hidden="true" />Add the first question</Button>} />
          : <ol className="adx-faqs">{c.faq.map((f, i) => <li key={i} className="adx-faq">
            <div className="adx-faq-head"><b>Question {i + 1}</b><span className="adx-iconrow">
              <button type="button" className="adx-icon" disabled={dis || i === 0} aria-label={`Move question ${i + 1} up`} onClick={() => move(i, -1)}><ArrowUp size={16} /></button>
              <button type="button" className="adx-icon" disabled={dis || i === c.faq.length - 1} aria-label={`Move question ${i + 1} down`} onClick={() => move(i, 1)}><ArrowDown size={16} /></button>
              <button type="button" className="adx-icon danger" disabled={dis} aria-label={`Remove question ${i + 1}`} onClick={() => { if (!f.q.trim() && !f.a.trim() || ask(`Remove question ${i + 1}${f.q ? `: "${f.q.slice(0, 50)}"` : ""}?`)) set({ faq: c.faq.filter((_, j) => j !== i) }); }}><Trash2 size={16} /></button></span></div>
            <Field label="Question" error={f.q.trim() ? undefined : "Write the question, or remove this one."}><input maxLength={160} value={f.q} disabled={dis} onChange={(e) => set({ faq: c.faq.map((x, j) => j === i ? { ...x, q: e.target.value } : x) })} /></Field>
            <Field label="Answer" hint={`${f.a.length}/1500`} error={f.a.trim() ? undefined : "Write the answer, or remove this question."}><textarea rows={3} maxLength={1500} value={f.a} disabled={dis} onChange={(e) => set({ faq: c.faq.map((x, j) => j === i ? { ...x, a: e.target.value } : x) })} /></Field>
          </li>)}</ol>}
        <p className="adx-fine"><a href="/faq" target="_blank" rel="noreferrer">Open the live FAQ page<ExternalLink size={12} aria-hidden="true" /></a>. Add a link to it from the footer or contact page so people can find it.</p>
      </FormSection></div>}

      {part === "pages" && <div className="ad-panel"><FormSection title="Policy and info pages" description="Shipping, refunds, privacy and similar pages. These are legal text: have your accountant or lawyer check changes.">
        <Field label="Page to edit"><select value={page} onChange={(e) => setPage(e.target.value)}>{INFO.map((i) => <option key={i.slug} value={i.slug}>{title(i.slug, i.title)}{same(c.policies[i.slug], d.policies[i.slug]) ? "" : " (edited)"}</option>)}</select></Field>
        {pol && pdef && <>
          <div className="adx-sechead">{edited(!same(pol, pdef))}{reset(`${title(page, INFO.find((i) => i.slug === page)?.title ?? page)}`, !same(pol, pdef), () => setPol(pdef))}</div>
          <Field label="Opening line" hint={`${pol.intro.length}/400`} error={pol.intro.trim() ? undefined : "Write an opening line."}><textarea rows={2} maxLength={400} value={pol.intro} disabled={dis} onChange={(e) => setPol({ ...pol, intro: e.target.value })} /></Field>
          {pol.sections.map((s, i) => <div key={i} className="adx-faq">
            <div className="adx-faq-head"><b>Section {i + 1}</b><span className="adx-iconrow">
              {reset(`this section`, !same(s, pdef.sections[i]) && !!pdef.sections[i], () => setPol({ ...pol, sections: pol.sections.map((x, j) => j === i ? (pdef.sections[i] ?? x) : x) }))}
              <button type="button" className="adx-icon danger" disabled={dis || pol.sections.length < 2} aria-label={`Remove section ${i + 1}`} onClick={() => { if (ask(`Remove the section "${s.h}"?`)) setPol({ ...pol, sections: pol.sections.filter((_, j) => j !== i) }); }}><Trash2 size={16} /></button></span></div>
            <Field label="Heading" error={s.h.trim() ? undefined : "Write a heading."}><input maxLength={80} value={s.h} disabled={dis} onChange={(e) => setPol({ ...pol, sections: pol.sections.map((x, j) => j === i ? { ...x, h: e.target.value } : x) })} /></Field>
            <Field label="Text" hint={`A blank line starts a new paragraph. ${s.p.length}/4000`} error={s.p.trim() ? undefined : "Write the text."}><textarea rows={5} maxLength={4000} value={s.p} disabled={dis} onChange={(e) => setPol({ ...pol, sections: pol.sections.map((x, j) => j === i ? { ...x, p: e.target.value } : x) })} /></Field>
          </div>)}
          <div><Button type="button" variant="outline" disabled={dis || pol.sections.length >= 14} onClick={() => setPol({ ...pol, sections: [...pol.sections, { h: "New section", p: "Write here." }] })}><Plus size={14} aria-hidden="true" />Add a section</Button></div>
          <p className="adx-fine">The small number tiles at the top of a page stay as built.</p>
        </>}
      </FormSection></div>}
    </div>

    <aside className="adx-split-side" aria-label="Preview">
      <div className="adx-preview">
        <h2>How it will look</h2>
        {part === "announcement" && (c.announcement.on && c.announcement.text.trim() ? <div className="adx-pv-bar"><span>{c.announcement.text}</span>{c.announcement.link && <small>Links to {c.announcement.link}</small>}</div> : <p className="adx-pv-off">{c.announcement.on ? "Type some text to see the bar." : "The bar is switched off, so nothing shows above the site."}</p>)}
        {part === "home" && <div className="adx-pv-hero"><p className="adx-pv-h">{c.hero.headline.split("\n").map((l, i) => <span key={i}>{l}</span>)}</p><p>{c.hero.subline}</p></div>}
        {part === "faq" && (c.faq.length ? <dl className="adx-pv-faq">{c.faq.filter((f) => f.q.trim()).map((f, i) => <div key={i}><dt>{f.q}</dt><dd>{f.a}</dd></div>)}</dl> : <p className="adx-pv-off">The FAQ page will be empty.</p>)}
        {part === "pages" && pol && <div className="adx-pv-page"><p className="adx-pv-lead">{pol.intro}</p>{pol.sections.map((s, i) => <section key={i}><h3>{s.h}</h3>{paras(s.p).map((t, j) => <p key={j}>{t}</p>)}</section>)}</div>}
        <p className="adx-fine">A simple preview of the words. Fonts and spacing on the real site look finer.</p>
      </div>
    </aside>

    <div className="adx-split-foot"><SaveBar dirty={dirty} busy={busy} canEdit={canEdit} problems={total.length ? `Look at: ${where.join(", ")}.` : undefined} onSave={save} onDiscard={() => { if (ask("Throw away your unsaved edits?")) setC(JSON.parse(saved)); }} note="Changes show on the site within a minute." /></div>
  </div>;
}
