import { useMemo, useState } from 'react'
import { Receipt, Printer, Hammer, Trash2, Boxes, Plus, MapPin, Users, Download, Upload, AlertTriangle, PackagePlus, ArrowLeftRight, SlidersHorizontal, Wallet, Search, Check, ChevronRight, Pencil } from 'lucide-react'
import { useStore, refundedOn, stockOf, putIn, avgCost, inr, fmtQty, todayISO, ITEM_TYPES, addPartner, removePartner, addPlace, addItem, editItem, deleteItem, itemIsUnused, receiveStock, adjustStock, moveStock, addLedger, addRecipe, logBatch, planBatch, invoiceTotals, saveBusiness, addProduct, addCustomer, createInvoice, addOfflineSale, addExpense, recordPayment, balanceOf, paidOn, monthReport, monthsWithData, shares, isBill, repeatsDue, addRepeats, remote, renamePartner, undoLedger, isUndo, isUndone, exportBackup, importBackup, type ItemType } from './store'
import { CancelInvoiceBox } from './pages2'
import { useAccount } from '../auth'
import { Shell, Button, Banner, Section, List, RowLink, Empty, Stat, TextField, NumberField, SelectField, Chips, Fold, Save, HeaderBtn, ask, toast, go, back, num } from './ui'

const typeLabel = (t: ItemType) => ITEM_TYPES.find(x => x.id === t)?.label ?? t
export const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const KIND: Record<string, string> = { receipt: 'Purchase', adjustment: 'Stock correction', transfer_out: 'Sent to another place', transfer_in: 'Received from another place', issue_to_batch: 'Used in making', batch_output: 'Made', dispatch: 'Sold on invoice', offline_sale: 'Shop or cash sale', giveaway: 'Gift or sample', return: 'Customer return' }
/** "Added by Gaurang, 13 Dec, 4:20 pm" so every entry can be traced to a person and a time. */
export const trace = (s: { partners: { id: string; name: string }[] }, by?: string, ts?: string) => {
  const who = by ? s.partners.find(x => x.id === by)?.name : undefined
  const when = ts ? new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/ (am|pm)/i, m => m.toLowerCase()) : ''
  return who || when ? `Added by ${who ?? 'someone'}${when ? ', ' + when : ''}` : undefined
}
export const run = async (fn: () => unknown, ok: string, then: () => void, setErr: (e: string) => void) => { try { await fn(); toast(ok); then() } catch (e) { setErr((e as Error).message) } }

