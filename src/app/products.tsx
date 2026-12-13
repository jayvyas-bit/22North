import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Search, Trash2, Boxes, Hammer, PackagePlus, SlidersHorizontal, History } from 'lucide-react'
import { useStore, stockOf, avgCost, inr, fmtQty, todayISO, addItem, adjustStock, addProduct, editProduct, setRecipeLines, recipeFor, canMake, productCost, PRODUCT_KINDS, KIND_TAX, archiveProduct } from './store'
import { ask, Shell, Button, Banner, Section, Stat, TextField, NumberField, SelectField, Chips, Save, HeaderBtn, Empty, go, back, num } from './ui'
import { run, placeOpts } from './pages'

const kindLabel = (k?: string) => { const l = PRODUCT_KINDS.find(x => x.id === k && x.id !== 'other')?.label; return l ? l + ' · ' : '' }

/* Segmented switch that joins the screens of one area. */
function Switch({ tabs, on }: { tabs: { id: string; label: string; to: string }[]; on: string }) {
  return <div className="flex gap-1 rounded-full bg-line/60 p-1">{tabs.map(t =>
    <button key={t.id} onClick={() => on !== t.id && go(t.to)} aria-pressed={on === t.id} className={`min-h-10 flex-1 rounded-full text-sm font-medium ${on === t.id ? 'bg-ink text-canvas' : 'text-muted'}`}>{t.label}</button>)}</div>
}
export const AreaSwitch = ({ on }: { on: 'products' | 'materials' | 'batches' }) =>
  <Switch on={on} tabs={[{ id: 'products', label: 'Products', to: '/products' }, { id: 'materials', label: 'Materials', to: '/stock' }, { id: 'batches', label: 'Batches', to: '/make' }]} />
export const SellSwitch = ({ on }: { on: 'sales' | 'customers' }) =>
  <Switch on={on} tabs={[{ id: 'sales', label: 'Sales', to: '/sell' }, { id: 'customers', label: 'Customers', to: '/sell/customers' }]} />

const pct = (n: number) => `${Math.round(n)}%`

export function ProductsPage({ path }: { path: string }) {
  const s = useStore(); const [q, setQ] = useState('')
  const rows = useMemo(() => s.products.filter(p => p.name.toLowerCase().includes(q.toLowerCase())), [s.products, q])
  return (
    <Shell title="Stock" path={path} action={<HeaderBtn onClick={() => go('/products/add')}>Product</HeaderBtn>}>
      <AreaSwitch on="products" />
      {s.products.length === 0
        ? <Empty icon={<Boxes size={28} />} title="No products yet" text="Add what you sell, with its price, GST and the materials it needs.">
          <Button onClick={() => go('/products/add')}>Add product</Button></Empty>
        : <>
          {s.products.length > 6 && <div className="relative"><Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input aria-label="Search products" value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className="w-full rounded-full bg-line/60 py-3 pr-4 pl-10 text-base placeholder:text-muted" /></div>}
          <div className="space-y-3">{rows.map(p => {
            const have = stockOf(s, p.itemId); const unit = s.items.find(i => i.id === p.itemId)?.unit ?? 'pcs'
            const cost = productCost(s, p); const can = canMake(s, p.itemId)
            const margin = cost != null && p.price > 0 ? (p.price - cost) / p.price * 100 : null
            return <button key={p.id} onClick={() => go('/products/' + p.id)} className="block w-full rounded-3xl border border-line bg-card p-4 text-left">
              <span className="flex items-start justify-between gap-3"><span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block text-sm text-muted">{kindLabel(p.kind)}{p.weightG ? fmtQty(p.weightG) + ' g · ' : ''}GST {p.gst}%{p.hsn ? ' · HSN ' + p.hsn : ''}</span></span>
                <span className="text-lg font-semibold tracking-tight">{inr(p.price)}</span></span>
              <span className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-sm">
                <span><span className="block text-xs text-muted">In stock</span><span className="font-medium">{fmtQty(have)} {unit}</span></span>
                <span><span className="block text-xs text-muted">Margin</span><span className="font-medium">{margin != null ? pct(margin) : '-'}</span></span>
                <span><span className="block text-xs text-muted">Can make</span><span className={`font-medium ${can === 0 ? 'text-warn' : ''}`}>{can != null ? fmtQty(can) : 'Bought in'}</span></span>
              </span></button>
          })}</div>
          {rows.length === 0 && <p className="py-6 text-center text-sm text-muted">Nothing matches.</p>}
        </>}
    </Shell>
  )
}

