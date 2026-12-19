"use client";
import { Hint } from "./Icons";
import { useEffect, useState } from "react";
import type { Api } from "./AdminViews";
import { INFO } from "../../site/info-pages";
import type { Resolved } from "../../site/content-schema";

type Say = (t: string, bad?: boolean) => void;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const NAMES: Record<string, string> = { "shipping-and-returns": "Shipping and delivery", "refunds": "Cancellation and refunds" };

// Words, links and questions on the shop that the owner can change without code.
export default function Content({ api, say }: { api: Api; say: Say }) {
  const [c, setC] = useState<Resolved | null>(null), [d, setD] = useState<Resolved | null>(null), [saved, setSaved] = useState(""), [canEdit, setCan] = useState(true), [busy, setBusy] = useState(false), [page, setPage] = useState(INFO[0].slug);
  useEffect(() => { api("/api/admin/content", { cache: "no-store" }).then((r) => { if (r.ok) { setC(r.data.content); setD(r.data.defaults); setSaved(JSON.stringify(r.data.content)); setCan(r.data.canEdit); } else say("Could not load the site content.", true); }); }, [api, say]);
  if (!c || !d) return <p className="ad-empty">Loading…</p>;
  const dirty = JSON.stringify(c) !== saved;
  const set = (p: Partial<Resolved>) => setC({ ...c, ...p });
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!c) return;
    setBusy(true); const r = await api("/api/admin/content", { method: "PUT", body: JSON.stringify(c) }); setBusy(false);
    if (r.ok) { setSaved(JSON.stringify(c)); say("Saved. It shows on the site within a minute."); }
    else say(r.data?.error === "migration_missing" ? "Saving needs one setup step first: run migration 0023_content.sql in Supabase." : "Could not save. Check that nothing is empty or too long, and that links start with / or https://", true);
  }
  const reset = (on: boolean, fn: () => void) => <button type="button" className="ad-btn sm" disabled={!on} onClick={fn}>Reset to default</button>;
  const move = (i: number, by: number) => { const f = [...c.faq], j = i + by; if (j < 0 || j >= f.length) return; [f[i], f[j]] = [f[j], f[i]]; set({ faq: f }); };
  const pol = c.policies[page], pdef = d.policies[page];
  const setPol = (p: typeof pol) => set({ policies: { ...c.policies, [page]: p } });
  const title = (s: string, t: string) => NAMES[s] ?? t;

  return <form onSubmit={save}>
    {!canEdit && <div className="ad-panel"><p style={{ margin: 0 }}>The database is not connected, so this can be read but not saved.</p></div>}
    <div className="ad-panel ad-setlist"><h3>Announcement bar</h3>
      <div className="ad-setrow"><label htmlFor="ct-on"><b>Show the bar</b><small>A slim line above the whole site, for a sale or a delay notice</small></label><input id="ct-on" type="checkbox" className="ad-switch" checked={c.announcement.on} onChange={(e) => set({ announcement: { ...c.announcement, on: e.target.checked } })} /></div>
      <div className="ad-setrow"><label htmlFor="ct-t"><b>Text</b><small>{c.announcement.text.length}/120</small></label><input id="ct-t" className="ad-in" maxLength={120} value={c.announcement.text} onChange={(e) => set({ announcement: { ...c.announcement, text: e.target.value } })} /></div>
      <div className="ad-setrow"><label htmlFor="ct-l"><b>Link</b><small>Optional. A page like /collections, or a full https:// address</small></label><input id="ct-l" className="ad-in" maxLength={200} placeholder="/collections" value={c.announcement.link} onChange={(e) => set({ announcement: { ...c.announcement, link: e.target.value } })} /></div>
      {c.announcement.on && c.announcement.text && <p className="ad-mute" style={{ margin: "8px 0 0" }}>Preview: <b>{c.announcement.text}</b>{c.announcement.link ? ` (links to ${c.announcement.link})` : ""}</p>}
      <div style={{ padding: "8px 0" }}>{reset(!same(c.announcement, d.announcement), () => set({ announcement: d.announcement }))}</div></div>

    <div className="ad-panel ad-setlist"><h3>Home page headline</h3>
      <div className="ad-setrow"><label htmlFor="ct-h"><b>Headline</b><small>A new line starts a new row on the page</small></label><textarea id="ct-h" className="ad-in ad-ta" rows={2} maxLength={80} value={c.hero.headline} onChange={(e) => set({ hero: { ...c.hero, headline: e.target.value } })} /></div>
      <div className="ad-setrow"><label htmlFor="ct-s"><b>Line under it</b><small>{c.hero.subline.length}/220</small></label><textarea id="ct-s" className="ad-in ad-ta" rows={3} maxLength={220} value={c.hero.subline} onChange={(e) => set({ hero: { ...c.hero, subline: e.target.value } })} /></div>
      <div style={{ padding: "8px 0" }}>{reset(!same(c.hero, d.hero), () => set({ hero: d.hero }))}</div></div>

    <div className="ad-panel"><div className="ad-tools" style={{ padding: "10px 0 0", justifyContent: "space-between" }}><b>Questions and answers</b><span className="ad-tools">
      <button type="button" className="ad-btn sm" disabled={c.faq.length >= 30} onClick={() => set({ faq: [...c.faq, { q: "", a: "" }] })}>Add a question</button>{reset(!same(c.faq, d.faq), () => set({ faq: d.faq }))}</span></div>
      <p className="ad-mute" style={{ margin: "4px 0 8px" }}>Shown on the page <a href="/faq" target="_blank" rel="noreferrer">/faq</a>. Add a link to it from the footer or contact page if you want people to find it.</p>
      {c.faq.length === 0 && <p className="ad-empty">No questions. The page will be empty.</p>}
      {c.faq.map((f, i) => <div key={i} className="ad-setlist" style={{ borderTop: "1px solid var(--border)", padding: "10px 0", display: "grid", gap: 8 }}>
        <input className="ad-in" aria-label={`Question ${i + 1}`} placeholder="Question" maxLength={160} value={f.q} onChange={(e) => set({ faq: c.faq.map((x, j) => j === i ? { ...x, q: e.target.value } : x) })} />
        <textarea className="ad-in ad-ta" aria-label={`Answer ${i + 1}`} placeholder="Answer" rows={3} maxLength={1500} value={f.a} onChange={(e) => set({ faq: c.faq.map((x, j) => j === i ? { ...x, a: e.target.value } : x) })} />
        <span className="ad-tools"><button type="button" className="ad-btn sm" disabled={i === 0} aria-label={`Move question ${i + 1} up`} onClick={() => move(i, -1)}>Up</button><button type="button" className="ad-btn sm" disabled={i === c.faq.length - 1} aria-label={`Move question ${i + 1} down`} onClick={() => move(i, 1)}>Down</button><button type="button" className="ad-btn sm" onClick={() => set({ faq: c.faq.filter((_, j) => j !== i) })}>Remove</button></span></div>)}</div>

    <div className="ad-panel ad-setlist"><h3>Policy and info pages</h3>
      <div className="ad-setrow"><label htmlFor="ct-p"><b>Page</b><small>Pick a page to edit its wording</small></label><select id="ct-p" className="ad-in" value={page} onChange={(e) => setPage(e.target.value)}>{INFO.map((i) => <option key={i.slug} value={i.slug}>{title(i.slug, i.title)}{same(c.policies[i.slug], d.policies[i.slug]) ? "" : " (edited)"}</option>)}</select></div>
      {pol && pdef && <div style={{ padding: "8px 0", display: "grid", gap: 10 }}>
        <label className="ad-lab" htmlFor="ct-pi">Opening line</label>
        <textarea id="ct-pi" className="ad-in ad-ta" rows={2} maxLength={400} value={pol.intro} onChange={(e) => setPol({ ...pol, intro: e.target.value })} />
        {pol.sections.map((s, i) => <div key={i} style={{ display: "grid", gap: 6 }}>
          <input className="ad-in" aria-label={`Heading ${i + 1}`} maxLength={80} value={s.h} onChange={(e) => setPol({ ...pol, sections: pol.sections.map((x, j) => j === i ? { ...x, h: e.target.value } : x) })} />
          <textarea className="ad-in ad-ta" aria-label={`Text under ${s.h}`} rows={4} maxLength={4000} value={s.p} onChange={(e) => setPol({ ...pol, sections: pol.sections.map((x, j) => j === i ? { ...x, p: e.target.value } : x) })} />
          <span className="ad-tools"><button type="button" className="ad-btn sm" disabled={pol.sections.length < 2} onClick={() => setPol({ ...pol, sections: pol.sections.filter((_, j) => j !== i) })}>Remove this section</button>{reset(!same(s, pdef.sections[i]), () => setPol({ ...pol, sections: pol.sections.map((x, j) => j === i ? (pdef.sections[i] ?? x) : x) }))}</span></div>)}
        <span className="ad-tools"><button type="button" className="ad-btn sm" disabled={pol.sections.length >= 14} onClick={() => setPol({ ...pol, sections: [...pol.sections, { h: "New section", p: "Write here." }] })}>Add a section</button>{reset(!same(pol, pdef), () => setPol(pdef))}</span>
        <Hint label="Writing tips">A blank line starts a new paragraph. The small number tiles at the top of a page stay as built. These pages are legal text: check changes with your accountant or lawyer.</Hint></div>}</div>

    <div className="ad-sticky"><button className="ad-btn pri" disabled={busy || !canEdit || !dirty}>{busy ? "Saving…" : dirty ? "Save changes" : "Saved"}</button><span className="ad-mute">Changes show on the site within a minute.</span></div>
  </form>;
}