/* ---------- Home ---------- */
export function HomePage({ path }: { path: string }) {
  const s = useStore()
  const active = s.items.filter(i => !i.archived)
  const low = active.filter(i => i.reorder != null && stockOf(s, i.id) <= i.reorder)
  const mo = todayISO().slice(0, 7)
  const rep = monthReport(s, mo); const sales = rep.sales - rep.returned; const costs = rep.costs
  const bills = s.expenses.filter(isBill); const billsTotal = bills.reduce((a, b) => a + b.amount, 0)
  const owed = s.invoices.reduce((a, i) => a + balanceOf(s, i), 0)
  const monthKey = (back: number) => { const d = new Date(mo + '-01T00:00:00'); d.setMonth(d.getMonth() - back); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') }
  const trend = [5, 4, 3, 2, 1, 0].map(b => { const k = monthKey(b); const r = monthReport(s, k); return { k, label: new Date(k + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short' }), sales: r.sales - r.returned, costs: r.costs, net: r.net } })
  const prev = trend[4]; const delta = rep.net - prev.net; const hasPrev = prev.sales || prev.costs
  const peak = Math.max(1, ...trend.map(t => Math.max(t.sales, t.costs)))
  const stockValue = Math.round(active.reduce((a, i) => a + Math.max(0, stockOf(s, i.id)) * (avgCost(s, i.id) ?? 0), 0))
  const sold: Record<string, { n: string; qty: number; amt: number }> = {}
  s.invoices.filter(i => !i.cancelled && i.date.startsWith(mo)).forEach(i => i.lines.forEach(l => { const o = sold[l.productId] ??= { n: l.desc, qty: 0, amt: 0 }; o.qty += l.qty; o.amt += l.qty * l.price }))
  s.offlineSales.filter(o => o.date.startsWith(mo)).forEach(o => { const x = sold[o.productId] ??= { n: s.products.find(p => p.id === o.productId)?.name ?? 'Product', qty: 0, amt: 0 }; x.qty += o.qty; x.amt += o.qty * o.price })
  const top = Object.values(sold).sort((a, b) => b.amt - a.amt).slice(0, 4)
  const topMax = Math.max(1, ...top.map(t => t.amt))
  const recent = [
    ...s.invoices.filter(i => !i.cancelled).map(i => ({ d: i.date, t: 'Invoice ' + i.number, sub: s.customers.find(c => c.id === i.customerId)?.name ?? '', v: i.total, to: '/sell', plus: true })),
    ...s.offlineSales.map(o => ({ d: o.date, t: 'Shop sale', sub: o.whereSold, v: o.qty * o.price, to: '/sell', plus: true })),
    ...s.expenses.map(e => ({ d: e.date, t: e.category, sub: e.vendor ?? '', v: e.amount, to: '/costs', plus: false })),
  ].sort((a, b) => b.d.localeCompare(a.d)).slice(0, 3)
  const acct = useAccount()
  const me = acct ? s.partners.find(x => x.id === acct.id)?.name : undefined
  const first = (me && me !== acct?.email ? me : acct?.email.split('@')[0] ?? '').split(/[ .]/)[0]
  const setup = [
    { t: 'Add your partners', done: s.partners.length > 1, to: '/partners/add' },
    { t: 'Add a place for stock', done: s.places.length > 0, to: '/places/add' },
    { t: 'Add items and materials', done: active.length > 0, to: '/stock/add' },
    { t: 'Fill business details', done: !!s.business?.name, to: '/more/business' },
    { t: 'Record your first purchase', done: s.movements.length > 0, to: '/stock' },
  ]
  const todo = setup.filter(x => !x.done)
  const hello = first ? `Hi, ${first[0].toUpperCase()}${first.slice(1)}` : 'Home'
  return (
    <Shell title={hello} path={path}>
      <button type="button" onClick={() => go('/report')} className="w-full rounded-[2rem] bg-ink p-6 text-left text-canvas transition-transform active:scale-[.99]">
        <div className="flex items-center justify-between text-sm opacity-70"><span>Profit this month</span><ChevronRight size={16} /></div>
        <div className={`mt-2 text-4xl font-semibold tracking-tight ${rep.net < 0 ? 'text-[#f87171]' : ''}`}>{inr(rep.net)}</div>
        {hasPrev ? <div className="mt-1 text-sm opacity-70">{delta >= 0 ? 'Up' : 'Down'} {inr(Math.abs(delta))} from last month</div> : null}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-sm">
          <div><div className="opacity-60">Sales</div><div className="mt-0.5 text-lg font-medium">{inr(sales)}</div></div>
          <div><div className="opacity-60">Expenses</div><div className="mt-0.5 text-lg font-medium">{inr(costs)}</div></div>
        </div>
      </button>
      <div className="grid grid-cols-4 gap-2">
        {[{ t: 'Invoice', i: Receipt, to: '/sell/invoice' }, { t: 'Shop sale', i: Plus, to: '/sell/offline' }, { t: 'Add cost', i: Wallet, to: '/costs/add' }, { t: 'Buy stock', i: PackagePlus, to: '/costs/add?for=stock' }].map(a => (
          <button key={a.t} onClick={() => go(a.to)} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-card px-1 py-3 text-center text-xs font-medium transition-transform active:scale-[.97]"><span className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand"><a.i size={20} /></span>{a.t}</button>
        ))}
      </div>
      {todo.length > 0 && <section aria-label="Get started" className="rounded-3xl border border-line bg-card p-4">
        <div className="flex items-center justify-between"><h2 className="text-sm font-medium">Get started</h2><span className="text-xs text-muted">{setup.length - todo.length} of {setup.length} done</span></div>
        <div className="mt-3 divide-y divide-line">{setup.map(x => <button key={x.t} type="button" disabled={x.done} onClick={() => go(x.to)} className="flex min-h-12 w-full items-center gap-3 text-left text-sm disabled:opacity-50"><span className={`grid size-6 place-items-center rounded-full border ${x.done ? 'border-ok bg-ok text-white' : 'border-line'}`}>{x.done && <Check size={14} />}</span><span className={x.done ? 'line-through' : 'font-medium'}>{x.t}</span></button>)}</div>
      </section>}
      {(sales > 0 || costs > 0 || trend.some(t => t.sales || t.costs)) && <section aria-label="Last 6 months" className="rounded-3xl border border-line bg-card p-4">
        <div className="flex items-center justify-between"><h2 className="text-sm font-medium">Last 6 months</h2>
          <span className="flex gap-3 text-xs text-muted"><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-brand" />Sales</span><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-line" />Expenses</span></span></div>
        <div className="mt-4 flex h-32 items-end gap-2">{trend.map(t => (
          <div key={t.k} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <div className="flex h-full w-full items-end justify-center gap-1">
              <div className="w-3 rounded-t-md bg-brand" style={{ height: Math.max(t.sales ? 4 : 2, t.sales / peak * 100) + '%' }} />
              <div className="w-3 rounded-t-md bg-line" style={{ height: Math.max(t.costs ? 4 : 2, t.costs / peak * 100) + '%' }} />
            </div>
            <span className="text-xs text-muted">{t.label}</span>
          </div>))}</div>
      </section>}
      <div className="grid grid-cols-2 gap-3">
        <Stat label="To receive" value={inr(owed)} tone={owed > 0 ? 'text-warn' : ''} onClick={() => go('/owed')} />
        <Stat label="Stock value" value={inr(stockValue)} onClick={() => go('/stock')} />
      </div>
      {billsTotal > 0 && <List><RowLink title="Bills to pay" sub={`${bills.length} waiting`} right={<span className="font-medium text-warn">{inr(billsTotal)}</span>} onClick={() => go('/bills')} icon={<Wallet size={18} />} /></List>}
      {low.length > 0 && (
        <Section title="Low stock">
          <List>{low.map(i => <RowLink key={i.id} title={i.name} right={<span className="font-medium text-warn">{fmtQty(stockOf(s, i.id))} {i.unit}</span>} onClick={() => go('/item/' + i.id)} icon={<AlertTriangle size={16} />} />)}</List>
        </Section>
      )}
      {top.length > 0 && <Section title="Top sellers this month"><div className="space-y-3 rounded-3xl border border-line bg-card p-4">{top.map(t => (
        <div key={t.n}><div className="flex justify-between text-sm"><span className="truncate font-medium">{t.n}</span><span>{inr(t.amt)}</span></div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: Math.max(4, t.amt / topMax * 100) + '%' }} /></div>
          <div className="mt-1 text-xs text-muted">{fmtQty(t.qty)} sold</div></div>))}</div></Section>}
      {recent.length > 0 && <Section title="Recent activity"><List>{recent.map((r, i) => <RowLink key={i} title={r.t} sub={`${fmtDate(r.d)}${r.sub ? ' · ' + r.sub : ''}`} right={<span className={r.plus ? 'text-ok' : ''}>{r.plus ? '+' : '-'}{inr(r.v)}</span>} />)}</List></Section>}
    </Shell>
  )
}

/* ---------- Stock ---------- */
export function StockPage({ path }: { path: string }) {
  const s = useStore()
  const [q, setQ] = useState(''); const [t, setT] = useState('all')
  const live = s.items.filter(i => !i.archived)
  const rows = useMemo(() => live.filter(i => (t === 'all' || i.type === t) && i.name.toLowerCase().includes(q.toLowerCase())), [s.items, q, t])
  const low = live.filter(i => i.reorder != null && stockOf(s, i.id) <= i.reorder).length
  const add = <div className="flex items-center gap-2">
    <button onClick={() => go('/costs/add?for=stock')} className="flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-medium text-on-brand"><PackagePlus size={16} />Buy</button>
    <button aria-label="Add item" onClick={() => go('/stock/add')} className="grid size-10 place-items-center rounded-full border border-line bg-card text-ink"><Plus size={18} /></button></div>
  return (
    <Shell title="Stock" path={path} action={live.length ? add : undefined}>
      {live.length === 0
        ? <Empty icon={<Boxes size={28} />} title="No items yet" text="Add the materials and products you keep, then record what you have bought."><Button onClick={() => go('/stock/add')}>Add item</Button></Empty>
        : <>
          {low > 0 && <p className="-mt-2 text-sm font-medium text-warn">{low} running low</p>}
          <div className="relative"><Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input aria-label="Search stock" value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className="w-full rounded-full bg-line/60 py-3 pr-4 pl-10 text-base placeholder:text-muted" /></div>
          <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">{[{ id: 'all', label: 'All' }, ...ITEM_TYPES].map(o => <button key={o.id} onClick={() => setT(o.id)} className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-medium ${t === o.id ? 'bg-ink text-canvas' : 'text-muted'}`}>{o.label}</button>)}</div>
          {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted">Nothing matches.</p>
            : <div className="grid grid-cols-2 gap-3">{rows.map(i => { const n = stockOf(s, i.id); const isLow = i.reorder != null && n <= i.reorder
              return <button key={i.id} onClick={() => go('/item/' + i.id)} className="flex min-h-36 flex-col justify-between rounded-3xl border border-line bg-card p-4 text-left">
                <span><span className="line-clamp-2 text-sm font-medium">{i.name}</span><span className="mt-0.5 block text-xs text-muted">{typeLabel(i.type)}</span>{isLow && <span className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-warn"><span aria-hidden className="size-1.5 rounded-full bg-warn" />Running low</span>}</span>
                <span><span className="text-2xl font-semibold tracking-tight">{fmtQty(n)}</span> <span className="text-sm text-muted">{i.unit}</span></span>
              </button> })}</div>}
        </>}
    </Shell>
  )
}

export function AddItemPage({ path }: { path: string }) {
  const [name, setName] = useState(''); const [type, setType] = useState<ItemType>('raw_material'); const [unit, setUnit] = useState('kg'); const [reorder, setReorder] = useState(''); const [err, setErr] = useState('')
  const save = () => {
    if (!name.trim()) return setErr('Give the item a name.')
    let iid = ''
    run(async () => { iid = await addItem({ name: name.trim(), type, unit, reorder: reorder === '' ? undefined : num(reorder) }) }, 'Item added', () => back(qs().get('from') === 'cost' ? '/costs/add?for=stock&item=' + iid : '/stock'), setErr)
  }
  return (
    <Shell title="Add item" path={path} sub>
      <TextField label="Name" value={name} onChange={setName} placeholder="Soy wax" error={err} />
      <Chips label="Type" value={type} onChange={v => setType(v as ItemType)} options={ITEM_TYPES.map(t => ({ value: t.id, label: t.label }))} />
      <Chips label="Counted in" value={unit} onChange={setUnit} options={['kg', 'g', 'L', 'ml', 'pcs', 'box'].map(u => ({ value: u, label: u }))} />
      <NumberField label="Tell me when it falls to" hint="Optional. Shows a low stock flag." value={reorder} onChange={setReorder} suffix={unit} />
      <Save onClick={save}>Save item</Save>
    </Shell>
  )
}

export function EditItemPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const item = s.items.find(i => i.id === id)
  const [name, setName] = useState(item?.name ?? ''); const [type, setType] = useState<ItemType>(item?.type ?? 'raw_material'); const [reorder, setReorder] = useState(item?.reorder != null ? String(item.reorder) : ''); const [err, setErr] = useState('')
  if (!item) return <Shell title="Edit item" path={path} sub><Empty icon={<Boxes size={28} />} title="Item not found" text="" /></Shell>
  return (
    <Shell title="Edit item" path={path} sub>
      <TextField label="Name" value={name} onChange={setName} error={err} />
      <Chips label="Type" value={type} onChange={v => setType(v as ItemType)} options={ITEM_TYPES.map(t => ({ value: t.id, label: t.label }))} />
      <NumberField label="Tell me when it falls to" hint={`Optional. Counted in ${item.unit}, which cannot change once stock is recorded.`} value={reorder} onChange={setReorder} suffix={item.unit} />
      <Save onClick={() => run(() => editItem(id, { name, type, reorder: reorder === '' ? undefined : num(reorder) }), 'Saved', () => back('/item/' + id), setErr)}>Save changes</Save>
    </Shell>
  )
}

export function ItemPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const item = s.items.find(i => i.id === id)
  if (!item) return <Shell title="Item" path={path} sub><Empty icon={<Boxes size={28} />} title="Item not found" text="It may have been removed." /></Shell>
  const places = s.places.map(p => ({ p, n: stockOf(s, id, p.id) })).filter(x => x.n !== 0)
  const asc = s.movements.filter(m => m.itemId === id)
  const hist = asc.slice().reverse()
  const cost = avgCost(s, id)
  const have = stockOf(s, id)
  const low = item.reorder != null && have <= item.reorder
  const value = cost != null ? Math.max(0, have) * cost : null
  const total = places.reduce((a, x) => a + Math.max(0, x.n), 0) || 1
  let run = 0; const pts = asc.map(m => (run += m.qty))
  const series = pts.length ? [0, ...pts] : []
  const mx = Math.max(1, ...series), W = 300, H = 56
  const xy = series.map((v, i) => `${(i / Math.max(1, series.length - 1)) * W},${H - 4 - (Math.max(0, v) / mx) * (H - 12)}`).join(' ')
  const pct = item.reorder != null && item.reorder > 0 ? Math.min(100, (have / (item.reorder * 2)) * 100) : null
  return (
    <Shell title={item.name} path={path} sub action={<button onClick={() => go('/item/' + id + '/edit')} aria-label="Edit item" className="grid size-11 place-items-center rounded-full border border-line bg-card text-ink"><Pencil size={18} /></button>}>
      <div className="rounded-3xl bg-ink p-5 text-canvas">
        <div className="flex items-center justify-between"><span className="text-sm opacity-70">{typeLabel(item.type)} · on hand</span>
          {low ? <span className="rounded-full bg-warn px-2.5 py-1 text-xs font-medium text-white">Running low</span> : <span className="rounded-full border border-white/20 px-2.5 py-1 text-xs opacity-80">In stock</span>}</div>
        <p className="mt-1 text-5xl font-semibold tracking-tight">{fmtQty(have)}<span className="ml-2 text-xl font-medium opacity-60">{item.unit}</span></p>
        {pct != null && <div className="mt-4"><div className="h-2 overflow-hidden rounded-full bg-white/15"><div className={`h-full rounded-full ${low ? 'bg-warn' : 'bg-brand'}`} style={{ width: `${Math.max(3, pct)}%` }} /></div>
          <p className="mt-1.5 text-xs opacity-60">Reorder at {fmtQty(item.reorder!)} {item.unit}</p></div>}
        <div className="mt-4 grid grid-cols-2 gap-4 border-t border-white/15 pt-4">
          <div><p className="text-sm opacity-60">Average cost</p><p className="text-lg font-semibold">{cost != null ? `${inr(cost)}/${item.unit}` : 'Not known'}</p></div>
          <div><p className="text-sm opacity-60">Stock value</p><p className="text-lg font-semibold">{value != null ? inr(value) : 'Not known'}</p></div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[{ l: 'Buy', i: <PackagePlus size={20} />, to: '/costs/add?for=stock&item=' + id }, { l: 'Move', i: <ArrowLeftRight size={20} />, to: '/stock/move?item=' + id }, { l: 'Adjust', i: <SlidersHorizontal size={20} />, to: '/stock/adjust?item=' + id }].map(a =>
          <button key={a.l} onClick={() => go(a.to)} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-card py-4 text-sm font-medium"><span className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand">{a.i}</span>{a.l}</button>)}
      </div>
      {series.length > 1 && (
        <div className="rounded-3xl border border-line bg-card p-4">
          <p className="mb-2 text-sm font-medium">Stock over time</p>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-14 w-full" preserveAspectRatio="none" role="img" aria-label="Stock level over time">
            <polyline points={`0,${H} ${xy} ${W},${H}`} className="fill-brand/10 stroke-none" />
            <polyline points={xy} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-brand" />
          </svg>
        </div>
      )}
      <Section title="Where it is">
        {places.length ? <div className="space-y-4 rounded-3xl border border-line bg-card p-4">{places.map(x => (
          <div key={x.p.id}><div className="flex items-baseline justify-between"><span className="font-medium">{x.p.name}</span><span className="text-sm">{fmtQty(x.n)} {item.unit}</span></div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(4, (Math.max(0, x.n) / total) * 100)}%` }} /></div>
            <p className="mt-1 text-xs text-muted">{x.p.state}</p></div>))}</div>
          : <p className="rounded-3xl border border-line bg-card p-4 text-sm text-muted">None in stock.</p>}
      </Section>
      <Section title="History">
        <List>{hist.length ? <Fold n={5} label="Show more" items={hist.slice(0, 20).map(m => <RowLink key={m.id} title={KIND[m.kind] ?? m.kind} sub={`${fmtDate(m.at)} · ${s.places.find(p => p.id === m.placeId)?.name ?? ''}${m.note ? ' · ' + m.note : ''}`} meta={trace(s, m.by, m.ts)} right={<span className={`font-medium ${m.qty < 0 ? 'text-bad' : 'text-ok'}`}>{m.qty > 0 ? '+' : ''}{fmtQty(m.qty)}</span>} />)} /> : <p className="py-4 text-sm text-muted">No movements yet.</p>}</List>
        {hist.length > 20 && <p className="mt-2 text-center text-xs text-muted">Showing the latest 20 of {hist.length}</p>}
      </Section>
      <button onClick={() => { const bare = itemIsUnused(id); ask({ title: 'Delete this item?', text: bare ? 'It has no history, so it is erased. This cannot be undone.' : 'It has history, so it is removed from every list but kept in the records.', ok: 'Delete', danger: true }).then(yes => { if (yes) deleteItem(id).then(r => { toast(r === 'deleted' ? 'Deleted' : 'Deleted. History kept in the records'); go('/stock') }).catch(e => toast((e as Error).message)) }) }} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-bad/30 text-sm font-medium text-bad"><Trash2 size={16} />Delete item</button>
    </Shell>
  )
}

export const qs = () => new URLSearchParams(location.hash.split('?')[1] ?? '')
export const itemOpts = (s: ReturnType<typeof useStore>) => s.items.filter(i => !i.archived).map(i => ({ value: i.id, label: i.name }))
/** Who paid: business funds, or the signed-in partner's own money. Other partners' money is theirs to record. */
export const payerOpts = (s: ReturnType<typeof useStore>, me: string | undefined, bizLabel = 'Business funds') => {
  const mine = s.partners.filter(x => !me || !s.partners.some(y => y.id === me) || x.id === me)
  return [{ value: '', label: bizLabel }, ...mine.map(x => ({ value: x.id, label: me && x.id === me ? `${x.name.split(' ')[0]} (own money)` : x.name }))]
}
export const placeOpts = (s: ReturnType<typeof useStore>) => s.places.map(p => ({ value: p.id, label: p.name }))
export const NeedSetup = ({ path, title }: { path: string; title: string }) => {
  const s = useStore(); const noItem = !s.items.some(i => !i.archived); const noPlace = !s.places.length
  const what = noItem && noPlace ? 'an item and a place' : noItem ? 'an item' : 'a place'
  return (
    <Shell title={title} path={path} sub><Empty icon={<MapPin size={28} />} title="One step first" text={`Add ${what}, then you come straight back here.`}>
      <div className="space-y-2">{noItem && <Button onClick={() => go('/stock/add')}>Add item</Button>}{noPlace && <Button kind={noItem ? 'ghost' : 'primary'} onClick={() => go('/places/add')}>Add place</Button>}</div></Empty></Shell>
  )
}

function PurchaseForm() {
  const s = useStore(); const acct = useAccount(); const [item, setItem] = useState(qs().get('item') ?? (s.items.filter(i => !i.archived).length === 1 ? s.items.find(i => !i.archived)!.id : '')); const [place, setPlace] = useState(s.places.find(p => p.isHub)?.id ?? (s.places.length === 1 ? s.places[0].id : ''))
  const [qty, setQty] = useState(''); const [cost, setCost] = useState(''); const [sup, setSup] = useState(''); const [by, setBy] = useState(''); const [date, setDate] = useState(todayISO()); const [err, setErr] = useState('')
  if (!s.items.some(i => !i.archived) || !s.places.length) {
    const noItem = !s.items.some(i => !i.archived)
    return <Banner tone="warn">Add {noItem && !s.places.length ? 'an item and a place' : noItem ? 'an item' : 'a place'} first, then you come back here.
      <div className="mt-2 flex gap-2">{noItem && <Button kind="ghost" onClick={() => go('/stock/add')}>Add item</Button>}{!s.places.length && <Button kind="ghost" onClick={() => go('/places/add')}>Add place</Button>}</div></Banner>
  }
  const unit = s.items.find(i => i.id === item)?.unit ?? ''
  const total = num(qty) * num(cost)
  const save = () => {
    if (!item || !place) return setErr('Choose the item and where it goes.')
    if (!(num(qty) > 0)) return setErr('Enter how much you received.')
    if (!(num(cost) >= 0)) return setErr('Enter the price for one ' + (unit || 'unit') + '.')
    run(() => receiveStock({ itemId: item, placeId: place, qty: num(qty), unitCost: num(cost), supplierName: sup, paidBy: by || undefined, date }), 'Purchase saved', () => back('/stock'), setErr)
  }
  return (
    <>
      <SelectField label="Item" value={item} onChange={setItem} options={itemOpts(s)} />
      <button type="button" onClick={() => go('/stock/add?from=cost')} className="-mt-2 min-h-11 text-left text-sm font-medium text-brand">New item? Add it first</button>
      <NumberField label="Quantity" value={qty} onChange={setQty} suffix={unit} />
      <NumberField label={`Price for one ${unit || 'unit'}`} value={cost} onChange={setCost} prefix="₹" hint={total > 0 ? `Bill total ${inr(total)}` : undefined} />
      <SelectField label="Goes to" value={place} onChange={setPlace} options={placeOpts(s)} />
      <TextField label="Supplier (optional)" value={sup} onChange={setSup} />
      <Chips label="Paid by (optional)" value={by} onChange={setBy} options={payerOpts(s, acct?.id)} />
      <TextField label="Date" type="date" value={date} onChange={setDate} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save</Save>
    </>
  )
}

export const ReceivePage = (p: { path: string }) => <AddCostPage {...p} />

export function AdjustPage({ path }: { path: string }) {
  const s = useStore(); const [item, setItem] = useState(qs().get('item') ?? ''); const [place, setPlace] = useState(''); const [dir, setDir] = useState('-'); const [qty, setQty] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  if (!s.items.some(i => !i.archived) || !s.places.length) return <NeedSetup path={path} title="Adjust stock" />
  const save = () => {
    if (!item || !place) return setErr('Choose the item and the place.')
    if (!(num(qty) > 0)) return setErr('Enter how much changed.')
    if (!note.trim()) return setErr('Say why, for example "broken" or "recount".')
    run(() => adjustStock({ itemId: item, placeId: place, qty: dir === '-' ? -num(qty) : num(qty), note: note.trim(), date: todayISO() }), 'Stock adjusted', () => back('/stock'), setErr)
  }
  return (
    <Shell title="Adjust stock" path={path} sub>
      <SelectField label="Item" value={item} onChange={setItem} options={itemOpts(s)} />
      <SelectField label="Place" value={place} onChange={setPlace} options={placeOpts(s)} hint={item && place ? `${fmtQty(stockOf(s, item, place))} ${s.items.find(i => i.id === item)?.unit} here now` : undefined} />
      <Chips label="Change" value={dir} onChange={setDir} options={[{ value: '-', label: 'Remove' }, { value: '+', label: 'Add' }]} />
      <NumberField label="Quantity" value={qty} onChange={setQty} suffix={s.items.find(i => i.id === item)?.unit} />
      <TextField label="Why" value={note} onChange={setNote} placeholder="Broken in transit" />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save</Save>
    </Shell>
  )
}

export function MovePage({ path }: { path: string }) {
  const s = useStore(); const [item, setItem] = useState(qs().get('item') ?? ''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [qty, setQty] = useState(''); const [err, setErr] = useState('')
  if (!s.items.some(i => !i.archived) || s.places.length < 2) return <Shell title="Move stock" path={path} sub><Empty icon={<ArrowLeftRight size={28} />} title="Two places needed" text="Add a second place, for example a partner's home, to move stock between them."><Button onClick={() => go('/places/add')}>Add place</Button></Empty></Shell>
  const avail = item && from ? stockOf(s, item, from) : null
  const save = () => {
    if (!item || !from || !to) return setErr('Choose the item and both places.')
    if (from === to) return setErr('Pick two different places.')
    if (!(num(qty) > 0)) return setErr('Enter how much to move.')
    run(() => moveStock({ itemId: item, from, to, qty: num(qty), date: todayISO() }), 'Stock moved', () => back('/stock'), setErr)
  }
  return (
    <Shell title="Move stock" path={path} sub>
      <SelectField label="Item" value={item} onChange={setItem} options={itemOpts(s)} />
      <SelectField label="From" value={from} onChange={setFrom} options={placeOpts(s)} hint={avail != null ? `${fmtQty(avail)} ${s.items.find(i => i.id === item)?.unit} here` : undefined} />
      <SelectField label="To" value={to} onChange={setTo} options={placeOpts(s)} />
      <NumberField label="Quantity" value={qty} onChange={setQty} suffix={s.items.find(i => i.id === item)?.unit} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Move</Save>
    </Shell>
  )
}

/* ---------- Places ---------- */
export function PlacesPage({ path }: { path: string }) {
  const s = useStore()
  return (
    <Shell title="Places" path={path} sub action={s.places.length ? <HeaderBtn onClick={() => go('/places/add')}>Add</HeaderBtn> : undefined}>
      {s.places.length === 0 ? <Empty icon={<MapPin size={28} />} title="No places yet" text="Add the main place first, then any partner who keeps stock."><Button onClick={() => go('/places/add')}>Add place</Button></Empty>
        : <><List>{s.places.map(p => <RowLink key={p.id} title={p.name} sub={`${p.city}, ${p.state}${p.heldBy ? ' · ' + (s.partners.find(x => x.id === p.heldBy)?.name ?? '') : ''}`} right={p.isHub ? 'Main' : ''} />)}</List></>}
    </Shell>
  )
}
export function AddPlacePage({ path }: { path: string }) {
  const s = useStore(); const [name, setName] = useState(''); const [city, setCity] = useState(''); const [state, setState] = useState(s.places.length ? '' : 'Gujarat'); const [by, setBy] = useState(''); const [hub, setHub] = useState('no'); const [err, setErr] = useState('')
  const save = () => {
    if (!name.trim() || !city.trim() || !state.trim()) return setErr('Name, city and state are needed.')
    run(() => addPlace({ name: name.trim(), city: city.trim(), state: state.trim(), heldBy: by || undefined, isHub: hub === 'yes' }), 'Place added', () => back('/places'), setErr)
  }
  return (
    <Shell title="Add place" path={path} sub>
      <TextField label="Name" value={name} onChange={setName} placeholder="Main store room" />
      <TextField label="City" value={city} onChange={setCity} /><SelectField label="State" value={state} onChange={setState} options={STATES} hint="Sales from here are taxed by this state." />
      <Chips label="Kept by (optional)" value={by} onChange={setBy} options={[{ value: '', label: 'Nobody in particular' }, ...s.partners.map(p => ({ value: p.id, label: p.name }))]} />
      {s.places.length > 0 && <Chips label="Main place that ships online orders" value={hub} onChange={setHub} options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }]} />}
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save place</Save>
    </Shell>
  )
}

/* ---------- Partners ---------- */
export function PartnersPage({ path }: { path: string }) {
  const s = useStore()
  return (
    <Shell title="Partners" path={path} sub action={s.partners.length ? <HeaderBtn onClick={() => go('/partners/add')}>Add</HeaderBtn> : undefined}>
      <Stat label="Total paid by partners" value={inr(putIn(s))} />
      {s.partners.length === 0 ? <Empty icon={<Users size={28} />} title="No partners yet" text="Add each partner so the costs each one pays are tracked."><Button onClick={() => go('/partners/add')}>Add partner</Button></Empty>
        : <><List>{s.partners.map(p => <RowLink key={p.id} title={p.name} sub={p.email} right={inr(putIn(s, p.id))} onClick={() => go('/partners/' + p.id)} />)}</List>
          {s.invites.length > 0 && <Section title="Allowed, no login yet"><List>{s.invites.map(e => <RowLink key={e} title={s.inviteNames[e] || e} sub={s.inviteNames[e] ? e : undefined} />)}</List></Section>}</>}
    </Shell>
  )
}
export function AddPartnerPage({ path }: { path: string }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [err, setErr] = useState('')
  return (
    <Shell title={remote ? 'Add a partner' : 'Add partner'} path={path} sub>
      {remote
        ? <><TextField label="Name" value={name} onChange={setName} placeholder="As you want it shown, for example Gaurang" />
          <TextField label="Their email" type="email" value={email} onChange={setEmail} error={err} hint="This allows the email. Then create their login in Supabase (Authentication, Users, Add user) and send them the password." />
          <Save onClick={() => name.trim() ? run(() => addPartner(name, email), 'Partner allowed', () => back('/partners'), setErr) : setErr('Enter a name.')}>Allow this email</Save></>
        : <><TextField label="Name" value={name} onChange={setName} error={err} />
          <Save onClick={() => name.trim() ? run(() => addPartner(name), 'Partner added', () => back('/partners'), setErr) : setErr('Enter a name.')}>Save</Save></>}
    </Shell>
  )
}
function RenameBox({ id, current }: { id: string; current: string }) {
  const [name, setName] = useState(current); const [err, setErr] = useState('')
  return (
    <Section title="Name">
      <TextField label="Shown across the app" value={name} onChange={setName} error={err} />
      <Button kind="ghost" onClick={() => name.trim() && name.trim() !== current ? run(() => renamePartner(id, name), 'Name saved', () => setErr(''), setErr) : setErr('')}>Save name</Button>
    </Section>
  )
}
export function PartnerPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const p = s.partners.find(x => x.id === id); const [err, setErr] = useState('')
  if (!p) return <Shell title="Partner" path={path} sub><Empty icon={<Users size={28} />} title="Partner not found" text="" /></Shell>
  const rows = s.ledger.filter(l => l.partnerId === id).slice().reverse()
  return (
    <Shell title={p.name} path={path} sub>
      {p.email && <p className="text-sm text-muted">{p.email}</p>}
      <Stat label="Paid so far" value={inr(putIn(s, id))} /><Button kind="ghost" onClick={() => go('/partners/money?who=' + id)}>Paid back to {p.name}</Button>
      <RenameBox id={id} current={p.name} />
      <List>{rows.length ? rows.map(l => { const undone = isUndone(s, l); const canUndo = (l.kind === 'money_in' || l.kind === 'money_out') && !undone && !isUndo(l)
        return <div key={l.id} className={undone ? 'opacity-50' : ''}>
          <RowLink title={(l.kind === 'bill_paid' ? 'Paid a cost' : l.kind === 'money_in' ? 'Money added' : l.kind === 'money_out' ? 'Paid back' : 'Stock or equipment') + (undone ? ' (undone)' : '')} sub={`${fmtDate(l.date)}${l.note ? ' · ' + l.note : ''}`} right={(l.kind === 'money_out' ? '-' : '') + inr(l.amount)} meta={trace(s, l.by, l.ts)} />
          {canUndo && <button onClick={() => { ask({ title: 'Undo this entry?', text: 'A cancelling entry is added and the history stays.', ok: 'Undo', danger: true }).then(y => { if (y) run(() => undoLedger(l.id), 'Undone', () => setErr(''), setErr) }) }} className="mb-2 min-h-11 text-sm font-medium text-bad">Undo this entry</button>}
        </div> }) : <p className="py-4 text-sm text-muted">No entries yet.</p>}</List>
      {err && <Banner tone="bad">{err}</Banner>}
      {!remote && <Button kind="danger" onClick={() => { ask({ title: 'Remove this partner?', text: 'They will no longer appear in the partner list.', ok: 'Remove', danger: true }).then(y => { if (y) run(() => removePartner(id), 'Removed', () => go('/partners'), setErr) }) }}>Remove partner</Button>}
    </Shell>
  )
}
export function AddMoneyPage({ path }: { path: string }) {
  const s = useStore(); const [who, setWho] = useState(qs().get('who') ?? ''); const [amt, setAmt] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  const save = () => {
    if (!who) return setErr('Choose the partner.')
    if (!(num(amt) > 0)) return setErr('Enter the amount.')
    run(() => addLedger({ partnerId: who, kind: 'money_out', amount: num(amt), countsAs: 'capital', note: note.trim() || undefined, date: todayISO() }), 'Saved', () => back('/partners'), setErr)
  }
  return (
    <Shell title="Pay back a partner" path={path} sub>
      <Banner>Use this when the business returns money to a partner for costs they paid. New costs go in Add expense.</Banner>
      <Chips label="Paid back to" value={who} onChange={setWho} options={s.partners.map(p => ({ value: p.id, label: p.name }))} />
      <NumberField label="Amount" prefix="₹" value={amt} onChange={setAmt} />
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save</Save>
    </Shell>
  )
}

/* ---------- Make / Sell (coming) ---------- */
export const SoonPage = ({ path, title, text }: { path: string; title: string; text: string }) => (
  <Shell title={title} path={path}><Empty icon={<Wallet size={28} />} title="Not built yet" text={text}><Button kind="ghost" onClick={() => go('/demo')}>See how it will look</Button></Empty></Shell>
)

/* ---------- More ---------- */
function AccountBox() {
  const acct = useAccount()
  if (!acct) return null
  return <button onClick={acct.signOut} className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-line bg-card px-4 text-sm"><span className="truncate text-muted">{acct.email}</span><span className="font-medium text-bad">Sign out</span></button>
}

export function MorePage({ path }: { path: string }) {
  const [err, setErr] = useState('')
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportBackup()], { type: 'application/json' })); a.download = `backup-${todayISO()}.json`; a.click(); toast('Backup downloaded') }
  const restore = (f?: File) => { if (!f) return; f.text().then(t => ask({ title: 'Restore this backup?', text: 'Everything in this browser is replaced with the backup.', ok: 'Restore', danger: true }).then(y => { if (y) run(() => importBackup(t), 'Backup restored', () => go('/'), setErr) })).catch(() => setErr('Could not read the file.')) }
  return (
    <Shell title="More" path={path}>
      <Section title="Making"><div className="grid grid-cols-2 gap-2">
        <button onClick={() => go('/make')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Hammer size={16} /></span>Batches</button>
        <button onClick={() => go('/make/recipe')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Plus size={16} /></span>New recipe</button>
      </div></Section>
      <Section title="Selling"><div className="grid grid-cols-2 gap-2">
        <button onClick={() => go('/sell/products')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Receipt size={16} /></span>Products</button>
        <button onClick={() => go('/sell/customers')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Users size={16} /></span>Customers</button>
        <button onClick={() => go('/sell/channels')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Receipt size={16} /></span>Channels</button>
      </div></Section>
      <Section title="Stock"><div className="grid grid-cols-2 gap-2">
        <button onClick={() => go('/stock/adjust')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><SlidersHorizontal size={16} /></span>Adjust stock</button>
        <button onClick={() => go('/stock/move')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><ArrowLeftRight size={16} /></span>Move stock</button>
        <button onClick={() => go('/stock/gift')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><PackagePlus size={16} /></span>Gifts, samples</button>
      </div></Section>
      <Section title="Team and setup"><div className="grid grid-cols-2 gap-2">
        <button onClick={() => go('/partners')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Users size={16} /></span>Partners</button>
        <button onClick={() => go('/places')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><MapPin size={16} /></span>Places</button>
        <button onClick={() => go('/more/business')} className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-card px-3 py-2.5 text-left text-sm font-medium"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Wallet size={16} /></span>Business</button>
      </div></Section>
      <AccountBox />
      {!remote && <Section title="Your data">
        <Banner>{remote ? 'Your data is saved in the shared database, so every partner sees the same numbers. A backup file is an extra copy for you.' : 'Data is saved in this browser only until the shared database is connected. Download a backup now and then.'}</Banner>
        <Button kind="ghost" onClick={download}><span className="inline-flex items-center gap-2"><Download size={16} />Download backup</span></Button>
        {!remote && <label className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-card py-3 font-medium"><Upload size={16} />Restore from backup<input type="file" accept="application/json" className="sr-only" onChange={e => restore(e.target.files?.[0])} /></label>}
        {err && <Banner tone="bad">{err}</Banner>}
      </Section>}
    </Shell>
  )
}

/* ---------- Make ---------- */
const smaller: Record<string, string> = { kg: 'g', L: 'ml', g: 'kg', ml: 'L' }
const factor = (base: string, unit: string) => unit === base ? 1 : (base === 'kg' && unit === 'g') || (base === 'L' && unit === 'ml') ? 0.001 : (base === 'g' && unit === 'kg') || (base === 'ml' && unit === 'L') ? 1000 : 1

export function MakePage({ path }: { path: string }) {
  const s = useStore()
  const name = (id: string) => s.items.find(i => i.id === id)?.name ?? ''
  return (
    <Shell title="Make" path={path} sub action={s.recipes.length ? <HeaderBtn onClick={() => go('/make/batch')}>Batch</HeaderBtn> : undefined}>
      {s.recipes.length === 0
        ? <Empty icon={<Hammer size={28} />} title="No recipe yet" text="Save a recipe once, then log each batch. The app takes the materials out of stock and works out the cost of each one."><Button onClick={() => go('/make/recipe')}>Create a recipe</Button></Empty>
        : <>
          <div className="grid grid-cols-2 gap-3"><Stat label="Batches" value={String(s.batches.length)} /><Stat label="Made in total" value={fmtQty(s.batches.reduce((a, b) => a + b.made, 0))} /></div>
          <Section title="Recipes"><List>{s.recipes.map(r => <RowLink key={r.id} title={r.name} sub={`Makes 1 ${name(r.outputItemId)} from ${r.lines.length} materials`} />)}<RowLink title="New recipe" icon={<Plus size={16} />} onClick={() => go('/make/recipe')} /></List></Section>
          <Section title="Batches"><List>{s.batches.length ? <Fold n={4} items={s.batches.slice().reverse().map(b => <RowLink key={b.id} title={`${b.code} · ${s.recipes.find(r => r.id === b.recipeId)?.name ?? ''}`} sub={`${fmtDate(b.date)} · ${fmtQty(b.made)} made${b.wasted ? `, ${fmtQty(b.wasted)} wasted` : ''}`} right={b.unitCost != null ? `${inr(b.unitCost)} each` : 'Cost not known'} />)} /> : <p className="py-4 text-sm text-muted">No batches yet.</p>}</List></Section>
        </>}
    </Shell>
  )
}

type Line = { itemId: string; amt: string; unit: string }
export function AddRecipePage({ path }: { path: string }) {
  const s = useStore(); const items = s.items.filter(i => !i.archived)
  const [name, setName] = useState(''); const [out, setOut] = useState(''); const [lines, setLines] = useState<Line[]>([{ itemId: '', amt: '', unit: '' }]); const [err, setErr] = useState('')
  // optional helper for candles
  const [w, setW] = useState('150'); const [fp, setFp] = useState('10'); const [fi, setFi] = useState(''); const [w1, setW1] = useState(''); const [p1, setP1] = useState('70'); const [w2, setW2] = useState('')
  const unitOf = (id: string) => items.find(i => i.id === id)?.unit ?? ''
  const fill = () => {
    const total = num(w), fr = num(fp); if (!(total > 0) || !fi || !w1) return setErr('Enter the candle weight, the fragrance and at least one wax.')
    const wax = total * (1 - fr / 100); const share = w2 ? num(p1) / 100 : 1
    const mk = (id: string, grams: number): Line => ({ itemId: id, amt: String(+(grams * factor('g', unitOf(id)) ).toFixed(4)), unit: unitOf(id) })
    setLines([mk(w1, wax * share), ...(w2 ? [mk(w2, wax * (1 - share))] : []), mk(fi, total * fr / 100)]); setErr('')
  }
  const set = (i: number, v: Partial<Line>) => setLines(ls => ls.map((l, j) => j === i ? { ...l, ...v } : l))
  const save = () => {
    if (!name.trim() || !out) return setErr('Give the recipe a name and choose what it makes.')
    const ok = lines.filter(l => l.itemId && num(l.amt) > 0)
    if (!ok.length) return setErr('Add at least one material with an amount.')
    run(() => addRecipe({ name: name.trim(), outputItemId: out, lines: ok.map(l => ({ itemId: l.itemId, qty: num(l.amt) * factor(unitOf(l.itemId), l.unit || unitOf(l.itemId)) })) }), 'Recipe saved', () => back('/make'), setErr)
  }
  if (items.length < 2) return <Shell title="New recipe" path={path} sub><Empty icon={<Boxes size={28} />} title="Add your items first" text="A recipe needs the materials and the finished product as items."><Button onClick={() => go('/stock/add')}>Add item</Button></Empty></Shell>
  const opts = items.map(i => ({ value: i.id, label: i.name }))
  return (
    <Shell title="New recipe" path={path} sub>
      <Banner>Recipes are for things you make at home, like candles and décor. Incense is bought ready-made, so skip this: use Add a cost to record buying it and Add product to sell it.</Banner>
      <TextField label="Recipe name" value={name} onChange={setName} placeholder="Standard candle 150 g" />
      <SelectField label="Makes one of" value={out} onChange={setOut} options={items.filter(i => i.type === 'finished_good').map(i => ({ value: i.id, label: i.name }))} hint="Add the finished product as an item first if it is not listed." />
      <details className="rounded-xl border border-line bg-card p-4"><summary className="min-h-6 cursor-pointer text-sm font-medium">Candle calculator (optional)</summary>
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3"><NumberField label="Candle weight" value={w} onChange={setW} suffix="g" /><NumberField label="Fragrance" value={fp} onChange={setFp} suffix="%" /></div>
          <SelectField label="Fragrance oil" value={fi} onChange={setFi} options={opts} />
          <SelectField label="Wax" value={w1} onChange={setW1} options={opts} />
          <SelectField label="Second wax (optional)" value={w2} onChange={setW2} options={[{ value: '', label: 'None' }, ...opts]} />
          {w2 && <NumberField label="First wax share" value={p1} onChange={setP1} suffix="%" hint="The rest is the second wax." />}
          <Button kind="ghost" onClick={fill}>Fill the materials</Button>
        </div></details>
      <Section title="Materials for one finished item">
        {lines.map((l, i) => { const b = unitOf(l.itemId); const us = b ? [b, smaller[b]].filter(Boolean) : []
          return <div key={i} className="space-y-2 rounded-xl border border-line p-3">
            <SelectField label="Material" value={l.itemId} onChange={v => set(i, { itemId: v, unit: unitOf(v) })} options={opts} />
            <div className="flex items-end gap-2"><div className="flex-1"><NumberField label="Amount" value={l.amt} onChange={v => set(i, { amt: v })} /></div>
              {us.length > 1 && <div className="flex gap-1">{us.map(u => <button key={u} type="button" onClick={() => set(i, { unit: u })} className={`min-h-12 rounded-xl px-3 text-sm ${(l.unit || b) === u ? 'bg-ink text-canvas' : 'border border-line text-muted'}`}>{u}</button>)}</div>}
              {us.length === 1 && <span className="pb-3 text-sm text-muted">{b}</span>}
              {lines.length > 1 && <button aria-label="Remove material" onClick={() => setLines(ls => ls.filter((_, j) => j !== i))} className="grid size-12 place-items-center text-muted"><Trash2 size={18} /></button>}</div>
          </div> })}
        <Button kind="ghost" onClick={() => setLines(ls => [...ls, { itemId: '', amt: '', unit: '' }])}>Add material</Button>
      </Section>
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save recipe</Save>
    </Shell>
  )
}

export function LogBatchPage({ path }: { path: string }) {
  const s = useStore(); const [rid, setRid] = useState(s.recipes.length === 1 ? s.recipes[0].id : ''); const [place, setPlace] = useState(s.places.find(p => p.isHub)?.id ?? ''); const [made, setMade] = useState(''); const [wasted, setWasted] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  if (!s.recipes.length || !s.places.length) return <NeedSetup path={path} title="Log a batch" />
  const m = num(made) > 0 ? num(made) : 0; const wz = num(wasted) > 0 ? num(wasted) : 0
  const plan = rid && m > 0 ? planBatch(s, rid, place, m, wz) : null
  const nm = (id: string) => s.items.find(i => i.id === id)
  const save = () => {
    if (!rid || !place) return setErr('Choose the recipe and where you made it.')
    if (!(m > 0)) return setErr('Enter how many came out good.')
    run(() => logBatch({ recipeId: rid, placeId: place, made: m, wasted: wz, date: todayISO(), note: note.trim() || undefined }), 'Batch logged', () => back('/make'), setErr)
  }
  return (
    <Shell title="Log a batch" path={path} sub>
      <SelectField label="Recipe" value={rid} onChange={setRid} options={s.recipes.map(r => ({ value: r.id, label: r.name }))} />
      <SelectField label="Made at" value={place} onChange={setPlace} options={placeOpts(s)} />
      <NumberField label="Came out good" value={made} onChange={setMade} suffix="pcs" />
      <NumberField label="Wasted or failed" hint="Optional. The cost of these is added to the good ones." value={wasted} onChange={setWasted} suffix="pcs" />
      {plan && <Section title="This will use"><List>{plan.rows.map(x => <RowLink key={x.itemId} title={nm(x.itemId)?.name ?? ''} sub={`${fmtQty(x.have)} ${nm(x.itemId)?.unit} here`} right={<span className={x.have < x.need ? 'font-medium text-bad' : ''}>{fmtQty(x.need)} {nm(x.itemId)?.unit}</span>} />)}</List>
        <p className="text-sm text-muted">{plan.unitCost != null ? `Cost per piece: ${inr(plan.unitCost)}` : 'Cost per piece appears once every material has a recorded price.'}</p></Section>}
      {plan?.short && <Banner tone="warn">Not enough materials at this place. Purchase or move stock first.</Banner>}
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save} disabled={!!plan?.short}>Log batch</Save>
    </Shell>
  )
}

/* ---------- Sell ---------- */
const STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal'].map(x => ({ value: x, label: x }))

export function BusinessPage({ path }: { path: string }) {
  const s = useStore(); const b = s.business
  const [name, setName] = useState(b?.name ?? ''); const [gstin, setGstin] = useState(b?.gstin ?? ''); const [state, setState] = useState(b?.state ?? 'Gujarat'); const [address, setAddress] = useState(b?.address ?? ''); const [prefix, setPrefix] = useState(b?.prefix ?? 'INV'); const [err, setErr] = useState('')
  const save = () => {
    if (!name.trim() || !state) return setErr('Business name and state are needed.')
    if (gstin && !/^[0-9A-Z]{15}$/i.test(gstin.trim())) return setErr('A GSTIN has 15 letters and numbers.')
    run(() => saveBusiness({ name: name.trim(), gstin: gstin.trim().toUpperCase(), state, address: address.trim(), prefix: prefix.trim().toUpperCase() || 'INV' }), 'Saved', () => back('/more'), setErr)
  }
  return (
    <Shell title="Business details" path={path} sub>
      <TextField label="Business name" value={name} onChange={setName} />
      <TextField label="GSTIN" value={gstin} onChange={setGstin} hint="Optional until you are registered." />
      <SelectField label="State of registration" value={state} onChange={setState} options={STATES} hint="Sales to buyers in this state get CGST and SGST. Other states get IGST." />
      <TextField label="Address" note value={address} onChange={setAddress} />
      <TextField label="Invoice prefix" value={prefix} onChange={setPrefix} hint="Numbers look like INV/26-27/0001." />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save</Save>
    </Shell>
  )
}

export function ProductsPage({ path }: { path: string }) {
  const s = useStore()
  return (
    <Shell title="Products" path={path} sub action={s.products.length ? <HeaderBtn onClick={() => go('/sell/product')}>Add</HeaderBtn> : undefined}>
      {s.products.length === 0 ? <Empty icon={<Receipt size={28} />} title="No products yet" text="A product is a finished item with a selling price and GST rate."><Button onClick={() => go('/sell/product')}>Add product</Button></Empty>
        : <><List>{s.products.map(p => <RowLink key={p.id} title={p.name} sub={`GST ${p.gst}%${p.hsn ? ' · HSN ' + p.hsn : ''}`} right={inr(p.price)} />)}</List></>}
      <p className="text-sm text-muted">Prices are before GST.</p>
    </Shell>
  )
}
export function AddProductPage({ path }: { path: string }) {
  const s = useStore(); const fin = s.items.filter(i => !i.archived && i.type === 'finished_good')
  const [item, setItem] = useState(''); const [name, setName] = useState(''); const [price, setPrice] = useState(''); const [gst, setGst] = useState('18'); const [hsn, setHsn] = useState(''); const [err, setErr] = useState('')
  const [unit, setUnit] = useState('pcs'); const [reorder, setReorder] = useState(''); const [open, setOpen] = useState(''); const [where, setWhere] = useState(s.places.find(p => p.isHub)?.id ?? s.places[0]?.id ?? '')
  const save = () => {
    const fresh = item === '' || item === '__new'
    if (fresh && !name.trim()) return setErr('Enter the product name.')
    if (!(num(price) >= 0) || price === '') return setErr('Enter the selling price.')
    run(async () => {
      const itemId = fresh ? await addItem({ name: name.trim(), type: 'finished_good', unit, reorder: reorder === '' ? undefined : num(reorder) }) : item
      if (fresh && num(open) > 0 && where) await adjustStock({ itemId, placeId: where, qty: num(open), note: 'Opening stock', date: todayISO() })
      await addProduct({ name: name.trim() || s.items.find(i => i.id === item)!.name, itemId, price: num(price), gst: num(gst), hsn: hsn.trim() || undefined })
    }, 'Product added', () => back('/sell/products'), setErr)
  }
  return (
    <Shell title="Add product" path={path} sub>
      {fin.length > 0 && <Chips label="Product" value={item || '__new'} onChange={setItem} options={[...fin.map(i => ({ value: i.id, label: i.name })), { value: '__new', label: 'New product' }]} />}
      <TextField label={fin.length > 0 && item && item !== '__new' ? 'Name on invoice (optional)' : 'Product name'} value={name} onChange={setName} />
      <NumberField label="Selling price, before GST" prefix="₹" value={price} onChange={setPrice} />
      <Chips label="GST rate" value={gst} onChange={setGst} options={['0', '5', '12', '18', '28'].map(g => ({ value: g, label: g + '%' }))} />
      <TextField label="HSN code (optional)" value={hsn} onChange={setHsn} />
      {(item === '' || item === '__new') && <>
        <Chips label="Counted in" value={unit} onChange={setUnit} options={['pcs', 'box', 'set', 'kg', 'L'].map(u => ({ value: u, label: u }))} />
        <div className="grid grid-cols-2 gap-3"><NumberField label="In stock now" value={open} onChange={setOpen} suffix={unit} /><NumberField label="Low stock alert" value={reorder} onChange={setReorder} suffix={unit} /></div>
        {num(open) > 0 && s.places.length > 1 && <SelectField label="Kept at" value={where} onChange={setWhere} options={placeOpts(s)} />}
      </>}
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save product</Save>
    </Shell>
  )
}

export function SellPage({ path }: { path: string }) {
  const s = useStore(); const [q, setQ] = useState(''); const [stat, setStat] = useState('all'); const [per, setPer] = useState('all'); const [sort, setSort] = useState('new'); const [from, setFrom] = useState(''); const [to, setTo] = useState('')
  const cust = (id: string) => s.customers.find(c => c.id === id)?.name ?? ''
  const mo = todayISO().slice(0, 7); const rep = monthReport(s, mo)
  const owed = s.invoices.reduce((a, i) => a + balanceOf(s, i), 0)
  const status = (i: (typeof s.invoices)[number]) => { if (i.cancelled) return { t: 'Cancelled', c: 'bg-line text-muted' }; const b = balanceOf(s, i); if (b <= 0) return { t: 'Paid', c: 'bg-ok-soft text-ok' }; return b < i.total ? { t: 'Part paid', c: 'bg-warn-soft text-warn' } : { t: 'Due', c: 'bg-warn-soft text-warn' } }
  const stKey = (i: (typeof s.invoices)[number]) => i.cancelled ? 'cancelled' : balanceOf(s, i) <= 0 ? 'paid' : balanceOf(s, i) < i.total ? 'part' : 'due'
  const range = (): [string, string] => {
    const d = new Date(); const y = d.getFullYear(); const m = d.getMonth(); const mk = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd)).toISOString().slice(0, 10)
    if (per === 'month') return [mk(y, m, 1), mk(y, m + 1, 0)]
    if (per === 'last') return [mk(y, m - 1, 1), mk(y, m, 0)]
    if (per === 'fy') { const sy = m >= 3 ? y : y - 1; return [mk(sy, 3, 1), mk(sy + 1, 2, 31)] }
    if (per === 'custom') return [from || '0000-01-01', to || '9999-12-31']
    return ['0000-01-01', '9999-12-31']
  }
  const [r0, r1] = range()
  const shown = s.invoices.filter(i => (!q.trim() || (i.number + ' ' + cust(i.customerId)).toLowerCase().includes(q.trim().toLowerCase())) && (stat === 'all' || stKey(i) === stat) && i.date >= r0 && i.date <= r1)
    .sort((a, b) => sort === 'old' ? a.date.localeCompare(b.date) || a.number.localeCompare(b.number) : sort === 'high' ? b.total - a.total : sort === 'low' ? a.total - b.total : b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
  const filtered = q.trim() !== '' || stat !== 'all' || per !== 'all'
  const sel = 'h-10 min-w-0 flex-1 rounded-full border border-line bg-card px-3 text-sm'
  return (
    <Shell title="Sell" path={path} action={<button onClick={() => go('/sell/invoice')} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-medium text-on-brand"><Plus size={16} />Invoice</button>}>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Sold this month" value={inr(rep.sales - rep.returned)} />
        <Stat label="To receive" value={inr(owed)} tone={owed > 0 ? 'text-warn' : ''} onClick={() => go('/owed')} />
      </div>
      <Button kind="ghost" onClick={() => go('/sell/offline')}>Record a shop or cash sale</Button>
      {s.invoices.length > 4 && <div className="space-y-2">
        <div className="relative"><Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" /><input aria-label="Search invoices" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by number or customer" className="w-full rounded-full bg-line/60 py-3 pr-4 pl-10 text-base placeholder:text-muted" /></div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">{[['all', 'All'], ['due', 'Due'], ['part', 'Part paid'], ['paid', 'Paid'], ['cancelled', 'Cancelled']].map(([v, l]) => <button key={v} type="button" onClick={() => setStat(v)} aria-pressed={stat === v} className={`h-9 shrink-0 rounded-full px-4 text-sm ${stat === v ? 'bg-ink font-medium text-canvas' : 'border border-line bg-card text-muted'}`}>{l}</button>)}</div>
        <div className="flex gap-2">
          <select aria-label="Period" value={per} onChange={e => setPer(e.target.value)} className={sel}><option value="all">All time</option><option value="month">This month</option><option value="last">Last month</option><option value="fy">This financial year</option><option value="custom">Pick dates</option></select>
          <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)} className={sel}><option value="new">Newest first</option><option value="old">Oldest first</option><option value="high">Highest amount</option><option value="low">Lowest amount</option></select>
        </div>
        {per === 'custom' && <div className="grid grid-cols-2 gap-2"><input aria-label="From date" type="date" value={from} onChange={e => setFrom(e.target.value)} className={sel} /><input aria-label="To date" type="date" value={to} onChange={e => setTo(e.target.value)} className={sel} /></div>}
      </div>}
      <Section title={filtered ? `${shown.length} of ${s.invoices.length} invoices · ${inr(shown.filter(i => !i.cancelled).reduce((a, i) => a + i.total, 0))}` : 'Invoices'}><List>{shown.length ? <Fold key={q + stat + per + sort + from + to} n={5} items={shown.map(i => { const st = status(i); return <RowLink key={i.id} title={i.number} sub={`${cust(i.customerId)} · ${fmtDate(i.date)}`} right={<span className="flex flex-col items-end gap-1"><span className={i.cancelled ? 'text-muted line-through' : 'font-medium'}>{inr(i.total)}</span><span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${st.c}`}>{st.t}</span></span>} onClick={() => go('/sell/invoice/' + i.id)} /> })} /> : <p className="py-4 text-sm text-muted">{s.invoices.length ? 'No invoices match. Clear the search or filters.' : 'No invoices yet. Tap Invoice to make the first one.'}</p>}</List></Section>
      {s.offlineSales.length > 0 && <Section title="Shop or cash sales"><List><Fold n={3} items={s.offlineSales.slice().reverse().map(o => <RowLink key={o.id} title={`${s.products.find(p => p.id === o.productId)?.name ?? ''} × ${fmtQty(o.qty)}`} sub={`${o.whereSold} · ${fmtDate(o.date)}`} right={inr(o.qty * o.price)} />)} /></List></Section>}
    </Shell>
  )
}

