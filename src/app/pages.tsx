import { useEffect, useMemo, useState } from 'react'
import { Percent, Receipt, Printer, Hammer, Trash2, Boxes, Plus, MapPin, Users, AlertTriangle, PackagePlus, ArrowLeftRight, SlidersHorizontal, Wallet, Search, Check, ChevronRight, ChevronDown, Pencil } from 'lucide-react'
import { useAlerts } from './alerts'
import { type Expense, cancelPurchase, stockRows, stockBought, partnerSpend, completeOrder, useStore, GST_RATES, splitGst, expenseCost, type GstIn, refundedOn, stockOf, putIn, avgCost, inr, fmtQty, nice, todayISO, ITEM_TYPES, addPartner, removePartner, FIXED_PLACES, editPlace, archivePlace, addItem, editItem, deleteItem, itemIsUnused, receiveStock, moveStock, addLedger, logBatch, planBatch, invoiceTotals, saveBusiness, addCustomer, createInvoice, addOfflineSale, addExpense, cancelExpense, recordPayment, balanceOf, paidOn, monthReport, monthsWithData, fyOf, fyLabel, fyMonths, fyReport, rupeesInWords, shares, isBill, repeatsDue, addRepeats, remote, renamePartner, undoLedger, isUndo, isUndone, type ItemType } from './store'
import { CancelInvoiceBox } from './pages2'
import { AreaSwitch, SellSwitch } from './products'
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
  const rep = monthReport(s, mo); const sales = rep.sales - rep.returned; const costs = rep.costs + stockBought(s, mo)
  const bills = s.expenses.filter(isBill); const billsTotal = bills.reduce((a, b) => a + b.amount, 0)
  const owed = s.invoices.reduce((a, i) => a + balanceOf(s, i), 0)
  const prevK = (() => { const d = new Date(mo + '-01T00:00:00'); d.setMonth(d.getMonth() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') })()
  const prev = monthReport(s, prevK); const prevNet = prev.net; const hasPrev = prev.sales || prev.costs; const delta = rep.net - prevNet
  const recent = [
    ...s.invoices.filter(i => !i.cancelled).map(i => ({ d: i.date, t: 'Invoice ' + i.number, sub: s.customers.find(c => c.id === i.customerId)?.name ?? '', v: i.total, plus: true })),
    ...s.offlineSales.map(o => ({ d: o.date, t: 'Shop sale', sub: o.whereSold, v: o.qty * o.price, plus: true })),
    ...s.expenses.map(e => ({ d: e.date, t: e.category, sub: e.vendor ?? '', v: e.amount, plus: false })),
  ].sort((a, b) => b.d.localeCompare(a.d)).slice(0, 4)
  const acct = useAccount()
  const me = acct ? s.partners.find(x => x.id === acct.id)?.name : undefined
  const first = (me && me !== acct?.email ? me : acct?.email.split('@')[0] ?? '').split(/[ .]/)[0]
  const gstAlerts = useAlerts().filter(a => a.id.startsWith('risk:') || a.id.startsWith('gstin:'))
  const hello = first ? `Hi, ${first[0].toUpperCase()}${first.slice(1)}` : 'Home'
  return (
    <Shell title={hello} path={path}>
      <div className="grid grid-cols-4 gap-2">
        {[{ t: 'Invoice', i: Receipt, to: '/sell/invoice' }, { t: 'Shop sale', i: Plus, to: '/sell/offline' }, { t: 'Add cost', i: Wallet, to: '/costs/add' }, { t: 'Buy stock', i: PackagePlus, to: '/costs/add?for=stock' }].map(a => (
          <button key={a.t} onClick={() => go(a.to)} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-card px-1 py-3 text-center text-xs font-medium transition-transform active:scale-[.97]"><span className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand"><a.i size={20} /></span>{a.t}</button>
        ))}
      </div>
      {(owed > 0 || billsTotal > 0 || low.length > 0 || gstAlerts.length > 0) && <Section title="Needs attention"><List>
        {gstAlerts.map(a => <RowLink key={a.id} title={a.title} sub={a.sub} onClick={() => go(a.to)} icon={<a.icon size={16} />} />)}
        {owed > 0 && <RowLink title="Customers owe you" sub={(n => `${n} ${n === 1 ? 'invoice' : 'invoices'} unpaid`)(s.invoices.filter(i => !i.cancelled && balanceOf(s, i) > 0).length)} right={<span className="font-medium text-warn">{inr(owed)}</span>} onClick={() => go('/owed')} icon={<Receipt size={16} />} />}
        {billsTotal > 0 && <RowLink title="Bills to pay" sub={`${bills.length} waiting`} right={<span className="font-medium text-warn">{inr(billsTotal)}</span>} onClick={() => go('/bills')} icon={<Wallet size={16} />} />}
        {low.length > 0 && <RowLink title="Running low" sub={low.slice(0, 3).map(i => i.name).join(', ') + (low.length > 3 ? ` and ${low.length - 3} more` : '')} right={<span className="font-medium text-warn">{low.length}</span>} onClick={() => go('/stock')} icon={<AlertTriangle size={16} />} />}
      </List></Section>}
      <button type="button" onClick={() => go('/report')} className="w-full rounded-3xl bg-ink p-5 text-left text-canvas transition-transform active:scale-[.99]">
        <div className="flex items-center justify-between text-sm opacity-70"><span>Profit, {new Date(mo + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long' })}</span><ChevronRight size={16} /></div>
        <div className="mt-1.5 flex items-end justify-between gap-3">
          <div className={`text-4xl font-semibold tracking-tight ${rep.net < 0 ? 'text-[#f87171]' : ''}`}>{inr(rep.net)}</div>
          {hasPrev ? <span className={`mb-1 shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${delta >= 0 ? 'bg-white/15 text-[#86efac]' : 'bg-white/15 text-[#fca5a5]'}`}>{delta >= 0 ? '▲' : '▼'} {inr(Math.abs(delta))}</span> : null}
        </div>
        <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden><div className="rounded-full bg-brand" style={{ width: sales > 0 ? Math.min(100, Math.max(0, costs / sales * 100)) + '%' : costs > 0 ? '100%' : '0%' }} /></div>
        <div className="mt-2.5 flex justify-between text-sm"><span><span className="opacity-60">Sales </span><span className="font-medium">{inr(sales)}</span></span><span><span className="opacity-60">Spent </span><span className="font-medium">{inr(costs)}</span></span></div>
      </button>
      {s.partners.length > 0 && (() => { const sp = partnerSpend(s, 'all'); return (
        <Section title="Paid by each partner"><List>{sp.map(x => <RowLink key={x.partner.id} title={x.partner.name} sub={[x.bought > 0 && `Materials ${inr(x.bought)}`, x.costs > 0 && `Costs ${inr(x.costs)}`].filter(Boolean).join(' · ') || 'Nothing paid yet'} right={<span className="font-medium">{inr(x.total)}</span>} onClick={() => go('/partners/' + x.partner.id)} />)}</List></Section>) })()}
      {recent.length > 0 && <Section title="Recent activity"><List>{recent.map((r, i) => <RowLink key={i} title={r.t} sub={`${fmtDate(r.d)}${r.sub ? ' · ' + r.sub : ''}`} right={<span className={r.plus ? 'text-ok' : ''}>{r.plus ? '+' : '-'}{inr(r.v)}</span>} />)}</List></Section>}
    </Shell>
  )
}

/* The month-by-month picture and the best sellers: they live under Money, not on Home. */
function MoneyInsights() {
  const s = useStore(); const mo = todayISO().slice(0, 7); const rep = monthReport(s, mo); const sales = rep.sales - rep.returned; const costs = rep.costs
  const monthKey = (back: number) => { const d = new Date(mo + '-01T00:00:00'); d.setMonth(d.getMonth() - back); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') }
  const trend = [5, 4, 3, 2, 1, 0].map(b => { const k = monthKey(b); const r = monthReport(s, k); return { k, label: new Date(k + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short' }), sales: r.sales - r.returned, costs: r.costs, net: r.net } })
  const peak = Math.max(1, ...trend.map(t => Math.max(t.sales, t.costs)))
  const sold: Record<string, { n: string; qty: number; amt: number }> = {}
  s.invoices.filter(i => !i.cancelled && i.date.startsWith(mo)).forEach(i => i.lines.forEach(l => { const o = sold[l.productId] ??= { n: l.desc, qty: 0, amt: 0 }; o.qty += l.qty; o.amt += l.qty * l.price }))
  s.offlineSales.filter(o => o.date.startsWith(mo)).forEach(o => { const x = sold[o.productId] ??= { n: s.products.find(p => p.id === o.productId)?.name ?? 'Product', qty: 0, amt: 0 }; x.qty += o.qty; x.amt += o.qty * o.price })
  const top = Object.values(sold).sort((a, b) => b.amt - a.amt).slice(0, 4)
  const topMax = Math.max(1, ...top.map(t => t.amt))
  return <>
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
      {top.length > 0 && <Section title="Top sellers this month"><div className="space-y-3 rounded-3xl border border-line bg-card p-4">{top.map(t => (
        <div key={t.n}><div className="flex justify-between text-sm"><span className="truncate font-medium">{t.n}</span><span>{inr(t.amt)}</span></div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: Math.max(4, t.amt / topMax * 100) + '%' }} /></div>
          <div className="mt-1 text-xs text-muted">{fmtQty(t.qty)} sold</div></div>))}</div></Section>}
  </>
}

/* ---------- Stock ---------- */
export function StockPage({ path }: { path: string }) {
  const s = useStore()
  const [q, setQ] = useState(''); const [t, setT] = useState('all')
  const live = s.items.filter(i => !i.archived && i.type !== 'finished_good')
  const rows = useMemo(() => live.filter(i => (t === 'all' || i.type === t) && i.name.toLowerCase().includes(q.toLowerCase())), [s.items, q, t])
  const low = live.filter(i => i.reorder != null && stockOf(s, i.id) <= i.reorder).length
  return (
    <Shell title="Stock" path={path} action={<HeaderBtn onClick={() => go('/stock/add')}>Material</HeaderBtn>}>
      <AreaSwitch on="materials" />
      <div className={`grid gap-2 ${s.places.length > 1 ? 'grid-cols-3' : 'grid-cols-2'}`}>{[{ t: 'Buy', i: PackagePlus, to: '/costs/add?for=stock' }, ...(s.places.length > 1 ? [{ t: 'Move', i: ArrowLeftRight, to: '/stock/move' }] : []), { t: 'Adjust', i: SlidersHorizontal, to: '/stock/adjust' }].map(a => (
        <button key={a.t} onClick={() => go(a.to)} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-card px-1 py-2.5 text-xs font-medium"><span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><a.i size={17} /></span>{a.t}</button>))}</div>
      {live.length === 0
        ? <Empty icon={<Boxes size={28} />} title="No materials yet" text="Add the wax, wicks, jars and boxes you buy, then record what you have bought."><Button onClick={() => go('/stock/add')}>Add material</Button></Empty>
        : <>
          {low > 0 && <p className="-mt-2 text-sm font-medium text-warn">{low} running low</p>}
          <div className="relative"><Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input aria-label="Search stock" value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className="w-full rounded-full bg-line/60 py-3 pr-4 pl-10 text-base placeholder:text-muted" /></div>
          <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">{[{ id: 'all', label: 'All' }, ...ITEM_TYPES.filter(x => x.id !== 'finished_good')].map(o => <button key={o.id} onClick={() => setT(o.id)} className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-medium ${t === o.id ? 'bg-ink text-canvas' : 'text-muted'}`}>{o.label}</button>)}</div>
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
  const [name, setName] = useState(''); const [type, setType] = useState<ItemType>('raw_material'); const [unit, setUnit] = useState('kg'); const [rate, setRate] = useState(''); const [gst, setGst] = useState('0'); const [err, setErr] = useState('')
  const save = () => {
    if (!name.trim()) return setErr('Give the item a name.')
    if (!(num(rate) > 0)) return setErr('Enter the market price.')
    let iid = ''
    run(async () => { iid = await addItem({ name: name.trim(), type, unit, rate: num(rate), gst: +gst > 0 ? +gst : undefined }) }, 'Item added', () => qs().get('from') === 'cost' ? location.replace('#/costs/add?for=stock&item=' + iid) : back('/stock'), setErr)
  }
  return (
    <Shell title="Add item" path={path} sub>
      <TextField label="Name" value={name} onChange={setName} placeholder="Soy wax" error={err} />
      <Chips label="Type" value={type} onChange={v => setType(v as ItemType)} options={ITEM_TYPES.filter(t => t.id !== 'finished_good').map(t => ({ value: t.id, label: t.label }))} />
      <Chips label="Counted in" value={unit} onChange={setUnit} options={['kg', 'g', 'L', 'ml', 'pcs', 'box'].map(u => ({ value: u, label: u }))} />
      <Chips label="GST on this material" value={gst} onChange={setGst} options={GST_RATES.map(r => ({ value: String(r), label: r === 0 ? 'None' : r + '%' }))} />
      <NumberField label={`Market price per ${unit}${+gst > 0 ? ' (with GST)' : ''}`} hint="What you pay in the market, with GST. It fills in the price when you buy." prefix="₹" value={rate} onChange={setRate} />
      <Save onClick={save}>Save item</Save>
    </Shell>
  )
}

export function EditItemPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const item = s.items.find(i => i.id === id)
  const [name, setName] = useState(item?.name ?? ''); const [type, setType] = useState<ItemType>(item?.type ?? 'raw_material'); const [reorder, setReorder] = useState(item?.reorder != null ? String(item.reorder) : ''); const [rate, setRate] = useState(item?.rate != null ? String(item.rate) : ''); const [gst, setGst] = useState(String(item?.gst ?? 0)); const [err, setErr] = useState('')
  if (!item) return <Shell title="Edit item" path={path} sub><Empty icon={<Boxes size={28} />} title="Item not found" text="" /></Shell>
  return (
    <Shell title="Edit item" path={path} sub>
      <TextField label="Name" value={name} onChange={setName} error={err} />
      <Chips label="Type" value={type} onChange={v => setType(v as ItemType)} options={ITEM_TYPES.map(t => ({ value: t.id, label: t.label }))} />
      <Chips label="GST on this material" value={gst} onChange={setGst} options={GST_RATES.map(r => ({ value: String(r), label: r === 0 ? 'None' : r + '%' }))} />
      <NumberField label={`Market price per ${item.unit}${+gst > 0 ? ' (with GST)' : ''}`} hint="What you pay in the market, with GST. It fills in the price when you buy." prefix="₹" value={rate} onChange={setRate} />
      <NumberField label="Tell me when it falls to" hint={`Optional. Counted in ${item.unit}, which cannot change once stock is recorded.`} value={reorder} onChange={setReorder} suffix={item.unit} />
      <Save onClick={() => !(num(rate) > 0) ? setErr('Enter the market price.') : run(() => editItem(id, { name, type, reorder: reorder === '' ? undefined : num(reorder), rate: num(rate), gst: +gst > 0 ? +gst : undefined }), 'Saved', () => back('/item/' + id), setErr)}>Save changes</Save>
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
      <div className={`grid gap-3 ${s.places.length > 1 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {[{ l: 'Buy', i: <PackagePlus size={20} />, to: '/costs/add?for=stock&item=' + id }, ...(s.places.length > 1 ? [{ l: 'Move', i: <ArrowLeftRight size={20} />, to: '/stock/move?item=' + id }] : []), { l: 'Adjust', i: <SlidersHorizontal size={20} />, to: '/stock/adjust?item=' + id }].map(a =>
          <button key={a.l} onClick={() => go(a.to)} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-card py-4 text-sm font-medium"><span className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand">{a.i}</span>{a.l}</button>)}
      </div>
      {series.length > 2 && (
        <div className="rounded-3xl border border-line bg-card p-4">
          <p className="mb-2 text-sm font-medium">Stock over time</p>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-14 w-full" preserveAspectRatio="none" role="img" aria-label="Stock level over time">
            <polyline points={`0,${H} ${xy} ${W},${H}`} className="fill-brand/10 stroke-none" />
            <polyline points={xy} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-brand" />
          </svg>
        </div>
      )}
      {(() => { const used = s.recipes.filter(r => r.lines.some(l => l.itemId === id)); if (!used.length) return null
        return <Section title="Used in"><List>{used.map(r => { const l = r.lines.find(x => x.itemId === id)!; const pr = s.products.find(x => x.itemId === r.outputItemId)
          return <RowLink key={r.id} title={pr?.name ?? r.name} sub={`${nice(l.qty, item.unit)} each`} right={`${fmtQty(Math.floor(have / l.qty + 1e-9))} possible`} onClick={pr ? () => go('/products/' + pr.id) : undefined} /> })}</List></Section> })()}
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
      <div className="space-y-2">{noItem && <Button onClick={() => go('/stock/add')}>Add item</Button>}{noPlace && <Button kind={noItem ? 'ghost' : 'primary'} onClick={() => go('/places')}>Set up places</Button>}</div></Empty></Shell>
  )
}

/* GST paid on a bill: rate, whether it can be claimed back, and the supplier's details. */
function useGstFields(fromItem?: number) {
  const [rate, setRate] = useState('0'); const [claim, setClaim] = useState('yes'); const [gstin, setGstin] = useState(''); const [billNo, setBillNo] = useState('')
  const value: GstIn | undefined = +rate > 0 ? { rate: +rate, eligible: claim === 'yes', gstin: gstin.trim() || undefined, billNo: billNo.trim() || undefined } : undefined
  const node = (
    <>
      {fromItem ? <p className="text-sm text-muted">GST {fromItem}% comes from the material. Change it on the material if it is wrong.</p>
        : <Chips label="GST on the bill" value={rate} onChange={setRate} options={GST_RATES.map(r => ({ value: String(r), label: r === 0 ? 'None' : r + '%' }))} />}
      {+rate > 0 && <>
        <Chips label="Claim the GST back?" value={claim} onChange={setClaim} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
        <p className="-mt-2 text-sm text-muted">{claim === 'yes' ? 'You can claim it only with a tax invoice that shows the supplier GSTIN. It is then not counted as a cost.' : 'Not claimable, so the GST is counted as part of the cost.'}</p>
        <TextField label="Supplier GSTIN (optional)" value={gstin} onChange={v => setGstin(v.toUpperCase())} />
        <TextField label="Bill number (optional)" value={billNo} onChange={setBillNo} />
      </>}
    </>
  )
  return { rate: +rate, setRate, value, node }
}

function PurchaseForm() {
  const s = useStore(); const acct = useAccount(); const [item, setItem] = useState(qs().get('item') ?? (s.items.filter(i => !i.archived).length === 1 ? s.items.find(i => !i.archived)!.id : '')); const [place, setPlace] = useState(s.places.find(p => p.isHub)?.id ?? (s.places.length === 1 ? s.places[0].id : ''))
  const [per, setPer] = useState<'unit' | 'total'>('unit'); const [more, setMore] = useState(false)
  const [qty, setQty] = useState(''); const [cost, setCost] = useState(''); const [sup, setSup] = useState(''); const [by, setBy] = useState(''); const [date, setDate] = useState(todayISO()); const [err, setErr] = useState('')
  const picked = s.items.find(i => i.id === item); const rateOf = picked?.rate
  const gst = useGstFields(picked?.gst)
  useEffect(() => { if (rateOf != null && cost === '') { setPer('unit'); setCost(String(rateOf)) }; gst.setRate(String(picked?.gst ?? 0)) }, [item]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!s.items.some(i => !i.archived) || !s.places.length) {
    const noItem = !s.items.some(i => !i.archived)
    return <Banner tone="warn">Add {noItem && !s.places.length ? 'an item and a place' : noItem ? 'an item' : 'a place'} first, then you come back here.
      <div className="mt-2 flex gap-2">{noItem && <Button kind="ghost" onClick={() => go('/stock/add')}>Add item</Button>}{!s.places.length && <Button kind="ghost" onClick={() => go('/places')}>Set up places</Button>}</div></Banner>
  }
  const unit = s.items.find(i => i.id === item)?.unit ?? ''
  const q = num(qty); const entered = num(cost)
  /* The price is what the partner pays, GST included. The GST is split out for the books. */
  const paidEach = per === 'unit' ? entered : q > 0 ? entered / q : 0
  const unitCost = gst.rate > 0 ? paidEach / (1 + gst.rate / 100) : paidEach
  const total = per === 'unit' ? q * entered : entered
  const save = () => {
    if (!item || !place) return setErr('Choose the material and where it goes.')
    if (!(q > 0)) return setErr('Enter how much you received.')
    if (!(entered >= 0) || cost.trim() === '') return setErr('Enter the cost.')
    run(() => receiveStock({ itemId: item, placeId: place, qty: q, unitCost: unitCost, supplierName: sup, paidBy: by || undefined, date, gst: gst.value }), 'Purchase saved', () => back('/stock'), setErr)
  }
  return (
    <>
      <SelectField sheet label="Material" value={item} onChange={setItem} options={itemOpts(s)} />
      <NumberField label="Quantity" value={qty} onChange={setQty} suffix={unit} />
      <Chips label="Cost" value={per} onChange={v => setPer(v as 'unit' | 'total')} options={[{ value: 'unit', label: `Per ${unit || 'unit'}` }, { value: 'total', label: 'Total' }]} />
      <NumberField label={per === 'unit' ? `Price for one ${unit || 'unit'}${gst.rate > 0 ? ' (with GST)' : ''}` : `Total paid${gst.rate > 0 ? ' (with GST)' : ''}`} value={cost} onChange={setCost} prefix="₹" hint={total > 0 ? (per === 'unit' ? `${fmtQty(q)} ${unit} = ${inr(total)}` : q > 0 ? `${inr(paidEach)} per ${unit || 'unit'}` : undefined) + (gst.rate > 0 ? ` · GST ${inr(splitGst(total, gst.rate).tax)} included` : '') : undefined} />
      <SelectField label="Goes to" value={place} onChange={setPlace} options={placeOpts(s)} />
      <Chips label="Paid by" value={by} onChange={setBy} options={payerOpts(s, acct?.id)} />
      {total > 0 && <div className="rounded-2xl border border-line bg-card p-4"><div className="flex items-baseline justify-between"><span className="text-sm text-muted">{fmtQty(q)} {unit} at {inr(paidEach)}</span><span className="text-xl font-semibold">{inr(total)}</span></div><p className="mt-1 text-sm text-muted">{by ? `${s.partners.find(x => x.id === by)?.name ?? 'The partner'} paid this. It is added to their account.` : 'Paid from business funds. It is not added to any partner.'}</p></div>}
      <button type="button" onClick={() => setMore(m => !m)} aria-expanded={more} className="flex min-h-11 w-full items-center justify-between text-sm font-medium text-brand"><span>GST, supplier and date{!more && (gst.rate > 0 || sup.trim()) ? ' (filled)' : ''}</span><ChevronDown size={18} className={more ? 'rotate-180' : ''} /></button>
      {more && <div className="space-y-4 rounded-xl border border-line p-3">
        <TextField label="Supplier (optional)" value={sup} onChange={setSup} />
        {gst.node}
        <TextField label="Date" type="date" value={date} onChange={setDate} />
      </div>}
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save</Save>
    </>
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
    <Shell title="Places" path={path} sub>
      {s.places.length === 0 ? <Empty icon={<MapPin size={28} />} title="No places yet" text="" />
        : <><List>{s.places.map(p => <RowLink key={p.id} title={p.name} sub={`${p.city}, ${p.state}${p.heldBy ? ' · ' + (s.partners.find(x => x.id === p.heldBy)?.name ?? '') : ''}`} onClick={() => go('/places/' + p.id + '/edit')} />)}</List></>}
    </Shell>
  )
}
export function EditPlacePage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const pl = s.places.find(x => x.id === id)
  const [pick, setPick] = useState(FIXED_PLACES.find(f => f.name.toLowerCase() === pl?.name.toLowerCase())?.name ?? ''); const [by, setBy] = useState(pl?.heldBy ?? ''); const [err, setErr] = useState('')
  if (!pl) return <Shell title="Edit place" path={path} sub><Empty icon={<MapPin size={28} />} title="Place not found" text="" /></Shell>
  const taken = (n: string) => s.places.some(x => x.id !== pl.id && x.name.toLowerCase() === n.toLowerCase())
  const save = () => {
    const f = FIXED_PLACES.find(x => x.name === pick) ?? pl
    run(() => editPlace(pl.id, { name: f.name, city: f.city, state: f.state, heldBy: by || undefined }), 'Saved', () => back('/places'), setErr)
  }
  const remove = () => ask({ title: 'Remove this place?', text: 'It is hidden from the lists. Its stock history is kept. This only works when no stock is left here.', ok: 'Remove', danger: true })
    .then(yes => { if (yes) run(() => archivePlace(pl.id), 'Place removed', () => back('/places'), setErr) })
  return (
    <Shell title="Edit place" path={path} sub>
      {FIXED_PLACES.some(f => !taken(f.name)) && <SelectField sheet label="Place" value={pick || pl.name} onChange={setPick} options={FIXED_PLACES.filter(f => !taken(f.name) || f.name === pl.name).map(f => ({ value: f.name, label: f.name }))} />}
      <SelectField sheet label="Kept by (optional)" value={by} onChange={setBy} options={[{ value: '', label: 'Nobody in particular' }, ...s.partners.map(p => ({ value: p.id, label: p.name }))]} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save changes</Save>
      {<button onClick={remove} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-bad/30 text-sm font-medium text-bad"><Trash2 size={16} />Remove place</button>}
    </Shell>
  )
}

/* ---------- Partners ---------- */
export function PartnersPage({ path }: { path: string }) {
  const s = useStore(); const spend = partnerSpend(s, 'all')
  return (
    <Shell title="Partners" path={path} sub action={s.partners.length ? <HeaderBtn onClick={() => go('/partners/add')}>Add</HeaderBtn> : undefined}>
      <Stat label="Total paid by partners" value={inr(putIn(s))} />
      {s.partners.length === 0 ? <Empty icon={<Users size={28} />} title="No partners yet" text="Add each partner so the costs each one pays are tracked."><Button onClick={() => go('/partners/add')}>Add partner</Button></Empty>
        : <><List>{s.partners.map(p => { const sp = spend.find(x => x.partner.id === p.id)!; const net = putIn(s, p.id)
            const bits = [sp.bought > 0 && `Materials ${inr(sp.bought)}`, sp.costs > 0 && `Costs ${inr(sp.costs)}`].filter(Boolean).join(' · ')
            return <RowLink key={p.id} title={p.name} sub={bits || p.email} right={inr(net)} onClick={() => go('/partners/' + p.id)} /> })}</List>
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
          <RowLink title={(l.kind === 'bill_paid' ? (() => { const ex = s.expenses.find(x => x.id === l.ref); if (ex) return ex.category + (ex.vendor ? ' · ' + ex.vendor : ''); const mv = s.movements.find(x => x.id === l.ref); return mv ? 'Bought ' + (s.items.find(i => i.id === mv.itemId)?.name ?? 'stock') : 'Paid a cost' })() : l.kind === 'money_in' ? 'Money added' : l.kind === 'money_out' ? 'Paid back' : 'Stock or equipment') + (undone ? ' (undone)' : '')} sub={`${fmtDate(l.date)}${l.note && l.note !== 'Stock bought' ? ' · ' + l.note : ''}`} right={(l.kind === 'money_out' ? '-' : '') + inr(l.amount)} meta={trace(s, l.by, l.ts)} />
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
      <Banner>Use this when the business returns money to a partner for costs they paid. New costs go in Add a cost.</Banner>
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
  return (
    <Shell title="More" path={path}>
      <Section title="Set up once"><List>
        <RowLink title="Business details" sub="Name, GSTIN, address, bank" icon={<Wallet size={16} />} onClick={() => go('/more/business')} />
        <RowLink title="Suppliers" sub="What you bought from each, and their prices" icon={<PackagePlus size={16} />} onClick={() => go('/more/suppliers')} />
        <RowLink title="Sales channels" sub="Amazon, Blinkit and their fees" icon={<Receipt size={16} />} onClick={() => go('/sell/channels')} />
      </List></Section>
      <AccountBox />
    </Shell>
  )
}

/* ---------- Make ---------- */

export function MakePage({ path }: { path: string }) {
  const s = useStore()
  const name = (id: string) => s.items.find(i => i.id === id)?.name ?? ''
  return (
    <Shell title="Stock" path={path} action={s.recipes.length ? <HeaderBtn onClick={() => go('/make/batch')}>Batch</HeaderBtn> : undefined}>
      <AreaSwitch on="batches" />
      {s.recipes.length === 0
        ? <Empty icon={<Hammer size={28} />} title="No recipe yet" text="List the materials a product needs once. Then log each batch and the app takes them out of stock and works out the cost."><Button onClick={() => go('/products')}>Go to products</Button></Empty>
        : <>
          <div className="grid grid-cols-2 gap-3"><Stat label="Batches" value={String(s.batches.length)} /><Stat label="Made in total" value={fmtQty(s.batches.reduce((a, b) => a + b.made, 0))} /></div>
          <Section title="Recipes"><List>{s.recipes.map(r => { const pr = s.products.find(x => x.itemId === r.outputItemId); return <RowLink key={r.id} title={r.name} sub={`Makes 1 ${name(r.outputItemId)} from ${r.lines.length} materials`} onClick={pr ? () => go('/products/' + pr.id) : undefined} /> })}</List></Section>
          <Section title="Batches"><List>{s.batches.length ? <Fold n={4} items={s.batches.slice().reverse().map(b => <RowLink key={b.id} title={`${b.code} · ${s.recipes.find(r => r.id === b.recipeId)?.name ?? ''}`} sub={`${fmtDate(b.date)} · ${fmtQty(b.made)} made${b.wasted ? `, ${fmtQty(b.wasted)} wasted` : ''}`} right={b.unitCost != null ? `${inr(b.unitCost)} each` : 'Cost not known'} />)} /> : <p className="py-4 text-sm text-muted">No batches yet.</p>}</List></Section>
        </>}
    </Shell>
  )
}

export function LogBatchPage({ path }: { path: string }) {
  const s = useStore(); const [rid, setRid] = useState(qs().get('recipe') ?? (s.recipes.length === 1 ? s.recipes[0].id : '')); const [place, setPlace] = useState(s.places.find(p => p.isHub)?.id ?? ''); const [made, setMade] = useState(''); const [wasted, setWasted] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState('')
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
export const STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal'].map(x => ({ value: x, label: x }))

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

export function SellPage({ path }: { path: string }) {
  const s = useStore(); const [q, setQ] = useState(''); const [stat, setStat] = useState('all'); const [per, setPer] = useState('all'); const [sort, setSort] = useState('new'); const [from, setFrom] = useState(''); const [to, setTo] = useState('')
  const cust = (id: string) => s.customers.find(c => c.id === id)?.name ?? ''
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
    <Shell title="Sell" path={path} action={<HeaderBtn onClick={() => go('/sell/invoice')}>Invoice</HeaderBtn>}>
      <SellSwitch on="sales" />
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
      <Button kind="ghost" onClick={() => go('/sell/offline')}>Record a shop or cash sale</Button>
      {s.offlineSales.length > 0 && <Section title="Shop or cash sales"><List><Fold n={3} items={s.offlineSales.slice().reverse().map(o => <RowLink key={o.id} title={`${s.products.find(p => p.id === o.productId)?.name ?? ''} × ${fmtQty(o.qty)}`} sub={`${o.whereSold} · ${fmtDate(o.date)}`} right={inr(o.qty * o.price)} />)} /></List></Section>}
    </Shell>
  )
}

export function NewInvoicePage({ path }: { path: string }) {
  const s = useStore()
  const ord = s.orders.find(o => o.id === qs().get('order') && !o.done)
  const [cid, setCid] = useState(ord?.customerId ?? ''); const [nm, setNm] = useState(''); const [st, setSt] = useState(''); const [gstin, setGstin] = useState('')
  const [chan, setChan] = useState(''); const [cod, setCod] = useState('no')
  const [place, setPlace] = useState(s.places.find(p => p.isHub)?.id ?? ''); const [lines, setLines] = useState(ord ? ord.lines.map(l => ({ productId: l.productId, qty: String(l.qty), price: String(l.price) })) : [{ productId: '', qty: '', price: '' }]); const [err, setErr] = useState('')
  if (!s.products.length || !s.places.length) return <Shell title="New invoice" path={path} sub><Empty icon={<Receipt size={28} />} title="One step first" text={`Add ${!s.products.length && !s.places.length ? 'a product and a place' : !s.products.length ? 'a product with a price' : 'a place that holds stock'}, then you come straight back here.`}><div className="space-y-2">{!s.products.length && <Button onClick={() => go('/products/add')}>Add product</Button>}{!s.places.length && <Button kind={s.products.length ? 'primary' : 'ghost'} onClick={() => go('/places/add')}>Add place</Button>}</div></Empty></Shell>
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
      if (newCust) { if (!nm.trim() || !st) return setErr('Customer name and state are needed.'); id = await addCustomer({ name: nm.trim(), state: st, gstin: gstin.trim() || undefined }); setCid(id) }
      const ok = lines.filter(l => l.productId && num(l.qty) > 0 && num(l.price) >= 0)
      if (!ok.length) return setErr('Add at least one product with a quantity.')
      const inv = await createInvoice({ customerId: id, placeId: place, date: todayISO(), channelId: chan || undefined, cod: cod === 'yes', lines: ok.map(l => ({ productId: l.productId, qty: num(l.qty), price: num(l.price) })) })
      if (ord) await completeOrder(ord.id)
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
          <div className="mt-3 flex justify-between gap-3 border-t border-line pt-3"><div className="min-w-0"><div className="text-xs text-muted">Billed to</div><div className="font-medium">{c?.name}</div><div className="text-xs text-muted">{c?.state}{c?.gstin ? ' · ' + c.gstin : ''}</div><div className="text-xs text-muted">Place of supply: {inv.supplyState}</div></div><div className="shrink-0 text-right"><div className="text-xs text-muted">Date</div><div className="font-medium">{fmtDate(inv.date)}</div></div></div>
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
        <p className="px-1 text-xs text-muted">Amount in words: {rupeesInWords(inv.total)}</p>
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
      <div className="grid grid-cols-2 gap-3"><NumberField label="Quantity" value={qty} onChange={setQty} /><NumberField label="Price each (with GST)" prefix="₹" value={price} onChange={setPrice} /></div>
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Record sale</Save>
    </Shell>
  )
}

/* ---------- Expenses ---------- */
const CATS = ['Rent', 'Courier', 'Marketing', 'Packaging', 'Tools', 'Fees', 'Other']
export function MoneyPage({ path }: { path: string }) {
  const [err, setErr] = useState('')
  const s = useStore(); const mo = todayISO().slice(0, 7); const rep = monthReport(s, mo)
  const owed = s.invoices.reduce((a, i) => a + balanceOf(s, i), 0)
  const bills = s.expenses.filter(isBill); const billsTotal = bills.reduce((a, b) => a + b.amount, 0)
  const recent = [...s.expenses, ...stockRows(s)].sort((a, b) => b.date.localeCompare(a.date))
  const who = (id?: string) => id ? s.partners.find(p => p.id === id)?.name ?? '' : 'Business funds'
  return (
    <Shell title="Money" path={path} action={<HeaderBtn onClick={() => go('/costs/add')}>Cost</HeaderBtn>}>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="To receive" value={inr(owed)} tone={owed > 0 ? 'text-warn' : ''} onClick={() => go('/owed')} />
        <Stat label="Bills to pay" value={inr(billsTotal)} tone={billsTotal > 0 ? 'text-warn' : ''} onClick={() => go('/bills')} />
        <Stat label="Spent this month" value={inr(rep.costs + stockBought(s, mo))} onClick={() => go('/costs')} />
        <Stat label="Profit this month" value={inr(rep.net)} tone={rep.net < 0 ? 'text-bad' : 'text-ok'} onClick={() => go('/report')} />
      </div>
      <Section title="Reports and partners"><List>
        <RowLink title="Profit and loss report" sub="By month or year, print or CSV" onClick={() => go('/report')} icon={<Wallet size={16} />} />
        <RowLink title="Sales and partner reports" sub="By product, channel, customer or partner" onClick={() => go('/report/sales')} icon={<Boxes size={16} />} />
        <RowLink title="GST for the month" sub="Collected, credit, and what to pay" onClick={() => go('/report/gst')} icon={<Percent size={16} />} />
        <RowLink title="Partners" sub="Money put in, taken out and shares" onClick={() => go('/partners')} icon={<Users size={16} />} />
      </List></Section>
      {(() => { const by: Record<string, number> = {}; const add = (k: string, v: number) => { by[k] = (by[k] ?? 0) + v }
        s.expenses.filter(e => e.date.startsWith(mo)).forEach(e => add(e.category, expenseCost(s, e))); add('Materials and stock', stockBought(s, mo))
        const rows = Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); const tot = rows.reduce((a, [, v]) => a + v, 0)
        return rows.length > 0 && <Section title="Where the money went this month"><List>{rows.map(([k, v]) => <RowLink key={k} title={k} sub={Math.round(v / tot * 100) + '% of spending'} right={<span className="font-medium">{inr(v)}</span>} />)}</List></Section> })()}
      <MoneyInsights />
      {err && <Banner tone="bad">{err}</Banner>}
      <Section title="Recent expenses"><List>{recent.length ? <><Fold n={5} label="Show more" items={recent.map(e => <RowLink key={e.id} title={e.category + (e.vendor ? ' · ' + e.vendor : '')} sub={`${fmtDate(e.date)} · ${isBill(e) ? 'Not paid yet' : who(e.paidBy)}`} right={inr(e.amount)} onClick={() => askCancel(e, setErr)} />)} /><RowLink title="All expenses" onClick={() => go('/costs')} /></> : <p className="py-4 text-sm text-muted">No expenses yet. Tap + to add one.</p>}</List></Section>
    </Shell>
  )
}

/* Tap an expense or a purchase: confirm, then cancel it. Used by the Expenses list and the Money tab. */
function askCancel(e: Expense & { stock?: true }, setErr: (m: string) => void) {
  const stock = 'stock' in e
  ask({ title: stock ? 'Cancel this purchase?' : 'Cancel this cost?', text: stock
    ? `${e.category} ${inr(e.amount)} is removed from your spending and the stock it added is taken out. If a partner paid it, an opposite line is added to their account. Add the purchase again with the right details.`
    : `${e.category} ${inr(e.amount)} will be removed from your costs and profit. If a partner paid it, an opposite line is added to their account. Add the cost again with the right details.`, ok: stock ? 'Cancel purchase' : 'Cancel cost', danger: true })
    .then(y => { if (y) run(() => stock ? cancelPurchase(e.id) : cancelExpense(e.id), stock ? 'Purchase cancelled' : 'Cost cancelled', () => setErr(''), setErr) })
}
export function CostsPage({ path }: { path: string }) {
  const s = useStore(); const mo = todayISO().slice(0, 7)
  const month = s.expenses.filter(e => e.date.startsWith(mo)).reduce((a, e) => a + expenseCost(s, e), 0) + stockBought(s, mo)
  const every = [...s.expenses, ...stockRows(s)].sort((a, b) => b.date.localeCompare(a.date))
  const [pf, setPf] = useState('all')
  const paid = (e: Expense) => !isBill(e)
  const sumBy = (k: string) => every.filter(e => paid(e as Expense) && (k === 'all' || (k === 'biz' ? !e.paidBy : e.paidBy === k))).reduce((a, e) => a + e.amount, 0)
  const all = pf === 'all' ? every : every.filter(e => pf === 'biz' ? !e.paidBy : e.paidBy === pf)
  const who = (id?: string) => id ? s.partners.find(p => p.id === id)?.name ?? '' : 'Business funds'
  const due = repeatsDue(s); const [err, setErr] = useState('')
  return (
    <Shell title="Expenses" path={path} sub action={every.length ? <HeaderBtn onClick={() => go('/costs/add')}>Add</HeaderBtn> : undefined}>
      {due.length > 0 && <Banner tone="warn">{due.length} repeating {due.length === 1 ? 'expense is' : 'expenses are'} due ({[...new Set(due.map(d => d.template.category))].join(', ')}).<div className="mt-2 max-w-48"><Button kind="ghost" onClick={() => run(() => addRepeats(), 'Added', () => setErr(''), setErr)}>Add them now</Button></div></Banner>}
      {err && <Banner tone="bad">{err}</Banner>}
      {every.length > 0 && <Chips label="" value={pf} onChange={setPf} options={[{ value: 'all', label: 'All ' + inr(sumBy('all')) }, ...s.partners.map(p => ({ value: p.id, label: p.name + ' ' + inr(sumBy(p.id)) })), ...(sumBy('biz') > 0 ? [{ value: 'biz', label: 'Business ' + inr(sumBy('biz')) }] : [])]} />}
      {every.length === 0 ? <Empty icon={<Wallet size={28} />} title="No expenses yet" text="Add rent, courier, ads and other spending."><Button onClick={() => go('/costs/add')}>Add a cost</Button></Empty>
        : <>{pf === 'all' && <Stat label="This month" value={inr(month)} />}
          {all.length === 0 && <Empty icon={<Wallet size={28} />} title="Nothing here" text="No expenses for this payer." />}
          <List>{all.map(e => <RowLink key={e.id} title={e.category + (e.vendor ? ' · ' + e.vendor : '')} sub={`${fmtDate(e.date)} · ${isBill(e as Expense) ? 'Not paid yet' : who(e.paidBy)}${'repeat' in e && e.repeat ? ' · repeats monthly' : ''}`} right={inr(e.amount)} meta={trace(s, e.by, e.ts)} onClick={() => askCancel(e, setErr)} />)}</List><p className="text-center text-xs text-muted">Made a mistake? Tap a cost or purchase to cancel it, then add it again.</p></>}
    </Shell>
  )
}
function ExpenseForm() {
  const s = useStore(); const acct = useAccount(); const [cat, setCat] = useState(''); const [custom, setCustom] = useState(false); const [amt, setAmt] = useState(''); const [vendor, setVendor] = useState(''); const [by, setBy] = useState(''); const [date, setDate] = useState(todayISO()); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  const [unpaid, setUnpaid] = useState('no'); const [due, setDue] = useState(todayISO())
  const gst = useGstFields()
  const save = () => {
    if (!cat.trim()) return setErr('Choose or type a category.')
    if (!(num(amt) > 0)) return setErr('Enter the amount.')
    run(() => addExpense({ category: cat.trim(), amount: num(amt), date, paidBy: unpaid === 'yes' ? undefined : by || undefined, vendor: vendor.trim() || undefined, note: note.trim() || undefined, dueOn: unpaid === 'yes' ? due : undefined }, gst.value), 'Cost added', () => back('/costs'), setErr)
  }
  return (
    <>
      <Chips label="Category" value={custom ? 'Other' : cat} onChange={v => { if (v === 'Other') { setCustom(true); setCat('') } else { setCustom(false); setCat(v) } }} options={CATS.map(c => ({ value: c, label: c }))} />
      {custom && <TextField label="Type the category" value={cat} onChange={setCat} />}
      <NumberField label={gst.rate > 0 ? 'Bill total (with GST)' : 'Amount'} prefix="₹" value={amt} onChange={setAmt} hint={gst.rate > 0 && num(amt) > 0 ? `GST ${inr(splitGst(num(amt), gst.rate).tax)} included, ${inr(splitGst(num(amt), gst.rate).taxable)} before GST` : undefined} />
      {gst.node}
      <TextField label="Paid to (optional)" value={vendor} onChange={setVendor} />
      <Chips label="Paid?" value={unpaid} onChange={setUnpaid} options={[{ value: 'no', label: 'Already paid' }, { value: 'yes', label: 'Not paid yet' }]} />
      {unpaid === 'yes' ? <TextField label="Pay by" type="date" value={due} onChange={setDue} hint="It shows under Bills to pay until you pay it." />
        : <Chips label="Paid by" value={by} onChange={setBy} options={payerOpts(s, acct?.id)} />}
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
    <Shell title="Add a cost" path={path} sub action={what === 'stock' ? <HeaderBtn onClick={() => go('/stock/add?from=cost')}>Material</HeaderBtn> : undefined}>
      <Chips label="What did you buy?" value={what} onChange={setWhat} options={[{ value: 'stock', label: 'Material or stock' }, { value: 'running', label: 'Rent, courier, other' }]} />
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
  const s = useStore(); const months = monthsWithData(s); const years = [...new Set(months.map(m => String(fyOf(m))))]
  const [mode, setMode] = useState<'month' | 'year'>('month'); const [ym, setYm] = useState(months[0]); const [yr, setYr] = useState(years[0])
  const period = mode === 'month' ? ym : yr
  const r = mode === 'month' ? monthReport(s, period) : fyReport(s, +yr)
  const label = (m: string) => new Date(m + '-01').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
  const periodLabel = mode === 'month' ? label(ym) : fyLabel(+yr)
  const byCat = Object.entries(s.expenses.filter(e => mode === 'month' ? e.date.startsWith(period) : fyOf(e.date.slice(0, 7)) === +yr).reduce<Record<string, number>>((a, e) => { a[e.category] = (a[e.category] ?? 0) + expenseCost(s, e); return a }, {})).sort((x, y) => y[1] - x[1])
  const yearMonths = mode === 'year' ? fyMonths(+yr).map(m => ({ m, r: monthReport(s, m) })).filter(x => x.r.sales || x.r.costs || x.r.cogs || x.r.gifts) : []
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
        <Chips label="" value={mode} onChange={v => setMode(v as 'month' | 'year')} options={[{ value: 'month', label: 'A month' }, { value: 'year', label: 'Financial year' }]} />
        {mode === 'month'
          ? months.length < 2 ? null : <SelectField label="Month" value={ym} onChange={setYm} options={months.map(m => ({ value: m, label: label(m) }))} />
          : <SelectField label="Financial year (Apr to Mar)" value={yr} onChange={setYr} options={years.map(y => ({ value: y, label: fyLabel(+y) }))} />}
      </div>
      <h2 className="hidden text-lg font-semibold print:block">{s.business?.name || 'Profit and loss'} · Profit and loss · {periodLabel}</h2>
      <div className="rounded-[2rem] bg-ink p-6 text-canvas">
        <div className="text-sm opacity-70">Profit, {periodLabel}</div>
        <div className={`mt-1 text-4xl font-semibold tracking-tight ${r.net < 0 ? 'text-[#f87171]' : ''}`}>{inr(r.net)}</div>
      </div>
      <div className="rounded-3xl border border-line bg-card px-4 py-1">
        <Row k="Sales (before GST)" v={r.sales} />
        {r.returned > 0 && <Row k="Returned by customers" v={-r.returned} />}
        <Row k="Cost of what was sold" v={-r.cogs} />
        <Row k="Gross profit" v={r.gross} strong />
        {r.fees > 0 && <Row k="Channel fees" v={-r.fees} />}
        {r.gifts > 0 && <Row k="Gifts, samples and damaged stock" v={-r.gifts} />}
        <Row k="Expenses" v={-r.costs} />
        <Row k={mode === 'month' ? 'Profit for the month' : 'Profit for the financial year'} v={r.net} strong tone={r.net < 0 ? 'text-bad' : 'text-ok'} />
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
        <RowLink title="GST for the month" sub="Collected, credit and what is left to pay" onClick={() => go('/report/gst')} />
        {s.partners.length > 1 && <RowLink title="Change the profit split" onClick={() => go('/report/split')} />}
      </div>
      <p className="text-sm text-muted">GST collected is not income, so it is left out. Bills not yet paid are counted as costs in the month they belong to.</p>
    </Shell>
  )
}