export function ProductPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const p = s.products.find(x => x.id === id)
  if (!p) return <Shell title="Product" path={path} sub><Empty icon={<Boxes size={28} />} title="Product not found" text="" /></Shell>
  const item = s.items.find(i => i.id === p.itemId); const unit = item?.unit ?? 'pcs'
  const r = recipeFor(s, p.itemId); const cost = productCost(s, p); const can = canMake(s, p.itemId)
  const margin = cost != null && p.price > 0 ? (p.price - cost) / p.price * 100 : null
  const places = s.places.map(pl => ({ pl, n: stockOf(s, p.itemId, pl.id) })).filter(x => x.n !== 0)
  const lines = (r?.lines ?? []).map(l => { const m = s.items.find(i => i.id === l.itemId); const have = stockOf(s, l.itemId); return { l, m, have, enough: l.qty > 0 ? Math.floor(have / l.qty + 1e-9) : 0 } })
  return (
    <Shell title={p.name} path={path} sub action={<HeaderBtn onClick={() => go('/products/' + id + '/edit')}>Edit</HeaderBtn>}>
      <div className="rounded-3xl border border-line bg-card p-4">
        <div className="text-[13px] text-muted">Selling price, before GST</div>
        <div className="text-3xl font-semibold tracking-tight">{inr(p.price)}</div>
        <div className="mt-1 text-sm text-muted">{kindLabel(p.kind)}GST {p.gst}%{p.hsn ? ' · HSN ' + p.hsn : ''} · {fmtQty(stockOf(s, p.itemId))} {unit} in stock</div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Profit each" value={cost != null ? inr(p.price - cost) : '-'} tone={cost != null && p.price < cost ? 'text-bad' : cost != null ? 'text-ok' : ''} />
        <Stat label="Margin" value={margin != null ? pct(margin) : '-'} tone={margin != null && margin < 0 ? 'text-bad' : ''} />
        <Stat label="Cost each" value={cost != null ? inr(cost) : '-'} />
        {r ? <Stat label="Can make now" value={can != null ? fmtQty(can) : '-'} tone={can === 0 ? 'text-warn' : ''} /> : <Stat label="In stock" value={`${fmtQty(stockOf(s, p.itemId))} ${unit}`} tone={item?.reorder != null && stockOf(s, p.itemId) <= item.reorder ? 'text-warn' : ''} />}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[...(r ? [{ t: 'Make', i: Hammer, to: '/make/batch?recipe=' + r.id }] : []), ...(r ? [] : [{ t: 'Buy', i: PackagePlus, to: '/costs/add?for=stock&item=' + p.itemId }]), { t: 'Adjust', i: SlidersHorizontal, to: '/stock/adjust?item=' + p.itemId }, { t: 'History', i: History, to: '/item/' + p.itemId }].slice(0, 3).map(a =>
          <button key={a.t} onClick={() => go(a.to)} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-card px-1 py-2.5 text-xs font-medium"><span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><a.i size={17} /></span>{a.t}</button>)}
      </div>
      {r && lines.length > 0 && <Section title="Materials used for 1">
        <div className="divide-y divide-line rounded-3xl border border-line bg-card px-4">{lines.map(x => <div key={x.l.itemId} className="flex min-h-12 items-center justify-between gap-3 py-2.5 text-sm"><span className="min-w-0 truncate font-medium">{x.m?.name}</span><span className="shrink-0 text-muted">{usedQty(x.l.qty, x.m?.unit)}</span></div>)}</div>
      </Section>}
      <Section title="Other costs per piece">
        {(p.extras ?? []).length > 0
          ? <div className="divide-y divide-line rounded-3xl border border-line bg-card px-4">{(p.extras ?? []).map((x, i) => <div key={i} className="flex min-h-12 items-center justify-between gap-3 py-2.5 text-sm"><span className="font-medium">{x.label}</span><span className="text-muted">{inr(x.amount)}</span></div>)}</div>
          : <button onClick={() => go('/products/' + id + '/edit')} className="w-full rounded-3xl border border-dashed border-line bg-card px-4 py-3.5 text-left text-sm text-muted">None added. Tap to add transport, labour, packaging.</button>}
      </Section>
      {places.length > 0 && s.places.length > 1 && <Section title="Where it is"><div className="divide-y divide-line rounded-3xl border border-line bg-card px-4">{places.map(x => <div key={x.pl.id} className="flex min-h-12 items-center justify-between text-sm"><span>{x.pl.name}</span><span className="font-medium">{fmtQty(x.n)} {unit}</span></div>)}</div></Section>}
    </Shell>
  )
}