export function NewInvoicePage({ path }: { path: string }) {
  const s = useStore()
  const [cid, setCid] = useState(''); const [nm, setNm] = useState(''); const [st, setSt] = useState(''); const [gstin, setGstin] = useState('')
  const [chan, setChan] = useState(''); const [cod, setCod] = useState('no')
  const [place, setPlace] = useState(s.places.find(p => p.isHub)?.id ?? ''); const [lines, setLines] = useState([{ productId: '', qty: '', price: '' }]); const [err, setErr] = useState('')
  if (!s.products.length || !s.places.length) return <Shell title="New invoice" path={path} sub><Empty icon={<Receipt size={28} />} title="One step first" text={`Add ${!s.products.length && !s.places.length ? 'a product and a place' : !s.products.length ? 'a product with a price' : 'a place that holds stock'}, then you come straight back here.`}><div className="space-y-2">{!s.products.length && <Button onClick={() => go('/sell/product')}>Add product</Button>}{!s.places.length && <Button kind={s.products.length ? 'primary' : 'ghost'} onClick={() => go('/places/add')}>Add place</Button>}</div></Empty></Shell>
  const setLine = (i: number, v: Partial<(typeof lines)[0]>) => setLines(ls => ls.map((l, j) => j === i ? { ...l, ...v } : l))
  const newCust = cid === '__new'
  const buyerState = newCust ? st : s.customers.find(c => c.id === cid)?.state ?? ''
  const calc = lines.filter(l => l.productId && num(l.qty) > 0).map(l => ({ qty: num(l.qty), price: num(l.price), gst: s.products.find(p => p.id === l.productId)?.gst ?? 0 }))
  const intra = !!s.business && buyerState === s.business.state
  const t = invoiceTotals(calc.filter(l => !isNaN(l.price)), intra)
  const save = async () => {
    try {
      if (!cid) return setErr('Choose a customer.')
      let id = cid
      if (newCust) { if (!nm.trim() || !st) return setErr('Customer name and state are needed.'); id = await addCustomer({ name: nm.trim(), state: st, gstin: gstin.trim() || undefined }) }
      const ok = lines.filter(l => l.productId && num(l.qty) > 0 && num(l.price) >= 0)
      if (!ok.length) return setErr('Add at least one product with a quantity.')
      const inv = await createInvoice({ customerId: id, placeId: place, date: todayISO(), channelId: chan || undefined, cod: cod === 'yes', lines: ok.map(l => ({ productId: l.productId, qty: num(l.qty), price: num(l.price) })) })
      toast('Invoice created'); go('/sell/invoice/' + inv)
    } catch (e) { setErr((e as Error).message) }
  }
  return (
    <Shell title="New invoice" path={path} sub>
      {!s.business && <Banner tone="warn">Add your business details first so invoices show your name and the right tax. <button className="underline" onClick={() => go('/more/business')}>Add now</button></Banner>}
      <SelectField label="Customer" value={cid} onChange={setCid} options={[...s.customers.map(c => ({ value: c.id, label: c.name })), { value: '__new', label: '+ New customer' }]} />
      {newCust && <div className="space-y-3 rounded-xl border border-line p-3"><TextField label="Customer name" value={nm} onChange={setNm} /><SelectField label="State" value={st} onChange={setSt} options={STATES} /><TextField label="GSTIN (optional)" value={gstin} onChange={setGstin} /></div>}
      {s.channels.length > 0 && <SelectField label="Sold through (optional)" value={chan} onChange={setChan} options={[{ value: '', label: 'Direct' }, ...s.channels.map(c => ({ value: c.id, label: c.name }))]} />}
      <Chips label="Payment" value={cod} onChange={setCod} options={[{ value: 'no', label: 'Pay now or later' }, { value: 'yes', label: 'Cash on delivery' }]} />
      <SelectField label="Dispatch from" value={place} onChange={setPlace} options={placeOpts(s)} />
      <Section title="Items">{lines.map((l, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-line p-3">
          <SelectField label="Product" value={l.productId} onChange={v => setLine(i, { productId: v, price: String(s.products.find(p => p.id === v)?.price ?? '') })} options={s.products.map(p => ({ value: p.id, label: p.name }))} />
          <div className="grid grid-cols-2 gap-3"><NumberField label="Quantity" value={l.qty} onChange={v => setLine(i, { qty: v })} /><NumberField label="Price each" prefix="₹" value={l.price} onChange={v => setLine(i, { price: v })} /></div>
          {lines.length > 1 && <button onClick={() => setLines(ls => ls.filter((_, j) => j !== i))} className="min-h-11 text-sm text-muted">Remove</button>}
        </div>))}
        <Button kind="ghost" onClick={() => setLines(ls => [...ls, { productId: '', qty: '', price: '' }])}>Add another item</Button></Section>
      <div className="space-y-1 text-sm">
        <div className="flex justify-between text-muted"><span>Taxable value</span><span>{inr(t.taxable)}</span></div>
        {intra ? <><div className="flex justify-between text-muted"><span>CGST</span><span>{inr(t.cgst)}</span></div><div className="flex justify-between text-muted"><span>SGST</span><span>{inr(t.sgst)}</span></div></> : <div className="flex justify-between text-muted"><span>IGST</span><span>{inr(t.igst)}</span></div>}
        <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><span>Total</span><span>{inr(t.total)}</span></div>
      </div>
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Create invoice</Save>
    </Shell>
  )
}

