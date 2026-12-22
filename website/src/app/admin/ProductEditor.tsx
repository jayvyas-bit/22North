"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Film, ImagePlus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { Api } from "./AdminViews";
import type { ProductDataIn } from "../../site/product-schema";
import type { Collection } from "../../site/shop-settings";
import { defaultSku } from "../../site/sku";
import { FormSection, Field, InlineStatus, StatusPill, useConfirm } from "./ui";

type Say = (t: string, bad?: boolean) => void;
export type Item = ProductDataIn & { id: string; slug: string; active: boolean; source: "code" | "edited" | "added"; notes: string | Record<number, string> };
export type Form = Omit<ProductDataIn, "notes" | "price" | "story" | "weightG" | "sku"> & { sku: string; price: string; weightG: string; story: [string, string]; notes: Record<string, string>; single: string };
export type EditState = { id: string | null; slug: string; active: boolean; f: Form };
const RITUALS = ["Morning", "Evening", "Gifting"] as const;
export const slugOf = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export const blank = (): Form => ({
  sku: "", name: "", title: "", type: "", tagline: "", note: "", burnLabel: "", price: "", size: "", weightG: "", scents: [], gallery: [], cartImg: "", editorial: "", editorialAlt: "",
  specs: [["", ""]], story: ["", ""], notesLabel: "Notes", notes: {}, single: "", burn: ["How to burn", ""], care: ["Care", ""], rituals: [],
});
export function toForm(d: Item): Form {
  const { id: _i, slug: _s, active: _a, source: _o, notes, price, ...rest } = d as Item & { sort?: number };
  delete (rest as { sort?: number }).sort;
  const rec: Record<string, string> = {};
  if (typeof notes === "string") d.scents.forEach((s) => (rec[s] = notes)); else for (const [k, v] of Object.entries(notes)) rec[k] = v;
  return { ...rest, sku: (d as { sku?: string }).sku ?? "", price: String(price), weightG: String((d as { weightG?: number }).weightG ?? ""), notes: rec, single: typeof notes === "string" ? notes : "" } as Form;
}
export function toData(f: Form): unknown {
  const { single, notes, price, ...rest } = f;
  const out: Record<string, unknown> = { ...rest, price: Number(price), weightG: f.weightG.trim() ? Number(f.weightG) : undefined, notes: f.scents.length ? Object.fromEntries(f.scents.map((s) => [s, (notes[s] ?? "").trim()])) : single.trim() };
  if (f.sku.trim()) out.sku = f.sku.trim().toUpperCase(); else delete out.sku;
  if (!out.tag) delete out.tag;
  if (!out.colour) delete out.colour;
  if (!out.cartContain) delete out.cartContain;
  out.gallery = f.gallery.map((g) => ({ src: g.src, alt: g.alt, label: g.label, ...(g.contain ? { contain: true } : {}), ...(g.video ? { video: g.video } : {}) }));
  out.specs = f.specs.filter((s) => s[0].trim() || s[1].trim());
  return out;
}

// Shrink big phone photos before upload: 1600px on the long side, WebP.
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/webp", 0.86));
    if (blob && blob.size < file.size) return new File([blob], "photo.webp", { type: "image/webp" });
  } catch { /* use the original */ }
  return file;
}