/* Shows 0.15 kg as 150 g and 0.05 L as 50 ml, so small amounts read naturally. */
const usedQty = (q: number, u?: string) => u === 'kg' && q < 1 ? `${fmtQty(q * 1000)} g` : u === 'L' && q < 1 ? `${fmtQty(q * 1000)} ml` : `${fmtQty(q)} ${u ?? ''}`.trim()

type L = { itemId: string; qty: string; u?: string }
type X = { label: string; amount: string }
/* Materials can be entered in the smaller or larger unit; they are stored in the unit the material is counted in. */
const SIZES: Record<string, string[]> = { kg: ['kg', 'g'], g: ['g', 'kg'], L: ['L', 'ml'], ml: ['ml', 'L'] }
const toBase = (qty: number, u: string | undefined, base: string) => !u || u === base ? qty : (base === 'kg' && u === 'g') || (base === 'L' && u === 'ml') ? qty / 1000 : (base === 'g' && u === 'kg') || (base === 'ml' && u === 'L') ? qty * 1000 : qty
const EXTRA_LABELS = ['Transport', 'Labour', 'Packaging', 'Electricity']
export function ProductFormPage({ path, id }: { path: string; id?: string }) {
  const s = useStore(); const p = id ? s.products.find(x => x.id === id) : undefined
  const r0 = p ? recipeFor(s, p.itemId) : undefined
  const mats = s.items.filter(i => !i.archived && i.type !== 'finished_good')
  const [kind, setKind] = useState(p?.kind ?? (p ? 'other' : 'candle')); const [name, setName] = useState(p?.name ?? ''); const [price, setPrice] = useState(p ? String(p.price) : ''); const [gst, setGst] = useState(p ? String(p.gst) : KIND_TAX.candle.gst); const [hsn, setHsn] = useState(p?.hsn ?? (p ? '' : KIND_TAX.candle.hsn))
  const [unit, setUnit] = useState('pcs'); const [reorder, setReorder] = useState(''); const [open, setOpen] = useState(''); const [where, setWhere] = useState(s.places.find(x => x.isHub)?.id ?? s.places[0]?.id ?? '')
  const [lines, setLines] = useState<L[]>(r0?.lines.map(l => ({ itemId: l.itemId, qty: String(l.qty) })) ?? [])
  const [wt, setWt] = useState(p?.weightG != null ? String(p.weightG) : '')
  const [extras, setExtras] = useState<X[]>(p?.extras?.map(x => ({ label: x.label, amount: String(x.amount) })) ?? [])
  const [err, setErr] = useState('')
  const [nm, setNm] = useState<{ name: string; unit: string } | null>(null)
  const snap = JSON.stringify([name, price, kind, lines, extras, wt]); const first = useRef(snap); const dirty = snap !== first.current
  useEffect(() => { if (!dirty) return; const f = (e: BeforeUnloadEvent) => { e.preventDefault() }; window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f) }, [dirty])
  if (id && !p) return <Shell title="Edit product" path={path} sub><Empty icon={<Boxes size={28} />} title="Product not found" text="" /></Shell>
  const fresh = !p
  const setL = (i: number, c: Partial<L>) => setLines(ls => ls.map((l, j) => j === i ? { ...l, ...c } : l))
  const baseOf = (id: string) => s.items.find(x => x.id === id)?.unit ?? 'pcs'
  const qtyBase = (l: L) => toBase(num(l.qty), l.u, baseOf(l.itemId))
  const used0 = lines.filter(l => l.itemId && num(l.qty) > 0)
  const costs = used0.map(l => { const c = avgCost(s, l.itemId); return c == null ? undefined : qtyBase(l) * c })
  const extraList = extras.filter(x => num(x.amount) > 0).map(x => ({ label: x.label.trim() || 'Other', amount: num(x.amount) }))
  const extraSum = extraList.reduce((a, x) => a + x.amount, 0)
  const unknown = costs.some(c => c === undefined)
  const makeCost = costs.reduce<number>((a, c) => a + (c ?? 0), 0) + extraSum
  const pr = num(price); const profit = pr - makeCost; const margin = pr > 0 ? profit / pr * 100 : 0
  const save = () => {
    const nm = name.trim()
    if (!nm) return setErr('Enter the product name.')
    if (price === '' || !(num(price) >= 0)) return setErr('Enter the selling price.')
    const used = lines.filter(l => l.itemId || l.qty !== '')
    if (used.some(l => !l.itemId || !(num(l.qty) > 0))) return setErr('Each material needs a name and an amount above 0.')
    if (new Set(used.map(l => l.itemId)).size !== used.length) return setErr('A material is listed twice. Combine them into one line.')
    const gstV = kind === 'other' ? num(gst) : num(KIND_TAX[kind].gst); const hsnV = (KIND_TAX[kind].hsn && kind !== 'other' ? KIND_TAX[kind].hsn : hsn.trim()) || undefined
    const rl = used.map(l => ({ itemId: l.itemId, qty: +qtyBase(l).toFixed(6) }))
    run(async () => {
      if (p) { await editProduct(p.id, { name: nm, price: num(price), gst: gstV, hsn: hsnV, kind, extras: extraList.length || p.extras?.length ? extraList : undefined, weightG: num(wt) > 0 ? num(wt) : undefined, hadWeight: p.weightG != null }); await setRecipeLines(p.itemId, nm, rl); return }
      const itemId = await addItem({ name: nm, type: 'finished_good', unit, reorder: reorder === '' ? undefined : num(reorder) })
      if (num(open) > 0 && where) await adjustStock({ itemId, placeId: where, qty: num(open), note: 'Opening stock', date: todayISO() })
      await addProduct({ name: nm, itemId, price: num(price), gst: gstV, hsn: hsnV, kind, extras: extraList, weightG: num(wt) > 0 ? num(wt) : undefined })
      await setRecipeLines(itemId, nm, rl)
    }, p ? 'Saved' : 'Product added', () => back('/products'), setErr)
  }
  return (
    <Shell title={p ? 'Edit product' : 'Add product'} path={path} sub onBack={() => dirty ? ask({ title: 'Leave without saving?', text: 'Your changes to this product will be lost.', ok: 'Leave', danger: true }).then(y => { if (y) back('/products') }) : back('/products')}
      action={p ? <button aria-label="Remove product" onClick={() => ask({ title: 'Remove this product?', text: 'It is hidden from the lists and invoices. Past invoices and stock history are kept.', ok: 'Remove', danger: true }).then(yes => { if (yes) run(() => archiveProduct(p.id), 'Product removed', () => back('/products'), setErr) })} className="grid size-10 place-items-center rounded-full border border-line bg-card text-bad"><Trash2 size={17} /></button> : undefined}>
      <TextField label="Product name" value={name} onChange={setName} placeholder="Rose candle 200g" />
      <Chips label="Type" value={kind} onChange={k => { setKind(k); if (!p) { setGst(KIND_TAX[k].gst); setHsn(KIND_TAX[k].hsn) } }} options={PRODUCT_KINDS.map(k => ({ value: k.id, label: k.label }))} />
      <NumberField label="Net weight (optional)" suffix="g" value={wt} onChange={setWt} />
      <NumberField label="Selling price, before GST" prefix="₹" value={price} onChange={setPrice} />
      {kind === 'other'
        ? <Chips label="GST rate" value={gst} onChange={setGst} options={['0', '5', '12', '18', '28'].map(g => ({ value: g, label: g + '%' }))} />
        : <div className="rounded-2xl border border-line bg-card px-4 py-3"><div className="flex justify-between font-medium"><span>GST</span><span>{KIND_TAX[kind].gst}%{KIND_TAX[kind].hsn ? ' · HSN ' + KIND_TAX[kind].hsn : ''}</span></div><p className="mt-1 text-sm text-muted">{KIND_TAX[kind].note}</p></div>}
      {(kind === 'other' || !KIND_TAX[kind].hsn) && <TextField label="HSN code (optional)" value={hsn} onChange={setHsn} />}
      {fresh && <>
        <Chips label="Counted in" value={unit} onChange={setUnit} options={['pcs', 'box', 'set', 'kg', 'L'].map(u => ({ value: u, label: u }))} />
        <div className="grid grid-cols-2 gap-3"><NumberField label="In stock now" value={open} onChange={setOpen} suffix={unit} /><NumberField label="Low stock alert" value={reorder} onChange={setReorder} suffix={unit} /></div>
        {num(open) > 0 && s.places.length > 1 && <SelectField label="Kept at" value={where} onChange={setWhere} options={placeOpts(s)} />}
      </>}
      <Section title="Materials for 1 piece">
        {mats.length === 0 && <Banner>No materials yet. Add them in Materials first, or save the product now and come back.</Banner>}
        {lines.map((l, i) => { const m = mats.find(x => x.id === l.itemId); const sizes = m ? SIZES[m.unit] : undefined; const cur = l.u ?? m?.unit
          return <div key={i} className="space-y-2 rounded-2xl border border-[#ddd3c8] bg-[#ece5dc] p-3 dark:border-line dark:bg-white/5">
            <div className="flex items-end gap-2"><div className="min-w-0 flex-1"><SelectField hideLabel label="Material" value={l.itemId} onChange={v => setL(i, { itemId: v, u: undefined })} placeholder="Choose material" options={mats.map(x => ({ value: x.id, label: x.name }))} /></div>
              <button aria-label="Remove material" onClick={() => (l.itemId || l.qty ? ask({ title: 'Remove this material?', text: (m?.name ?? 'This line') + ' will be taken out of the recipe. Nothing is saved until you tap Save.', ok: 'Remove', danger: true }) : Promise.resolve(true)).then(y => { if (y) setLines(ls => ls.filter((_, j) => j !== i)) })} className="grid size-12 shrink-0 place-items-center text-muted"><Trash2 size={18} /></button></div>
            <div className="flex items-end gap-2"><div className="flex-1"><NumberField hideLabel label="Amount" value={l.qty} onChange={v => setL(i, { qty: v })} suffix={m && !sizes ? m.unit : undefined} hint={m && num(l.qty) > 0 ? (avgCost(s, m.id) != null ? inr(qtyBase(l) * avgCost(s, m.id)!) + ' per piece' : 'No purchase recorded yet') : undefined} /></div>
              {sizes && <button type="button" aria-label={`Unit: ${cur}. Tap to switch to ${sizes.find(u => u !== cur)}`} onClick={() => setL(i, { u: sizes.find(u => u !== cur) })} className="mb-[1.6rem] min-h-12 w-16 shrink-0 rounded-2xl border border-line bg-card text-base font-medium">{cur}<span className="ml-1 text-xs text-muted">⇄</span></button>}</div>
          </div> })}
        <div className="grid grid-cols-2 gap-2">
          {mats.length > 0 && <Button kind="ghost" onClick={() => setLines(ls => [...ls, { itemId: '', qty: '' }])}><span className="inline-flex items-center gap-2"><Plus size={16} />Add material</span></Button>}
          <Button kind="ghost" onClick={() => setNm({ name: '', unit: 'kg' })}><span className="inline-flex items-center gap-2"><Plus size={16} />New material</span></Button>
        </div>
        {nm && <div className="space-y-3 rounded-2xl border border-line bg-card p-3">
          <TextField label="New material name" value={nm.name} onChange={v => setNm({ ...nm, name: v })} placeholder="Beeswax" />
          <Chips label="Bought by" value={nm.unit} onChange={v => setNm({ ...nm, unit: v })} options={['kg', 'L', 'pcs'].map(u => ({ value: u, label: u }))} />
          <div className="grid grid-cols-2 gap-2"><Button kind="ghost" onClick={() => setNm(null)}>Cancel</Button>
            <Button onClick={() => { const n = nm.name.trim(); if (!n) return setErr('Enter the material name.'); setErr(''); run(async () => { const iid = await addItem({ name: n, type: 'raw_material', unit: nm.unit }); setLines(ls => [...ls, { itemId: iid, qty: '' }]); setNm(null) }, 'Material added', () => {}, setErr) }}>Add</Button></div>
          <p className="text-sm text-muted">Record its purchase in Stock to get its cost.</p>
        </div>}
        <p className="text-sm text-muted">What one piece uses. Tap the unit to switch between g and kg, or ml and L.</p>
      </Section>
      <Section title="Other costs per piece">
        {extras.map((x, i) => <div key={i} className="flex items-center gap-2">
          <div className="flex-1"><TextField hideLabel label="Cost name" value={x.label} onChange={v => setExtras(es => es.map((e, j) => j === i ? { ...e, label: v } : e))} placeholder="Name of cost" /></div>
          <div className="w-28"><NumberField hideLabel label="Cost per piece" prefix="₹" value={x.amount} onChange={v => setExtras(es => es.map((e, j) => j === i ? { ...e, amount: v } : e))} /></div>
          <button aria-label="Remove cost" onClick={() => (x.amount ? ask({ title: 'Remove this cost?', text: (x.label || 'This cost') + ' will be taken out. Nothing is saved until you tap Save.', ok: 'Remove', danger: true }) : Promise.resolve(true)).then(y => { if (y) setExtras(es => es.filter((_, j) => j !== i)) })} className="grid size-12 shrink-0 place-items-center text-muted"><Trash2 size={18} /></button>
        </div>)}
        <Chips label="Add a cost" value="" onChange={v => setExtras(es => [...es, { label: v === 'Other' ? '' : v, amount: '' }])} options={[...EXTRA_LABELS.filter(l => !extras.some(x => x.label === l)), 'Other'].map(l => ({ value: l, label: l }))} />
        <p className="text-sm text-muted">Added to the making cost of each piece.</p>
      </Section>
      {(used0.length > 0 || extraSum > 0) && <Section title="Cost and profit per piece">
        <div className="space-y-2 rounded-3xl border border-line bg-card p-4 text-sm">
          {used0.map((l, i) => <div key={i} className="flex justify-between gap-3"><span className="text-muted">{s.items.find(x => x.id === l.itemId)?.name}</span><span>{costs[i] == null ? 'no cost yet' : inr(costs[i]!)}</span></div>)}
          {extraList.map((x, i) => <div key={'x' + i} className="flex justify-between gap-3"><span className="text-muted">{x.label}</span><span>{inr(x.amount)}</span></div>)}
          <div className="flex justify-between gap-3 border-t border-line pt-2 font-medium"><span>Making cost</span><span>{inr(makeCost)}{unknown ? '+' : ''}</span></div>
          {pr > 0 && <>
            <div className="flex justify-between gap-3"><span className="text-muted">Selling price</span><span>{inr(pr)}</span></div>
            <div className="flex justify-between gap-3 text-base font-semibold"><span>Profit per piece</span><span className={profit < 0 ? 'text-bad' : 'text-ok'}>{inr(profit)} · {Math.round(margin)}%</span></div>
          </>}
          {unknown && <p className="text-warn">Some materials have no purchase yet, so the real cost is higher.</p>}
        </div>
      </Section>}
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save} above={(used0.length > 0 || extraSum > 0) && pr > 0 ? <div className="mb-2 flex items-center justify-between rounded-2xl bg-card px-4 py-2 text-sm"><span className="text-muted">Cost {inr(makeCost)}{unknown ? '+' : ''}</span><span className={`font-semibold ${profit < 0 ? 'text-bad' : 'text-ok'}`}>Profit {inr(profit)} · {Math.round(margin)}%</span></div> : undefined}>{p ? 'Save changes' : 'Save product'}</Save>
    </Shell>
  )
}