export function InvoicePage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const inv = s.invoices.find(i => i.id === id); const b = s.business
  if (!inv) return <Shell title="Invoice" path={path} sub><Empty icon={<Receipt size={28} />} title="Invoice not found" text="" /></Shell>
  const c = s.customers.find(x => x.id === inv.customerId)
  const paid = paidOn(s, inv.id); const bal = balanceOf(s, inv)
  // Older rows can carry a total without the tax split; work it out so the breakdown always adds up.
  const gstAmt = Math.round((inv.total - inv.taxable) * 100) / 100
  let igst = inv.igst, cgst = inv.cgst, sgst = inv.sgst
  if (igst + cgst + sgst === 0 && gstAmt > 0) { if (b?.state && c?.state && b.state !== c.state) igst = gstAmt; else { cgst = Math.round(gstAmt * 50) / 100; sgst = Math.round((gstAmt - cgst) * 100) / 100 } }
  return (
    <Shell title={inv.number} path={path} sub action={<button aria-label="Print" onClick={() => window.print()} className="grid size-10 place-items-center rounded-full border border-line bg-card"><Printer size={18} /></button>}>
      <div className="space-y-4 text-sm">
        <div className="rounded-3xl border border-line bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><div className="truncate text-lg font-semibold">{b?.name ?? 'Your business'}</div>{b?.gstin && <div className="text-xs text-muted">GSTIN {b.gstin}</div>}{b?.address && <div className="whitespace-pre-line text-xs text-muted">{b.address}</div>}</div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${inv.cancelled ? 'bg-bad-soft text-bad' : bal <= 0 ? 'bg-ok-soft text-ok' : paid > 0 ? 'bg-warn-soft text-warn' : 'bg-brand-soft text-brand'}`}>{inv.cancelled ? 'Cancelled' : bal <= 0 ? 'Paid' : paid > 0 ? 'Part paid' : 'Due'}</span>
          </div>
          <div className="mt-3 flex justify-between gap-3 border-t border-line pt-3"><div className="min-w-0"><div className="text-xs text-muted">Billed to</div><div className="font-medium">{c?.name}</div><div className="text-xs text-muted">{c?.state}{c?.gstin ? ' · ' + c.gstin : ''}</div></div><div className="shrink-0 text-right"><div className="text-xs text-muted">Date</div><div className="font-medium">{fmtDate(inv.date)}</div></div></div>
        </div>
        {trace(s, inv.by, inv.ts) && <p className="px-1 text-xs text-muted print:hidden">{trace(s, inv.by, inv.ts)?.replace('Added', 'Created')}</p>}
        <List>{inv.lines.map((l, i) => <RowLink key={i} title={l.desc} sub={`${fmtQty(l.qty)} × ${inr(l.price)} · GST ${l.gst}%${l.hsn ? ' · HSN ' + l.hsn : ''}`} right={inr(l.qty * l.price)} />)}</List>
        <div className="space-y-1.5 rounded-3xl border border-line bg-card p-4">
          <div className="flex justify-between text-muted"><span>Taxable value</span><span>{inr(inv.taxable)}</span></div>
          {igst > 0 ? <div className="flex justify-between text-muted"><span>IGST</span><span>{inr(igst)}</span></div> : <><div className="flex justify-between text-muted"><span>CGST</span><span>{inr(cgst)}</span></div><div className="flex justify-between text-muted"><span>SGST</span><span>{inr(sgst)}</span></div></>}
          <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><span>Total</span><span>{inr(inv.total)}</span></div>
          <div className="flex justify-between text-muted"><span>Received</span><span>{inr(paid)}</span></div>
          <div className={`flex justify-between rounded-2xl px-3 py-2 font-semibold ${bal > 0 && !inv.cancelled ? 'bg-brand-soft text-brand' : 'bg-canvas text-ink'}`}><span>Balance</span><span>{inr(bal)}</span></div>
        </div>
        {inv.cancelled && <Banner tone="warn">Cancelled: {inv.cancelReason}</Banner>}
        {inv.cod && !inv.cancelled && <p className="text-muted">Cash on delivery</p>}
        {refundedOn(s, inv.id) > 0 && <div className="flex justify-between text-muted"><span>Refunded for returns</span><span>{inr(refundedOn(s, inv.id))}</span></div>}
        {!inv.cancelled && <div className="space-y-2 print:hidden">
          {balanceOf(s, inv) > 0 && <Save onClick={() => go('/owed/pay/' + inv.id)}>Record payment</Save>}
          <Button kind="ghost" onClick={() => go('/sell/return?i=' + inv.id)}>Customer returned goods</Button>
          <CancelInvoiceBox id={inv.id} />
        </div>}
      </div>
    </Shell>
  )
}