const need = (v: string | undefined, what: string) => (v && v.trim() ? undefined : what);
/** Everything the server would refuse, said in plain words next to the field. */
function problems(f: Form, st: EditState, collections: Collection[]): Record<string, string> {
  const e: Record<string, string | undefined> = {
    name: need(f.name, "Give the product a name."), title: need(f.title, "Add the heading shown on the product page."), type: !f.type ? "Pick a collection." : !collections.some((c) => c.name === f.type) ? "That is not a collection any more. Pick another." : undefined,
    tagline: need(f.tagline, "Add one line under the name."), note: need(f.note, "Add the short line for the collection tile."), burnLabel: need(f.burnLabel, "Add a badge such as 30 hr burn."),
    price: !f.price.trim() ? "Enter the price in rupees." : !(Number(f.price) >= 1 && Number(f.price) <= 500000) ? "Price must be between 1 and 5,00,000 rupees." : !Number.isInteger(Number(f.price)) ? "Use whole rupees, with no paise." : undefined,
    weightG: !f.weightG.trim() ? "Enter the packed weight in grams." : !(Number(f.weightG) >= 10 && Number(f.weightG) <= 20000) ? "Weight must be between 10 and 20,000 grams." : undefined,
    size: need(f.size, "Say the size or count, such as 150 g."), sku: f.sku && !/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(f.sku) ? "Use 3 to 24 capital letters, numbers or dashes." : undefined,
    slug: st.id === null && st.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(st.slug) ? "Use lowercase letters, numbers and dashes." : st.id === null && st.slug.length === 1 ? "Use at least 2 characters." : undefined,
    notesLabel: need(f.notesLabel, "Add a label such as Notes."), editorialAlt: need(f.editorialAlt, "Describe the wide photo in a few words."),
    story0: need(f.story[0], "Write the first paragraph of the story."), burn0: need(f.burn[0], "Add a heading."), burn1: need(f.burn[1], "Say how to burn or use it."), care0: need(f.care[0], "Add a heading."), care1: need(f.care[1], "Say how to look after it."),
    specs: f.specs.some((s) => s[0].trim() || s[1].trim()) ? undefined : "Add at least one detail, such as Burn time: 30 hours.",
    gallery: f.gallery.length ? undefined : "Add at least one photo.", single: f.scents.length ? undefined : need(f.single, "Write a short description."),
  };
  f.scents.forEach((s) => { e["n" + s] = need(f.notes[s], "Describe this fragrance."); });
  f.gallery.forEach((g, i) => { e["pl" + i] = need(g.label, "Give the photo a short name."); e["pa" + i] = need(g.alt, "Describe the photo."); });
  return Object.fromEntries(Object.entries(e).filter((x): x is [string, string] => !!x[1]));
}