export function OfflineSalePage({ path }: { path: string }) {
  const s = useStore(); const [place, setPlace] = useState(''); const [where, setWhere] = useState(''); const [pid, setPid] = useState(''); const [qty, setQty] = useState(''); const [price, setPrice] = useState(''); const [err, setErr] = useState('')
  if (!s.products.length || !s.places.length) return <NeedSetup path={path} title="Shop or cash sale" />
  const save = () => {
    if (!place || !pid || !where.trim()) return setErr('Choose the place, the product and where you sold it.')
    if (!(num(qty) > 0) || !(num(price) >= 0)) return setErr('Enter the quantity and the price.')
    run(() => addOfflineSale({ placeId: place, whereSold: where.trim(), productId: pid, qty: num(qty), price: num(price), date: todayISO() }), 'Sale recorded', () => back('/sell'), setErr)
  }
  return (
    <Shell title="Shop or cash sale" path={path} sub>
      <SelectField label="Stock taken from" value={place} onChange={setPlace} options={placeOpts(s)} />
      <TextField label="Where sold" value={where} onChange={setWhere} placeholder="Stall, local store" />
      <SelectField label="Product" value={pid} onChange={v => { setPid(v); setPrice(String(s.products.find(p => p.id === v)?.price ?? '')) }} options={s.products.map(p => ({ value: p.id, label: p.name }))} />
      <div className="grid grid-cols-2 gap-3"><NumberField label="Quantity" value={qty} onChange={setQty} /><NumberField label="Price each" prefix="₹" value={price} onChange={setPrice} /></div>
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Record sale</Save>
    </Shell>
  )
}

/* ---------- Expenses ---------- */
const CATS = ['Rent', 'Courier', 'Marketing', 'Packaging', 'Tools', 'Fees', 'Other']
export function MoneyPage({ path }: { path: string }) {
  const s = useStore(); const mo = todayISO().slice(0, 7); const rep = monthReport(s, mo)
  const owed = s.invoices.reduce((a, i) => a + balanceOf(s, i), 0)
  const bills = s.expenses.filter(isBill); const billsTotal = bills.reduce((a, b) => a + b.amount, 0)
  const recent = s.expenses.slice().sort((a, b) => b.date.localeCompare(a.date))
  const who = (id?: string) => id ? s.partners.find(p => p.id === id)?.name ?? '' : 'Business funds'
  return (
    <Shell title="Money" path={path} action={<HeaderBtn onClick={() => go('/costs/add')}>Cost</HeaderBtn>}>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="To receive" value={inr(owed)} tone={owed > 0 ? 'text-warn' : ''} onClick={() => go('/owed')} />
        <Stat label="Bills to pay" value={inr(billsTotal)} tone={billsTotal > 0 ? 'text-warn' : ''} onClick={() => go('/bills')} />
        <Stat label="Spent this month" value={inr(rep.costs)} onClick={() => go('/costs')} />
        <Stat label="Profit this month" value={inr(rep.net)} tone={rep.net < 0 ? 'text-bad' : 'text-ok'} onClick={() => go('/report')} />
      </div>
      <Section title="Recent expenses"><List>{recent.length ? <><Fold n={5} label="Show more" items={recent.map(e => <RowLink key={e.id} title={e.category + (e.vendor ? ' · ' + e.vendor : '')} sub={`${fmtDate(e.date)} · ${isBill(e) ? 'Not paid yet' : who(e.paidBy)}`} right={inr(e.amount)} />)} /><RowLink title="All expenses" onClick={() => go('/costs')} /></> : <p className="py-4 text-sm text-muted">No expenses yet. Tap Cost to add one.</p>}</List></Section>
      <List><RowLink title="Profit and loss report" sub="By month or year, print or CSV" onClick={() => go('/report')} icon={<Wallet size={16} />} /></List>
    </Shell>
  )
}