export default function Editor({ api, say, names: FRAGRANCES, collections, nextId, state, setState, onDone }: { api: Api; say: Say; names: string[]; collections: Collection[]; nextId: number; state: EditState; setState: (s: null | EditState) => void; onDone: () => void }) {
  const { f } = state, isNew = state.id === null, ask = useConfirm();
  const [busy, setBusy] = useState(false), [up, setUp] = useState(false), [tried, setTried] = useState(false);
  const [init] = useState(() => JSON.stringify([f, state.active, state.slug])), dirty = JSON.stringify([f, state.active, state.slug]) !== init;
  const top = useRef<HTMLDivElement>(null);
  const errs = useMemo(() => problems(f, state, collections), [f, state, collections]);
  const show = (k: string) => (tried ? errs[k] : undefined);
  const leave = () => { if (!dirty || ask("Leave without saving? Your changes will be lost.")) setState(null); };
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => { e.preventDefault(); }; addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h); }, [dirty]);
  useEffect(() => { top.current?.scrollIntoView({ block: "start" }); }, []);
  const set = (patch: Partial<Form>) => setState({ ...state, f: { ...f, ...patch } });
  const txt = (k: "name" | "title" | "type" | "tagline" | "note" | "burnLabel" | "size" | "price" | "weightG" | "notesLabel" | "editorialAlt" | "single" | "tag" | "colour") => ({ value: (f[k] as string | undefined) ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [k]: e.target.value } as Partial<Form>) });
  const toggleIn = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUp(true);
    let gallery = f.gallery, cartImg = f.cartImg, editorial = f.editorial;
    for (const file of Array.from(files)) {
      if (gallery.length >= 8) { say("Up to 8 photos.", true); break; }
      const fd = new FormData(); fd.append("file", await shrink(file));
      const r = await api("/api/admin/upload", { method: "POST", body: fd });
      if (!r.ok) { say(r.data?.error === "not_an_image" ? "Use a JPG, PNG or WebP photo." : r.data?.error === "too_large" ? "That photo is too large." : "Upload failed. Try again.", true); continue; }
      gallery = [...gallery, { src: r.data.url, alt: "", label: "" }];
      cartImg ||= r.data.url; editorial ||= r.data.url;
    }
    setUp(false); set({ gallery, cartImg, editorial });
  }
  const [vidUp, setVidUp] = useState<number | null>(null);
  // A video goes straight to storage on a one-time link (too big for a normal request). The photo stays as its poster.
  async function addVideo(i: number, file: File | undefined) {
    if (!file) return;
    if (file.type !== "video/mp4" && file.type !== "video/webm") { say("Use an MP4 or WebM video.", true); return; }
    if (file.size > 15 * 1024 * 1024) { say("That video is over 15 MB. Shorten it or lower the quality.", true); return; }
    setVidUp(i);
    try {
      const r = await api("/api/admin/upload-video", { method: "POST", body: JSON.stringify({ type: file.type, size: file.size }) });
      if (!r.ok) { say(r.data?.error === "too_large" ? "That video is over 15 MB." : "Could not start the upload. Try again.", true); return; }
      const fd = new FormData(); fd.append("cacheControl", "31536000"); fd.append("", file);
      const put = await fetch(r.data.signedUrl, { method: "PUT", body: fd });
      if (!put.ok) { say("Video upload failed. Try again.", true); return; }
      photo(i, { video: r.data.url });
    } catch { say("Video upload failed. Check your connection and try again.", true); } finally { setVidUp(null); }
  }
  const photo = (i: number, patch: Partial<Form["gallery"][number]>) => set({ gallery: f.gallery.map((g, j) => (j === i ? { ...g, ...patch } : g)) });
  const move = (i: number, d: number) => { const g = [...f.gallery], j = i + d; if (j < 0 || j >= g.length) return; [g[i], g[j]] = [g[j], g[i]]; set({ gallery: g }); };
  const dropPhoto = (i: number) => { const gone = f.gallery[i].src; const g = f.gallery.filter((_, j) => j !== i); set({ gallery: g, cartImg: f.cartImg === gone ? g[0]?.src ?? "" : f.cartImg, editorial: f.editorial === gone ? g[0]?.src ?? "" : f.editorial }); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || up) return;
    if (Object.keys(errs).length) {
      setTried(true); say(`${Object.keys(errs).length === 1 ? "One thing needs" : Object.keys(errs).length + " things need"} fixing before this can be saved.`, true);
      requestAnimationFrame(() => document.querySelector<HTMLElement>(".adp-form .has-error input, .adp-form .has-error textarea, .adp-form .has-error select, .adp-form .adp-bad")?.scrollIntoView({ block: "center", behavior: "smooth" }));
      return;
    }
    setBusy(true);
    const data = toData(f);
    const r = isNew
      ? await api("/api/admin/products", { method: "POST", body: JSON.stringify({ slug: state.slug || slugOf(f.name), data, active: state.active }) })
      : await api("/api/admin/products", { method: "PUT", body: JSON.stringify({ id: state.id, data, active: state.active }) });
    setBusy(false);
    if (r.ok) { say(isNew ? (state.active ? "Product added. It will show on the site within a few minutes." : "Product added, hidden for now. Turn on Show in the shop when it is ready.") : "Saved. Live on the site within a few minutes."); setTried(false); onDone(); }
    else say(r.data?.error === "slug_taken" ? "That web address is already used by another product. Change it under Basics." : r.data?.error === "sku_taken" ? "That SKU is already used by another product. Change it under Pricing and cost." : r.data?.error === "unknown_collection" ? "Pick one of the collections." : `Could not save. Check the form${r.data?.detail ? ` (${r.data.detail})` : ""}.`, true);
  }
  const bad = (k: string) => (show(k) ? "adp-bad" : "");
  const wantsNotes = f.scents.length > 0;

  return <form className="adp-form" onSubmit={save} noValidate>
    <div ref={top} className="adp-top">
      <button type="button" className="adp-back" onClick={leave}><ArrowLeft size={16} aria-hidden="true" /> All products</button>
      <h2 className="adp-formtitle">{isNew ? "New product" : f.name || "Edit product"}</h2>
      {dirty && <StatusPill tone="warn">Unsaved changes</StatusPill>}
    </div>

    <div className="adx-block"><FormSection title="Basics" description="What it is called, and where it sits in the shop." columns={2}>
      <Field label="Name" required error={show("name")} hint="Shown in lists, the cart and orders."><input className="ad-in" maxLength={60} {...txt("name")} onChange={(e) => setState({ ...state, slug: isNew ? slugOf(e.target.value) : state.slug, f: { ...f, name: e.target.value, title: f.title === f.name ? e.target.value : f.title } })} /></Field>
      <Field label="Collection" required error={show("type")} hint="Decides the automatic SKU prefix."><select className="ad-in" value={f.type} onChange={(e) => set({ type: e.target.value })}><option value="" disabled>Choose a collection</option>{collections.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}{f.type && !collections.some((c) => c.name === f.type) && <option value={f.type}>{f.type} (not a collection, pick another)</option>}</select></Field>
      <Field label="Heading on the product page" required error={show("title")}><input className="ad-in" maxLength={60} {...txt("title")} /></Field>
      <Field label="Web address" error={show("slug")} hint={isNew ? "Made from the name. It cannot be changed after saving." : "Fixed once the product exists, so links keep working."}><input className="ad-in" value={state.slug} disabled={!isNew} onChange={(e) => setState({ ...state, slug: slugOf(e.target.value) })} placeholder="stone-candle" /></Field>
      <Field label="One line under the name" required error={show("tagline")}><input className="ad-in" maxLength={140} {...txt("tagline")} /></Field>
      <Field label="Short line on the collection tile" required error={show("note")}><input className="ad-in" maxLength={80} {...txt("note")} /></Field>
    </FormSection></div>

    <div className="adx-block"><FormSection title="Photos" description="The first photo leads the product page. Big photos are shrunk for you.">
      {show("gallery") && <p className="adx-field-err adp-bad" role="alert">{errs.gallery}</p>}
      <div className="adp-photos">{f.gallery.map((g, i) => <div className="adp-photo" key={g.src + i}>
        <div className="adp-photo-img"><img src={g.src} alt="" />{i === 0 && <span className="adp-first">Main</span>}{g.video && <span className="adp-vidtag"><Film size={12} aria-hidden="true" />Video</span>}</div>
        <Field label="Short name" error={show("pl" + i)}><input className="ad-in" placeholder="The vessel" maxLength={30} value={g.label} onChange={(e) => photo(i, { label: e.target.value })} /></Field>
        <Field label="Describe the photo" error={show("pa" + i)} hint="For people using screen readers."><input className="ad-in" maxLength={120} value={g.alt} onChange={(e) => photo(i, { alt: e.target.value })} /></Field>
        <label className="adp-chk"><input type="radio" name="cart" checked={f.cartImg === g.src} onChange={() => set({ cartImg: g.src, cartContain: !!g.contain })} />Use in cart and tiles</label>
        <label className="adp-chk"><input type="radio" name="edit" checked={f.editorial === g.src} onChange={() => set({ editorial: g.src })} />Use as the wide photo</label>
        <label className="adp-chk"><input type="checkbox" checked={!!g.contain} onChange={(e) => photo(i, { contain: e.target.checked })} />Show the whole image, no cropping</label>
        <div className="adp-vid">
          <label className={"adp-vidbtn" + (vidUp !== null ? " off" : "")}><Film size={15} aria-hidden="true" />{vidUp === i ? "Uploading..." : g.video ? "Replace video" : "Add a video"}<input type="file" accept="video/mp4,video/webm" hidden disabled={vidUp !== null} onChange={(e) => { addVideo(i, e.target.files?.[0]); e.target.value = ""; }} /></label>
          {g.video && <Button type="button" variant="outline" onClick={() => photo(i, { video: undefined })}>Remove video</Button>}
          <small>{g.video ? "Plays on a loop. The photo shows first and in the cart." : "Optional. MP4 or WebM, up to 15 MB, no sound needed."}</small>
        </div>
        <div className="adp-photo-acts">
          <Button type="button" variant="outline" size="icon" disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`} onClick={() => move(i, -1)}><ChevronLeft size={16} /></Button>
          <Button type="button" variant="outline" size="icon" disabled={i === f.gallery.length - 1} aria-label={`Move photo ${i + 1} later`} onClick={() => move(i, 1)}><ChevronRight size={16} /></Button>
          <Button type="button" variant="outline" className="adx-danger" aria-label={`Remove photo ${i + 1}`} onClick={() => dropPhoto(i)}><Trash2 size={15} />Remove</Button>
        </div>
      </div>)}
      <label className={"adp-add" + (up || f.gallery.length >= 8 ? " off" : "")}><ImagePlus size={22} aria-hidden="true" /><b>{up ? "Uploading..." : "Add photos"}</b><span>{f.gallery.length} of 8. JPG, PNG or WebP.</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={up || f.gallery.length >= 8} onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} /></label></div>
      <Field label="Describe the wide photo" required error={show("editorialAlt")} hint="One short sentence about what the wide photo shows."><input className="ad-in" maxLength={120} {...txt("editorialAlt")} /></Field>
    </FormSection></div>

    <div className="adx-block"><FormSection title="Scents and sizes" description="Tick the fragrances customers can choose. Leave all empty if there is no choice." columns={2}>
      <Field label="Size or count" required error={show("size")} hint="For example 150 g or 25 sticks."><input className="ad-in" maxLength={40} {...txt("size")} /></Field>
      <Field label="Label for the description" required error={show("notesLabel")} hint="For example Notes or Colour."><input className="ad-in" maxLength={20} {...txt("notesLabel")} /></Field>
      <div className="adp-span"><p className="adp-lab" id="adp-frag">Fragrances</p><div className="adp-pick" role="group" aria-labelledby="adp-frag">{FRAGRANCES.map((n, i) => <label key={n} className="adp-opt"><input type="checkbox" checked={f.scents.includes(i)} onChange={() => set({ scents: toggleIn(f.scents, i).sort() })} />{n}</label>)}</div></div>
      {wantsNotes ? f.scents.map((s) => <Field key={s} label={`${FRAGRANCES[s]}: ${f.notesLabel || "notes"}`} required error={show("n" + s)}><input className="ad-in" maxLength={300} value={f.notes[s] ?? ""} onChange={(e) => set({ notes: { ...f.notes, [s]: e.target.value } })} /></Field>)
        : <div className="adp-span"><Field label="Description" required error={show("single")}><input className="ad-in" maxLength={300} {...txt("single")} /></Field></div>}
    </FormSection></div>

    <div className="adx-block"><FormSection title="Pricing and cost" description="What customers pay, and what the courier needs to know." columns={3}>
      <Field label="Price, rupees" required error={show("price")} hint="Includes GST."><input className="ad-in" type="number" inputMode="numeric" min={1} max={500000} {...txt("price")} /></Field>
      <Field label="Packed weight, grams" required error={show("weightG")} hint="Product plus box."><input className="ad-in" type="number" inputMode="numeric" min={10} max={20000} {...txt("weightG")} /></Field>
      <Field label="SKU" error={show("sku")} hint="Leave empty for the automatic one. Each fragrance adds -F1 to -F5."><input className="ad-in" maxLength={24} placeholder={defaultSku(f.type, isNew ? "p" + nextId : state.id!, collections) + " (automatic)"} value={f.sku} onChange={(e) => set({ sku: e.target.value.toUpperCase() })} /></Field>
      <div className="adp-span"><InlineStatus tone="info">Cost price comes after saving</InlineStatus><p className="adx-field-hint">Open the product and fill in what each piece costs you. It only feeds the profit figures in Reports and customers never see it.</p></div>
    </FormSection></div>

    <div className="adx-block"><FormSection title="Stock" description="How many you have.">
      <InlineStatus tone="neutral" detail="Counts are kept on the Stock screen so every change is recorded. Until you set a number there, this product never shows as sold out.">{isNew ? "Set the count after you save" : "Change the count on the Stock screen"}</InlineStatus>
    </FormSection></div>

    <div className="adx-block"><FormSection title="Visibility" description="Whether shoppers can see it, and how it is labelled." columns={2}>
      <div className="adp-span adp-vis"><Switch id="adp-show" checked={state.active} onCheckedChange={(v) => setState({ ...state, active: v })} /><label htmlFor="adp-show"><b>{state.active ? "Showing in the shop" : "Hidden from the shop"}</b><span>{state.active ? "Anyone can find and buy it." : "Only you can see it here. Good while you set it up."}</span></label></div>
      <Field label="Burn badge" required error={show("burnLabel")} hint="For example 30 hr burn or Single piece."><input className="ad-in" maxLength={40} {...txt("burnLabel")} /></Field>
      <Field label="Extra badge" hint="Optional, for example New."><input className="ad-in" maxLength={20} {...txt("tag")} /></Field>
      <Field label="Colour" hint="Optional. Shoppers can filter by it."><input className="ad-in" maxLength={30} {...txt("colour")} /></Field>
      <div><p className="adp-lab" id="adp-rit">Good for</p><div className="adp-pick" role="group" aria-labelledby="adp-rit">{RITUALS.map((r) => <label key={r} className="adp-opt"><input type="checkbox" checked={f.rituals.includes(r)} onChange={() => set({ rituals: toggleIn(f.rituals, r) })} />{r}</label>)}</div></div>
    </FormSection></div>

    <div className="adx-block"><FormSection title="Details" description="The longer words on the product page." columns={2}>
      <div className="adp-span"><p className="adp-lab">Specifications</p>{show("specs") && <p className="adx-field-err adp-bad" role="alert">{errs.specs}</p>}
        <div className="adp-specs">{f.specs.map((s, i) => <div className="adp-spec" key={i}>
          <input className="ad-in" aria-label={`Detail ${i + 1} label`} placeholder="Burn time" maxLength={40} value={s[0]} onChange={(e) => set({ specs: f.specs.map((x, j) => (j === i ? [e.target.value, x[1]] : x)) })} />
          <input className="ad-in" aria-label={`Detail ${i + 1} value`} placeholder="30 hours" maxLength={240} value={s[1]} onChange={(e) => set({ specs: f.specs.map((x, j) => (j === i ? [x[0], e.target.value] : x)) })} />
          <Button type="button" variant="outline" size="icon" aria-label={`Remove detail ${i + 1}`} disabled={f.specs.length === 1} onClick={() => set({ specs: f.specs.filter((_, j) => j !== i) })}><Trash2 size={15} /></Button></div>)}</div>
        <Button type="button" variant="outline" disabled={f.specs.length >= 8} onClick={() => set({ specs: [...f.specs, ["", ""]] })}><Plus size={15} />Add a line</Button></div>
      <div className="adp-span"><Field label="Story, first paragraph" required error={show("story0")}><textarea className="ad-in ad-ta" rows={4} maxLength={900} value={f.story[0]} onChange={(e) => set({ story: [e.target.value, f.story[1]] })} /></Field></div>
      <div className="adp-span"><Field label="Story, second paragraph" hint="Optional."><textarea className="ad-in ad-ta" rows={4} maxLength={900} value={f.story[1]} onChange={(e) => set({ story: [f.story[0], e.target.value] })} /></Field></div>
      <Field label="How to burn or use: heading" required error={show("burn0")}><input className="ad-in" maxLength={40} value={f.burn[0]} onChange={(e) => set({ burn: [e.target.value, f.burn[1]] })} /></Field>
      <Field label="Care: heading" required error={show("care0")}><input className="ad-in" maxLength={40} value={f.care[0]} onChange={(e) => set({ care: [e.target.value, f.care[1]] })} /></Field>
      <Field label="How to burn or use: text" required error={show("burn1")}><textarea className="ad-in ad-ta" rows={3} maxLength={240} value={f.burn[1]} onChange={(e) => set({ burn: [f.burn[0], e.target.value] })} /></Field>
      <Field label="Care: text" required error={show("care1")}><textarea className="ad-in ad-ta" rows={3} maxLength={240} value={f.care[1]} onChange={(e) => set({ care: [f.care[0], e.target.value] })} /></Field>
    </FormSection></div>

    <div className="adp-savebar" role="region" aria-label="Save">
      <span className="adp-savemsg" role="status">{tried && Object.keys(errs).length ? `${Object.keys(errs).length} to fix before saving` : dirty ? "You have unsaved changes." : isNew ? "Fill in the form, then add it." : "No changes yet."}</span>
      <Button type="button" variant="outline" onClick={leave}>Cancel</Button>
      <Button type="submit" disabled={busy || up || (!dirty && !isNew)}>{busy ? "Saving..." : up ? "Uploading photos..." : isNew ? "Add product" : "Save changes"}</Button>
    </div>
  </form>;
}