export function CostsPage({ path }: { path: string }) {
  const s = useStore(); const mo = todayISO().slice(0, 7)
  const month = s.expenses.filter(e => e.date.startsWith(mo)).reduce((a, e) => a + e.amount, 0)
  const who = (id?: string) => id ? s.partners.find(p => p.id === id)?.name ?? '' : 'Business funds'
  const due = repeatsDue(s); const [err, setErr] = useState('')
  return (
    <Shell title="Expenses" path={path} sub action={s.expenses.length ? <HeaderBtn onClick={() => go('/costs/add')}>Add</HeaderBtn> : undefined}>
      {due.length > 0 && <Banner tone="warn">{due.length} repeating {due.length === 1 ? 'expense is' : 'expenses are'} due ({[...new Set(due.map(d => d.template.category))].join(', ')}).<div className="mt-2 max-w-48"><Button kind="ghost" onClick={() => run(() => addRepeats(), 'Added', () => setErr(''), setErr)}>Add them now</Button></div></Banner>}
      {err && <Banner tone="bad">{err}</Banner>}
      {s.expenses.length === 0 ? <Empty icon={<Wallet size={28} />} title="No expenses yet" text="Add rent, courier, ads and other spending. Materials you buy are added under Add a cost too."><Button onClick={() => go('/costs/add')}>Add a cost</Button></Empty>
        : <><Stat label="This month" value={inr(month)} />
          <List>{s.expenses.slice().sort((a, b) => b.date.localeCompare(a.date)).map(e => <RowLink key={e.id} title={e.category + (e.vendor ? ' · ' + e.vendor : '')} sub={`${fmtDate(e.date)} · ${isBill(e) ? 'Not paid yet' : who(e.paidBy)}${e.repeat ? ' · repeats monthly' : ''}`} right={inr(e.amount)} meta={trace(s, e.by, e.ts)} />)}</List></>}
    </Shell>
  )
}
function ExpenseForm() {
  const s = useStore(); const acct = useAccount(); const [cat, setCat] = useState('Courier'); const [amt, setAmt] = useState(''); const [vendor, setVendor] = useState(''); const [by, setBy] = useState(''); const [date, setDate] = useState(todayISO()); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  const [unpaid, setUnpaid] = useState('no'); const [due, setDue] = useState(todayISO()); const [rep, setRep] = useState('no')
  const save = () => {
    if (!cat.trim()) return setErr('Choose or type a category.')
    if (!(num(amt) > 0)) return setErr('Enter the amount.')
    run(() => addExpense({ category: cat.trim(), amount: num(amt), date, paidBy: unpaid === 'yes' ? undefined : by || undefined, vendor: vendor.trim() || undefined, note: note.trim() || undefined, dueOn: unpaid === 'yes' ? due : undefined, repeat: rep === 'yes' }), 'Cost added', () => back('/costs'), setErr)
  }
  return (
    <>
      <Chips label="Category" value={CATS.includes(cat) ? cat : ''} onChange={setCat} options={CATS.map(c => ({ value: c, label: c }))} />
      <TextField label="Or type your own" value={CATS.includes(cat) ? '' : cat} onChange={setCat} />
      <NumberField label="Amount" prefix="₹" value={amt} onChange={setAmt} />
      <TextField label="Paid to (optional)" value={vendor} onChange={setVendor} />
      <Chips label="Paid?" value={unpaid} onChange={setUnpaid} options={[{ value: 'no', label: 'Already paid' }, { value: 'yes', label: 'Not paid yet' }]} />
      {unpaid === 'yes' ? <TextField label="Pay by" type="date" value={due} onChange={setDue} hint="It shows under Bills to pay until you pay it." />
        : <Chips label="Paid by" value={by} onChange={setBy} options={payerOpts(s, acct?.id)} />}
      <Chips label="Repeats" value={rep} onChange={setRep} options={[{ value: 'no', label: 'Just this once' }, { value: 'yes', label: 'Every month' }]} />
      <TextField label="Date" type="date" value={date} onChange={setDate} />
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save</Save>
    </>
  )
}

export function AddCostPage({ path }: { path: string }) {
  const [what, setWhat] = useState(path.startsWith('/stock') || qs().get('for') === 'stock' || qs().get('item') ? 'stock' : 'running')
  return (
    <Shell title="Add a cost" path={path} sub>
      <Chips label="What was it for?" value={what} onChange={setWhat} options={[{ value: 'stock', label: 'Stock or materials' }, { value: 'running', label: 'Running expense' }]} />
      <p className="-mt-2 text-sm text-muted">{what === 'stock' ? 'Wax, wicks, jars, incense and anything else you keep in stock. Counted as a cost when it is sold.' : 'Rent, courier, marketing and other spending. Counted as a cost straight away.'}</p>
      {what === 'stock' ? <PurchaseForm /> : <ExpenseForm />}
    </Shell>
  )
}

/* ---------- Payments to receive ---------- */
export function OwedPage({ path }: { path: string }) {
  const s = useStore()
  const open = s.invoices.filter(i => balanceOf(s, i) > 0).sort((a, b) => a.date.localeCompare(b.date))
  const cust = (id: string) => s.customers.find(c => c.id === id)?.name ?? ''
  const days = (d: string) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000))
  return (
    <Shell title="Payments to receive" path={path} sub>
      {open.length === 0 ? <Empty icon={<Check size={28} />} title="Nothing owed" text="Unpaid invoices show here until you record the payment." />
        : <><Stat label="To receive" value={inr(open.reduce((a, i) => a + balanceOf(s, i), 0))} />
          <List>{open.map(i => <RowLink key={i.id} title={`${cust(i.customerId)} · ${i.number}`} sub={`${i.cod ? 'Cash on delivery · ' : ''}${days(i.date)} days old`} right={<span className="font-medium text-warn">{inr(balanceOf(s, i))}</span>} onClick={() => go('/owed/pay/' + i.id)} />)}</List></>}
    </Shell>
  )
}
export function PayPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const inv = s.invoices.find(i => i.id === id)
  const [amt, setAmt] = useState(inv ? String(balanceOf(s, inv)) : ''); const [method, setMethod] = useState('upi'); const [date, setDate] = useState(todayISO()); const [err, setErr] = useState('')
  if (!inv) return <Shell title="Payment" path={path} sub><Empty icon={<Receipt size={28} />} title="Invoice not found" text="" /></Shell>
  return (
    <Shell title="Record payment" path={path} sub>
      <div className="text-sm"><div className="font-medium">{inv.number}</div><div className="text-muted">{s.customers.find(c => c.id === inv.customerId)?.name} · balance {inr(balanceOf(s, inv))}</div></div>
      <NumberField label="Amount received" prefix="₹" value={amt} onChange={setAmt} />
      <Chips label="How" value={method} onChange={setMethod} options={[{ value: 'upi', label: 'UPI' }, { value: 'cash', label: 'Cash' }, { value: 'bank', label: 'Bank transfer' }, { value: 'cod', label: 'COD from courier' }, { value: 'cheque', label: 'Cheque' }]} />
      <TextField label="Date" type="date" value={date} onChange={setDate} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={() => run(() => recordPayment({ invoiceId: id, amount: num(amt), date, method }), 'Payment recorded', () => back('/owed'), setErr)}>Save payment</Save>
    </Shell>
  )
}

/* ---------- Profit and loss ---------- */
export function ReportPage({ path }: { path: string }) {
  const s = useStore(); const months = monthsWithData(s); const years = [...new Set(months.map(m => m.slice(0, 4)))]
  const [mode, setMode] = useState<'month' | 'year'>('month'); const [ym, setYm] = useState(months[0]); const [yr, setYr] = useState(years[0])
  const period = mode === 'month' ? ym : yr
  const r = monthReport(s, period)
  const label = (m: string) => new Date(m + '-01').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
  const periodLabel = mode === 'month' ? label(ym) : yr
  const byCat = Object.entries(s.expenses.filter(e => e.date.startsWith(period)).reduce<Record<string, number>>((a, e) => { a[e.category] = (a[e.category] ?? 0) + e.amount; return a }, {})).sort((x, y) => y[1] - x[1])
  const yearMonths = mode === 'year' ? Array.from({ length: 12 }, (_, i) => yr + '-' + String(i + 1).padStart(2, '0')).map(m => ({ m, r: monthReport(s, m) })).filter(x => x.r.sales || x.r.costs || x.r.cogs || x.r.gifts) : []
  const Row = ({ k, v, strong, tone }: { k: string; v: number; strong?: boolean; tone?: string }) => <div className={`flex justify-between py-2.5 text-sm ${strong ? 'border-t border-line font-semibold' : 'text-muted'}`}><span>{k}</span><span className={tone}>{inr(v + 0)}</span></div>
  const csv = () => {
    const rows: (string | number)[][] = [['Report', periodLabel], [], ['Line', 'Amount (INR)'], ['Sales (before GST)', r.sales], ['Returned by customers', -r.returned], ['Cost of what was sold', -r.cogs], ['Gross profit', r.gross], ['Channel fees', -r.fees], ['Gifts, samples and damaged stock', -r.gifts], ['Expenses', -r.costs], ['Profit', r.net], [], ['Expenses by category', 'Amount (INR)'], ...byCat.map(([c, v]) => [c, v])]
    if (yearMonths.length) rows.push([], ['Month', 'Sales', 'Expenses', 'Profit'], ...yearMonths.map(x => [label(x.m), x.r.sales, x.r.costs, x.r.net]))
    const text = rows.map(row => row.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `profit-and-loss-${period}.csv`; a.click(); URL.revokeObjectURL(a.href)
  }
  return (
    <Shell title="Profit and loss" path={path} sub>
      <div className="print:hidden space-y-4">
        <Chips label="Report for" value={mode} onChange={v => setMode(v as 'month' | 'year')} options={[{ value: 'month', label: 'A month' }, { value: 'year', label: 'A year' }]} />
        {mode === 'month'
          ? <SelectField label="Month" value={ym} onChange={setYm} options={months.map(m => ({ value: m, label: label(m) }))} />
          : <SelectField label="Year" value={yr} onChange={setYr} options={years.map(y => ({ value: y, label: y }))} />}
      </div>
      <h2 className="hidden text-lg font-semibold print:block">{s.business?.name || 'Profit and loss'} · Profit and loss · {periodLabel}</h2>
      <div className="rounded-[2rem] bg-ink p-6 text-canvas">
        <div className="text-sm opacity-70">Profit, {periodLabel}</div>
        <div className={`mt-1 text-4xl font-semibold tracking-tight ${r.net < 0 ? 'text-[#f87171]' : ''}`}>{inr(r.net)}</div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-sm"><div><div className="opacity-60">Sales</div><div className="mt-0.5 text-lg font-medium">{inr(r.sales - r.returned)}</div></div><div><div className="opacity-60">Expenses</div><div className="mt-0.5 text-lg font-medium">{inr(r.costs)}</div></div></div>
      </div>
      <div className="rounded-3xl border border-line bg-card px-4 py-1">
        <Row k="Sales (before GST)" v={r.sales} />
        {r.returned > 0 && <Row k="Returned by customers" v={-r.returned} />}
        <Row k="Cost of what was sold" v={-r.cogs} />
        <Row k="Gross profit" v={r.gross} strong />
        {r.fees > 0 && <Row k="Channel fees" v={-r.fees} />}
        {r.gifts > 0 && <Row k="Gifts, samples and damaged stock" v={-r.gifts} />}
        <Row k="Expenses" v={-r.costs} />
        <Row k={mode === 'month' ? 'Profit for the month' : 'Profit for the year'} v={r.net} strong tone={r.net < 0 ? 'text-bad' : 'text-ok'} />
      </div>
      {r.unknown > 0 && <Banner tone="warn">{r.unknown} sold items have no recorded cost, so profit looks higher than it is. Record the price when you receive stock.</Banner>}
      {byCat.length > 0 && <Section title="Where the expenses went"><div className="space-y-3 rounded-3xl border border-line bg-card p-4">{byCat.map(([c, v]) => (
        <div key={c}><div className="flex justify-between text-sm"><span className="font-medium">{c}</span><span>{inr(v)}</span></div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: Math.max(4, v / byCat[0][1] * 100) + '%' }} /></div></div>))}</div></Section>}
      {yearMonths.length > 0 && <Section title="Month by month"><div className="rounded-3xl border border-line bg-card p-4">
        <div className="flex h-28 items-end gap-2">{yearMonths.map(x => { const pk = Math.max(1, ...yearMonths.map(y => Math.max(y.r.sales, y.r.costs))); return (
          <div key={x.m} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"><div className="flex h-full w-full items-end justify-center gap-0.5"><div className="w-2 rounded-t bg-brand" style={{ height: Math.max(2, x.r.sales / pk * 100) + '%' }} /><div className="w-2 rounded-t bg-line" style={{ height: Math.max(2, x.r.costs / pk * 100) + '%' }} /></div><span className="text-[10px] text-muted">{label(x.m).slice(0, 3)}</span></div>) })}</div>
        <div className="mt-3 divide-y divide-line">{yearMonths.map(x => <div key={x.m} className="flex justify-between py-2 text-sm"><span>{label(x.m)}</span><span className={x.r.net < 0 ? 'text-bad' : 'text-ok'}>{inr(x.r.net)}</span></div>)}</div></div></Section>}
      {s.partners.length > 0 && r.net > 0 && <Section title="Each partner's share"><List>{shares(s, r.net).map(x => <RowLink key={x.partner.id} title={x.partner.name} sub={`${Number(x.pct.toFixed(2))}%`} right={inr(x.amount)} />)}</List></Section>}
      <div className="print:hidden space-y-3">
        <div className="grid grid-cols-2 gap-2"><Button kind="ghost" onClick={() => window.print()}>Print or save PDF</Button><Button kind="ghost" onClick={csv}>Download CSV</Button></div>
        {s.partners.length > 1 && <RowLink title="Change the profit split" onClick={() => go('/report/split')} />}
      </div>
      <p className="text-sm text-muted">GST collected is not income, so it is left out. Bills not yet paid are counted as costs in the month they belong to.</p>
    </Shell>
  )
}
