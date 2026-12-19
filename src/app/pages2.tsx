import { useState } from 'react'
import { Undo2, Receipt, Check, Users, Percent, Trash2, Download, Truck, Pencil } from 'lucide-react'
import { useAccount } from '../auth'
import { payees, vendorCosts, addOrder, deleteOrder, orderShort, useStore, inr, fmtQty, todayISO, addReturn, addGift, adjustStock, stockOf, editCustomer, archiveCustomer, payBill, isBill, addChannel, saveSplit, balanceOf, returnedQty, refundedOn, cancelInvoice, gstPosition, monthsWithData, creditAtRisk, salesBy, partnerSpend, salesRegister, purchaseRegister, hsnSummary, toCsv } from './store'
import { ask, HeaderBtn, Shell, Button, Banner, Section, List, RowLink, Empty, Stat, TextField, NumberField, SelectField, Chips, Save, go, back, num } from './ui'
import { SellSwitch } from './products'
import { fmtDate, run, qs, itemOpts, placeOpts, payerOpts, NeedSetup, STATES } from './pages'

/* ---------- Returns ---------- */
export function ReturnPage({ path }: { path: string }) {
  const s = useStore(); const iid = qs().get('i') ?? ''; const inv = s.invoices.find(i => i.id === iid)
  const [pid, setPid] = useState(''); const [qty, setQty] = useState('1'); const [restock, setRestock] = useState('yes'); const [refund, setRefund] = useState(''); const [ship, setShip] = useState(''); const [why, setWhy] = useState(''); const [date, setDate] = useState(todayISO()); const [back_, setBack] = useState(''); const [err, setErr] = useState('')
  if (!inv) return <Shell title="Return" path={path} sub><Empty icon={<Undo2 size={28} />} title="Open an invoice first" text="Returns are recorded against the invoice they came from."><Button onClick={() => go('/sell')}>Go to invoices</Button></Empty></Shell>
  const line = inv.lines.find(l => l.productId === pid)
  const shippedFrom = line ? s.movements.some(m => m.kind === 'dispatch' && m.note === inv.number && m.itemId === s.products.find(p => p.id === pid)?.itemId) : true
  const left = line ? line.qty - returnedQty(s, iid, pid) : 0
  const auto = line && num(qty) > 0 ? Math.round(num(qty) * line.price * (1 + line.gst / 100) * 100) / 100 : 0
  const pick = (v: string) => { setPid(v); const l = inv.lines.find(x => x.productId === v); setQty('1'); setRefund(l ? String(Math.round(l.price * (1 + l.gst / 100) * 100) / 100) : '') }
  const changeQty = (v: string) => { setQty(v); if (line && num(v) > 0) setRefund(String(Math.round(num(v) * line.price * (1 + line.gst / 100) * 100) / 100)) }
  const save = () => {
    if (!pid) return setErr('Choose what came back.')
    run(() => addReturn({ invoiceId: iid, productId: pid, qty: num(qty), restock: restock === 'yes', placeId: back_ || undefined, refund: refund === '' ? auto : num(refund), shipping: ship === '' ? 0 : num(ship), reason: why.trim() || undefined, date }), 'Return recorded', () => go('/sell/invoice/' + iid), setErr)
  }
  return (
    <Shell title="Return items" path={path} sub>
      <div className="text-sm"><div className="font-medium">{inv.number}</div><div className="text-muted">{s.customers.find(c => c.id === inv.customerId)?.name}</div></div>
      <SelectField label="What came back" value={pid} onChange={pick} options={inv.lines.filter(l => l.qty - returnedQty(s, iid, l.productId) > 0).map(l => ({ value: l.productId, label: l.desc }))} />
      {line && <>
        <NumberField label="How many" value={qty} onChange={changeQty} hint={`Up to ${fmtQty(left)} can still be returned.`} />
        <Chips label="Is it fit to sell again?" value={restock} onChange={setRestock} options={[{ value: 'yes', label: 'Yes, put back in stock' }, { value: 'no', label: 'No, damaged' }]} />
        {restock === 'yes' && !shippedFrom && <SelectField label="Put back at" value={back_} onChange={setBack} options={placeOpts(s)} hint="No shipping record was found for this sale, so say where the stock goes." />}
        <NumberField label="Refund to customer (with GST)" prefix="₹" value={refund} onChange={setRefund} hint="Filled in from the invoice. Change it for a part refund." />
        <NumberField label="Return shipping cost (optional)" prefix="₹" value={ship} onChange={setShip} hint="Added to your running costs." />
        <TextField label="Reason (optional)" value={why} onChange={setWhy} />
        <TextField label="Date" type="date" value={date} onChange={setDate} />
        {err && <Banner tone="bad">{err}</Banner>}
        <Save onClick={save}>Save return</Save>
      </>}
    </Shell>
  )
}

/* ---------- Cancel an invoice ---------- */
export function CancelInvoiceBox({ id }: { id: string }) {
  const [open, setOpen] = useState(false); const [why, setWhy] = useState(''); const [err, setErr] = useState('')
  if (!open) return <Button kind="danger" onClick={() => setOpen(true)}>Cancel this invoice</Button>
  return (
    <div className="space-y-3 rounded-xl border border-line p-3">
      <Banner tone="warn">The invoice number stays on record as cancelled. Stock goes back to where it was shipped from.</Banner>
      <TextField label="Why is it cancelled?" value={why} onChange={setWhy} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Button kind="danger" onClick={() => run(() => cancelInvoice(id, why), 'Invoice cancelled', () => setOpen(false), setErr)}>Yes, cancel it</Button>
      <Button kind="ghost" onClick={() => setOpen(false)}>Keep it</Button>
    </div>
  )
}

/* ---------- Adjust stock: gifts, samples, damage, own use, recounts ---------- */
const REASONS = ['Gift', 'Sample', 'Damaged', 'Own use', 'Recount']
export function GiftPage({ path }: { path: string }) {
  const s = useStore(); const [kind, setKind] = useState('Gift'); const [who, setWho] = useState(''); const [item, setItem] = useState(qs().get('item') ?? ''); const [place, setPlace] = useState(s.places.find(p => p.isHub)?.id ?? ''); const [qty, setQty] = useState(''); const [dir, setDir] = useState('-'); const [by, setBy] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  if (!s.items.length || !s.places.length) return <NeedSetup path={path} title="Adjust stock" />
  const name = (id: string) => s.items.find(i => i.id === id)?.name ?? ''
  const recount = kind === 'Recount'
  const save = () => {
    if (!item || !place) return setErr('Choose the item and the place.')
    if (!(num(qty) > 0)) return setErr('Enter how much.')
    const done = () => { setQty(''); setWho(''); setNote(''); setErr('') }
    if (recount) run(() => adjustStock({ itemId: item, placeId: place, qty: dir === '-' ? -num(qty) : num(qty), note: note.trim() || 'Recount', date: todayISO() }), 'Stock adjusted', () => back('/stock'), setErr)
    else run(() => addGift({ kind, recipient: who.trim() || undefined, itemId: item, placeId: place, qty: num(qty), approvedBy: by || undefined, note: note.trim() || undefined, date: todayISO() }), 'Recorded', done, setErr)
  }
  const unit = s.items.find(i => i.id === item)?.unit
  const month = s.gifts.filter(g => g.date.startsWith(todayISO().slice(0, 7))).reduce((a, g) => a + g.qty * (g.unitCost ?? 0), 0)
  return (
    <Shell title="Adjust stock" path={path} sub>
      <Chips label="Reason" value={kind} onChange={setKind} options={REASONS.map(k => ({ value: k, label: k }))} />
      {!recount && <p className="-mt-2 text-sm text-muted">Leaves your stock and counts as a cost in profit and loss.</p>}
      <SelectField label="Item" value={item} onChange={setItem} options={itemOpts(s)} />
      <SelectField label="Place" value={place} onChange={setPlace} options={placeOpts(s)} hint={item && place ? `${fmtQty(stockOf(s, item, place))} ${unit} here now` : undefined} />
      {recount && <Chips label="Change" value={dir} onChange={setDir} options={[{ value: '-', label: 'Remove' }, { value: '+', label: 'Add' }]} />}
      <NumberField label="Quantity" value={qty} onChange={setQty} suffix={unit} />
      {!recount && <TextField label="Given to (optional)" value={who} onChange={setWho} placeholder="Name or shop" />}
      {!recount && s.partners.length > 0 && <Chips label="Approved by (optional)" value={by} onChange={setBy} options={[{ value: '', label: 'No one' }, ...s.partners.map(p => ({ value: p.id, label: p.name }))]} />}
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={save}>Save</Save>
      {s.gifts.length > 0 && <Section title="Recent"><Stat label="Cost this month" value={inr(month)} /><List>{s.gifts.slice().reverse().slice(0, 20).map(g => <RowLink key={g.id} title={`${g.kind}: ${name(g.itemId)} × ${fmtQty(g.qty)}`} sub={`${g.recipient ? g.recipient + ' · ' : ''}${fmtDate(g.date)}`} right={g.unitCost != null ? inr(g.qty * g.unitCost) : ''} />)}</List></Section>}
    </Shell>
  )
}

/* ---------- Bills to pay ---------- */
export function BillsPage({ path }: { path: string }) {
  const s = useStore(); const bills = s.expenses.filter(isBill).sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? ''))
  return (
    <Shell title="Bills to pay" path={path} sub>
      {bills.length === 0 ? <Empty icon={<Check size={28} />} title="No bills waiting" text="When you add a cost and tick that it is not paid yet, it waits here until you pay it."><Button onClick={() => go('/costs/add')}>Add a cost</Button></Empty>
        : <><Stat label="Total to pay" value={inr(bills.reduce((a, b) => a + b.amount, 0))} tone="text-warn" />
          <List>{bills.map(b => { const late = (b.dueOn ?? '') < todayISO(); return <RowLink key={b.id} title={b.category + (b.vendor ? ' · ' + b.vendor : '')} sub={`Due ${fmtDate(b.dueOn!)}${late ? ' · late' : ''}`} right={<span className={late ? 'font-medium text-bad' : 'font-medium'}>{inr(b.amount)}</span>} onClick={() => go('/bills/pay/' + b.id)} /> })}</List></>}
    </Shell>
  )
}
export function PayBillPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const acct = useAccount(); const b = s.expenses.find(e => e.id === id); const [by, setBy] = useState(''); const [date, setDate] = useState(todayISO()); const [err, setErr] = useState('')
  if (!b) return <Shell title="Pay bill" path={path} sub><Empty icon={<Receipt size={28} />} title="Bill not found" text="" /></Shell>
  return (
    <Shell title="Pay bill" path={path} sub>
      <div className="text-sm"><div className="font-medium">{b.category}{b.vendor ? ' · ' + b.vendor : ''}</div><div className="text-muted">{inr(b.amount)} · due {b.dueOn ? fmtDate(b.dueOn) : ''}</div></div>
      <Chips label="Paid by" value={by} onChange={setBy} options={payerOpts(s, acct?.id)} />
      <TextField label="Date paid" type="date" value={date} onChange={setDate} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={() => run(() => payBill(id, { paidBy: by || undefined, date }), 'Marked as paid', () => back('/bills'), setErr)}>Mark as paid</Save>
    </Shell>
  )
}

/* ---------- Sales channels ---------- */
export function ChannelsPage({ path }: { path: string }) {
  const s = useStore(); const [name, setName] = useState(''); const [fee, setFee] = useState(''); const [err, setErr] = useState('')
  return (
    <Shell title="Sales channels" path={path} sub>
      <Banner>Add Amazon, Blinkit, DMart or any place you sell online. Enter the share of the sale they keep as a fee, and it comes off profit for every invoice marked with that channel.</Banner>
      {s.channels.length > 0 && <List>{s.channels.map(c => <RowLink key={c.id} title={c.name} right={`${c.feePct}% fee`} />)}</List>}
      <Section title="Add a channel">
        <TextField label="Name" value={name} onChange={setName} placeholder="Amazon" />
        <NumberField label="Fee they keep" suffix="%" value={fee} onChange={setFee} hint="Total of commission, fixed fee and shipping, as a share of the sale." />
        {err && <Banner tone="bad">{err}</Banner>}
        <Save onClick={() => { if (!name.trim()) return setErr('Enter the channel name.'); run(() => addChannel({ name: name.trim(), feePct: fee === '' ? 0 : num(fee) }), 'Channel added', () => { setName(''); setFee(''); setErr('') }, setErr) }}>Add channel</Save>
      </Section>
    </Shell>
  )
}

/* ---------- Customers ---------- */
export function CustomersPage({ path }: { path: string }) {
  const s = useStore()
  return (
    <Shell title="Sell" path={path}>
      <SellSwitch on="customers" />
      {s.customers.length === 0 ? <Empty icon={<Users size={28} />} title="No customers yet" text="Customers are added when you make an invoice."><Button onClick={() => go('/sell/invoice')}>New invoice</Button></Empty>
        : <List>{s.customers.map(c => { const inv = s.invoices.filter(i => i.customerId === c.id && !i.cancelled); const owed = inv.reduce((a, i) => a + balanceOf(s, i), 0); const billed = inv.reduce((a, i) => a + i.total - refundedOn(s, i.id), 0)
          return <RowLink key={c.id} onClick={() => go('/sell/customers/' + c.id)} title={c.name} sub={`${c.state}${c.gstin ? ' · ' + c.gstin : ''} · ${inv.length} ${inv.length === 1 ? 'invoice' : 'invoices'}`} right={<span className="text-right"><span className="block">{inr(billed)}</span>{owed > 0 && <span className="block text-xs text-warn">owes {inr(owed)}</span>}</span>} /> })}</List>}
    </Shell>
  )
}

/* ---------- Profit split ---------- */
export function SplitPage({ path }: { path: string }) {
  const s = useStore(); const n = s.partners.length
  const equal = () => Object.fromEntries(s.partners.map((p, i) => [p.id, String(i < n - 1 ? Math.floor(10000 / Math.max(n, 1)) / 100 : Number((100 - Math.floor(10000 / Math.max(n, 1)) / 100 * (n - 1)).toFixed(2)))]))
  const [v, setV] = useState<Record<string, string>>(() => { const e = equal(); return Object.fromEntries(s.partners.map(p => [p.id, String(s.split[p.id] ?? e[p.id])])) }); const [err, setErr] = useState('')
  const total = s.partners.reduce((a, p) => a + (num(v[p.id] ?? '') || 0), 0)
  return (
    <Shell title="Profit split" path={path} sub>
      <Banner>Choose each partner's share of the profit. By default it is equal. The shares must add up to 100.</Banner>
      {s.partners.map(p => <NumberField key={p.id} label={p.name} suffix="%" value={v[p.id] ?? ''} onChange={x => setV(o => ({ ...o, [p.id]: x }))} />)}
      <div className={`flex justify-between text-sm ${Math.abs(total - 100) < 0.01 ? 'text-ok' : 'text-bad'}`}><span><Percent size={14} className="mr-1 inline" />Total</span><span>{Number(total.toFixed(2))}%</span></div>
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={() => run(() => saveSplit(Object.fromEntries(s.partners.map(p => [p.id, num(v[p.id] ?? '') || 0]))), 'Split saved', () => back('/report'), setErr)}>Save split</Save>
      <Button kind="ghost" onClick={() => setV(equal())}>Make it equal</Button>
    </Shell>
  )
}

/* ---------- Edit customer ---------- */
export function EditCustomerPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const c = s.customers.find(x => x.id === id)
  const [name, setName] = useState(c?.name ?? ''); const [state, setState] = useState(c?.state ?? ''); const [gstin, setGstin] = useState(c?.gstin ?? ''); const [err, setErr] = useState('')
  if (!c) return <Shell title="Edit customer" path={path} sub><Empty icon={<Users size={28} />} title="Customer not found" text="" /></Shell>
  return (
    <Shell title="Edit customer" path={path} sub>
      <TextField label="Name" value={name} onChange={setName} />
      <SelectField label="State" value={state} onChange={setState} options={STATES} hint="Decides CGST and SGST or IGST on new invoices." />
      <TextField label="GSTIN (optional)" value={gstin} onChange={setGstin} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={() => run(() => editCustomer(c.id, { name, state, gstin: gstin.trim().toUpperCase() || undefined }), 'Saved', () => back('/sell/customers'), setErr)}>Save changes</Save>
      <button onClick={() => ask({ title: 'Remove this customer?', text: 'They are hidden from the lists. Their past invoices are kept.', ok: 'Remove', danger: true }).then(yes => { if (yes) run(() => archiveCustomer(c.id), 'Customer removed', () => back('/sell/customers'), setErr) })} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-bad/30 text-sm font-medium text-bad"><Trash2 size={16} />Remove customer</button>
    </Shell>
  )
}

/* ---------- GST for a month: collected, credit, what is left to pay ---------- */
export function GstPage({ path }: { path: string }) {
  const s = useStore(); const months = monthsWithData(s); const [ym, setYm] = useState(months[0])
  const p = gstPosition(s, ym); const label = (m: string) => new Date(m + '-01').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
  const risk = creditAtRisk(s)
  const save = (name: string, rows: (string | number | undefined)[][]) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' })); a.download = `${name}-${ym}.csv`; a.click(); URL.revokeObjectURL(a.href) }
  return (
    <Shell title="GST for the month" path={path} sub>
      {months.length > 1 && <SelectField label="Month" value={ym} onChange={setYm} options={months.map(m => ({ value: m, label: label(m) }))} />}
      <div className="rounded-[2rem] bg-ink p-6 text-canvas">
        <div className="text-sm opacity-70">{p.net > 0 ? `To pay, ${label(ym)}` : p.net < 0 ? `Credit to carry forward, ${label(ym)}` : label(ym)}</div>
        <div className="mt-1 text-4xl font-semibold tracking-tight">{inr(Math.abs(p.net))}</div>
      </div>
      <div className="rounded-3xl border border-line bg-card px-4 py-1">
        <div className="flex justify-between py-2.5 text-sm text-muted"><span>GST collected on invoices</span><span>{inr(p.collected)}</span></div>
        {p.shop > 0 && <div className="flex justify-between py-2.5 text-sm text-muted"><span>of which shop sales</span><span>{inr(p.shop)}</span></div>}
        <div className="flex justify-between py-2.5 text-sm text-muted"><span>GST credit from purchases</span><span>-{inr(p.bought)}</span></div>
        {p.reversed > 0 && <div className="flex justify-between py-2.5 text-sm text-muted"><span>Credit paid back on gifts and samples</span><span>+{inr(p.reversed)}</span></div>}
        <div className="flex justify-between border-t border-line py-2.5 text-sm font-semibold"><span>{p.net < 0 ? 'Credit left' : 'To pay'}</span><span>{inr(Math.abs(p.net))}</span></div>
      </div>
      {risk.length > 0 && <Banner tone="bad">{risk.length === 1 ? 'A supplier bill is' : `${risk.length} supplier bills are`} unpaid for 150 days or more ({inr(risk.reduce((a, x) => a + x.tax, 0))} of credit). Credit has to be paid back if a supplier is not paid within 180 days. <button type="button" className="underline" onClick={() => go('/bills')}>Pay now</button></Banner>}
      {p.net < 0 && <p className="text-sm text-muted">Credit keeps carrying forward because you pay less GST on sales than you paid on purchases. If this builds up month after month, ask your CA whether you can claim a refund.</p>}
      {p.noGstin.length > 0 && <Banner tone="warn">{p.noGstin.length} {p.noGstin.length === 1 ? 'bill has' : 'bills have'} no supplier GSTIN, so {inr(p.noGstinTax)} of credit may be refused. Ask the supplier for a tax invoice.</Banner>}
      {p.blocked > 0 && <p className="text-sm text-muted">{inr(p.blocked)} of GST was marked as not claimable and is counted as a cost.</p>}
      <Section title="Bills with GST"><List>{p.rows.length ? p.rows.slice().sort((a, b) => b.date.localeCompare(a.date)).map(x => <RowLink key={x.id} title={x.label} sub={`${fmtDate(x.date)} · ${x.rate}%${x.gstin ? ' · ' + x.gstin : ' · no GSTIN'}${x.billNo ? ' · ' + x.billNo : ''}`} right={<span className="text-right"><span className={x.eligible ? '' : 'text-muted line-through'}>{inr(x.tax)}</span><span className="block text-xs text-muted">{x.eligible ? 'Claimable' : 'Blocked'}</span></span>} />) : <p className="py-4 text-sm text-muted">No bills with GST this month. When you add stock or a cost, choose its GST rate.</p>}</List></Section>
      <Section title="For your CA"><List>
        <RowLink title="Sales register" sub="Every invoice and shop sale, line by line" icon={<Download size={16} />} onClick={() => save('sales-register', salesRegister(s, ym))} />
        <RowLink title="Purchase register" sub="Bills with supplier GSTIN, GST and credit" icon={<Download size={16} />} onClick={() => save('purchase-register', purchaseRegister(s, ym))} />
        <RowLink title="HSN summary" sub="Sales grouped by HSN code and rate" icon={<Download size={16} />} onClick={() => save('hsn-summary', hsnSummary(s, ym))} />
      </List></Section>
      <p className="text-sm text-muted">This is a guide to talk through with your CA, who decides what is finally claimable. Shop sale prices are taken as including GST.</p>
    </Shell>
  )
}

export function SalesReportPage({ path }: { path: string }) {
  const s = useStore(); const months = monthsWithData(s); const [ym, setYm] = useState(months[0]); const [by, setBy] = useState<'product' | 'channel' | 'customer' | 'partner'>('product')
  const label = (m: string) => m === 'all' ? 'All time' : new Date(m + '-01').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
  const rows = by === 'partner' ? [] : salesBy(s, by, ym); const ps = by === 'partner' ? partnerSpend(s, ym) : []
  const total = rows.reduce((a, r) => a + r.revenue, 0); const profit = rows.reduce((a, r) => a + r.profit, 0)
  return (
    <Shell title="Reports" path={path} sub>
      <Chips label="Look at" value={by} onChange={v => setBy(v as typeof by)} options={[{ value: 'product', label: 'Product' }, { value: 'channel', label: 'Channel' }, { value: 'customer', label: 'Buyer' }, { value: 'partner', label: 'Partner' }]} />
      <SelectField label="Period" value={ym} onChange={setYm} options={[{ value: 'all', label: 'All time' }, ...months.map(m => ({ value: m, label: label(m) }))]} />
      {by === 'partner'
        ? <Section title="Who paid for what"><List>{ps.some(x => x.total > 0) ? ps.map(x => <RowLink key={x.partner.id} title={x.partner.name} sub={`Costs ${inr(x.costs)} · Stock ${inr(x.bought)}`} right={inr(x.total)} />) : <p className="py-4 text-sm text-muted">No costs paid by partners in this period.</p>}</List></Section>
        : <>
          <div className="grid grid-cols-2 gap-3"><Stat label="Sales, before GST" value={inr(total)} /><Stat label="Profit on these sales" value={inr(profit)} tone={profit < 0 ? 'text-bad' : 'text-ok'} /></div>
          <Section title={by === 'product' ? 'Best sellers' : by === 'channel' ? 'By channel' : 'By customer'}><List>{rows.length ? rows.map(r => <RowLink key={r.key} title={r.name} sub={`${fmtQty(r.qty)} sold · profit ${r.unknownCost ? 'not known' : inr(r.profit)}${r.revenue > 0 && !r.unknownCost ? ' (' + Math.round(r.profit / r.revenue * 100) + '%)' : ''}`} right={inr(r.revenue)} />) : <p className="py-4 text-sm text-muted">No sales in this period.</p>}</List></Section>
          <p className="text-sm text-muted">Profit here is sales less what the stock cost. Costs such as rent and channel fees are in the profit report.</p>
        </>}
    </Shell>
  )
}

export function CustomerPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const c = s.customers.find(x => x.id === id)
  if (!c) return <Shell title="Customer" path={path} sub><Empty icon={<Users size={28} />} title="Customer not found" text="" /></Shell>
  const inv = s.invoices.filter(i => i.customerId === id).sort((a, b) => b.date.localeCompare(a.date)); const live = inv.filter(i => !i.cancelled)
  const billed = live.reduce((a, i) => a + i.total - refundedOn(s, i.id), 0); const owed = live.reduce((a, i) => a + balanceOf(s, i), 0)
  const bought = Object.entries(live.flatMap(i => i.lines).reduce<Record<string, number>>((a, l) => { a[l.desc] = (a[l.desc] ?? 0) + l.qty; return a }, {})).sort((x, y) => y[1] - x[1])
  return (
    <Shell title={c.name} path={path} sub action={<button aria-label="Edit customer" onClick={() => go('/sell/customers/' + id + '/edit')} className="grid size-10 place-items-center rounded-full border border-line"><Pencil size={16} /></button>}>
      <div className="grid grid-cols-2 gap-3"><Stat label="Bought so far" value={inr(billed)} /><Stat label="Still owes" value={inr(owed)} tone={owed > 0 ? 'text-warn' : ''} /></div>
      <p className="px-1 text-sm text-muted">{c.state}{c.gstin ? ' · ' + c.gstin : ''} · {live.length} {live.length === 1 ? 'invoice' : 'invoices'}{live.length > 1 ? ` · average ${inr(billed / live.length)}` : ''}</p>
      {bought.length > 0 && <Section title="What they buy"><List>{bought.slice(0, 5).map(([n, q]) => <RowLink key={n} title={n} right={fmtQty(q)} />)}</List></Section>}
      <Section title="Invoices"><List>{inv.length ? inv.map(i => <RowLink key={i.id} onClick={() => go('/sell/invoice/' + i.id)} title={i.number} sub={`${fmtDate(i.date)}${i.cancelled ? ' · cancelled' : balanceOf(s, i) > 0 ? ' · owes ' + inr(balanceOf(s, i)) : ' · paid'}`} right={inr(i.total)} />) : <p className="py-4 text-sm text-muted">No invoices yet.</p>}</List></Section>
      <Button onClick={() => go('/sell/invoice')}>New invoice</Button>
    </Shell>
  )
}

export function SuppliersPage({ path }: { path: string }) {
  const s = useStore()
  const rows = payees(s).map(sp => { const buys = s.movements.filter(m => m.supplierId === sp.id && m.kind === 'receipt'); const costs = vendorCosts(s, sp.name); const dates = [...buys.map(m => m.at), ...costs.map(e => e.date)]; return { sp, n: buys.length + costs.length, spent: buys.reduce((a, m) => a + m.qty * (m.unitCost ?? 0), 0) + costs.reduce((a, e) => a + e.amount, 0), last: dates.sort().pop() } }).sort((a, b) => (b.last ?? '').localeCompare(a.last ?? ''))
  return (
    <Shell title="Suppliers" path={path} sub>
      {rows.length === 0 ? <Empty icon={<Truck size={28} />} title="No suppliers yet" text="Suppliers appear when you add a supplier or vendor name while buying stock or adding a cost."><Button onClick={() => go('/costs/add?for=stock')}>Buy stock</Button></Empty>
        : <List>{rows.map(r => <RowLink key={r.sp.id} onClick={() => go('/more/suppliers/' + r.sp.id)} title={r.sp.name} sub={`${r.n} ${r.n === 1 ? 'payment' : 'payments'}${r.last ? ' · last ' + fmtDate(r.last) : ''}`} right={inr(r.spent)} />)}</List>}
    </Shell>
  )
}
export function SupplierPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const sp = payees(s).find(x => x.id === id)
  if (!sp) return <Shell title="Supplier" path={path} sub><Empty icon={<Truck size={28} />} title="Supplier not found" text="" /></Shell>
  const buys = s.movements.filter(m => m.supplierId === id && m.kind === 'receipt').sort((a, b) => b.at.localeCompare(a.at))
  const costs = vendorCosts(s, sp.name)
  const name = (iid: string) => s.items.find(i => i.id === iid)
  const unit = (iid: string) => name(iid)?.unit ?? ''
  const byItem = [...new Set(buys.map(b => b.itemId))].map(iid => { const rows = buys.filter(b => b.itemId === iid && b.unitCost != null); const last = rows[0]?.unitCost; const prev = rows[1]?.unitCost; const best = rows.length ? Math.min(...rows.map(r => r.unitCost!)) : undefined; return { iid, last, prev, best, n: rows.length } })
  const stockSpent = buys.reduce((a, m) => a + m.qty * (m.unitCost ?? 0), 0); const costSpent = costs.reduce((a, e) => a + e.amount, 0)
  const gst = s.inputTax.filter(x => (x.source === 'stock' && buys.some(b => b.id === x.refId)) || (x.source === 'expense' && costs.some(e => e.id === x.refId)))
  const owed = costs.filter(isBill).reduce((a, e) => a + e.amount, 0)
  return (
    <Shell title={sp.name} path={path} sub>
      <div className="grid grid-cols-2 gap-3"><Stat label="Paid so far" value={inr(stockSpent + costSpent - owed)} /><Stat label="GST paid to them" value={inr(gst.reduce((a, x) => a + x.tax, 0))} /></div>
      {owed > 0 && <Banner tone="warn">You owe {inr(owed)} to {sp.name}. <button className="underline" onClick={() => go('/bills')}>See bills</button></Banner>}
      {byItem.length > 0 && <Section title="Price per unit"><List>{byItem.map(x => <RowLink key={x.iid} title={name(x.iid)?.name ?? 'Item'} sub={x.best != null ? `Best price ${inr(x.best)}` : ''} right={<span className="text-right"><span className="block">{x.last != null ? inr(x.last) + ' / ' + unit(x.iid) : '-'}</span>{x.last != null && x.prev != null && x.last !== x.prev && <span className={`block text-xs ${x.last > x.prev ? 'text-bad' : 'text-ok'}`}>{x.last > x.prev ? 'Up' : 'Down'} from {inr(x.prev)}</span>}</span>} />)}</List></Section>}
      {buys.length > 0 && <Section title="Stock bought"><List>{buys.map(b => <RowLink key={b.id} title={`${fmtQty(b.qty)} ${unit(b.itemId)} ${name(b.itemId)?.name ?? ''}`} sub={fmtDate(b.at)} right={inr(b.qty * (b.unitCost ?? 0))} />)}</List></Section>}
      {costs.length > 0 && <Section title="Costs"><List>{costs.map(e => <RowLink key={e.id} title={e.category} sub={`${fmtDate(e.date)}${isBill(e) ? ' · unpaid' : ''}`} right={inr(e.amount)} />)}</List></Section>}
    </Shell>
  )
}

/* ---------- Orders ---------- */
export function OrdersPage({ path }: { path: string }) {
  const s = useStore(); const open = s.orders.filter(o => !o.done); const cust = (id: string) => s.customers.find(c => c.id === id)?.name ?? ''
  const total = (o: (typeof open)[number]) => o.lines.reduce((a, l) => a + l.qty * l.price, 0)
  return (
    <Shell title="Sell" path={path} action={<HeaderBtn onClick={() => go('/sell/order')}>Order</HeaderBtn>}>
      <SellSwitch on="orders" />
      {open.length === 0 ? <Empty icon={<Truck size={28} />} title="No open orders" text="Note what a customer wants before you invoice. You will be warned if stock is short or the date is near."><Button onClick={() => go('/sell/order')}>New order</Button></Empty>
        : <Section title={`${open.length} open`}><div className="space-y-3">{open.slice().sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')).map(o => { const short = orderShort(s, o); return (
          <div key={o.id} className="space-y-2 rounded-xl border border-line p-3">
            <div className="flex justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{cust(o.customerId)}</p><p className="text-sm text-muted">{o.due ? 'Due ' + fmtDate(o.due) : 'No date'}{o.note ? ' · ' + o.note : ''}</p></div><p className="font-semibold">{inr(total(o))}</p></div>
            <p className="text-sm text-muted">{o.lines.map(l => `${s.products.find(p => p.id === l.productId)?.name ?? ''} × ${fmtQty(l.qty)}`).join(', ')}</p>
            {short.length > 0 && <p className="text-sm text-warn">Short: {short.map(x => `${x.name} (${fmtQty(x.short)} more)`).join(', ')}</p>}
            <div className="flex gap-2"><Button onClick={() => go('/sell/invoice?order=' + o.id)}>Make invoice</Button><Button kind="ghost" onClick={() => ask({ title: 'Remove this order?', text: 'No invoice is made and stock is not touched.', ok: 'Remove', danger: true }).then(yes => { if (yes) run(() => deleteOrder(o.id), 'Order removed', () => {}, () => {}) })}>Remove</Button></div>
          </div>) })}</div></Section>}
    </Shell>
  )
}
export function NewOrderPage({ path }: { path: string }) {
  const s = useStore(); const [cid, setCid] = useState(''); const [due, setDue] = useState(''); const [note, setNote] = useState(''); const [lines, setLines] = useState([{ productId: '', qty: '', price: '' }]); const [err, setErr] = useState('')
  const setLine = (i: number, v: Partial<(typeof lines)[0]>) => setLines(ls => ls.map((l, j) => j === i ? { ...l, ...v } : l))
  if (!s.customers.length || !s.products.length) return <Shell title="New order" path={path} sub><Empty icon={<Truck size={28} />} title="One step first" text={!s.customers.length ? 'Orders are for existing customers. Make an invoice once to add one.' : 'Add a product first.'} /></Shell>
  return (
    <Shell title="New order" path={path} sub>
      <SelectField label="Customer" value={cid} onChange={setCid} options={s.customers.map(c => ({ value: c.id, label: c.name }))} />
      <TextField label="Needed by (optional)" type="date" value={due} onChange={setDue} />
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      <Section title="Items">{lines.map((l, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-line p-3">
          <SelectField label="Product" value={l.productId} onChange={v => setLine(i, { productId: v, price: String(s.products.find(p => p.id === v)?.price ?? '') })} options={s.products.map(p => ({ value: p.id, label: p.name }))} />
          <div className="grid grid-cols-2 gap-3"><NumberField label="Quantity" value={l.qty} onChange={v => setLine(i, { qty: v })} /><NumberField label="Price each" prefix="₹" value={l.price} onChange={v => setLine(i, { price: v })} /></div>
          {lines.length > 1 && <button onClick={() => setLines(ls => ls.filter((_, j) => j !== i))} className="min-h-11 text-sm text-muted">Remove</button>}
        </div>))}
        <Button kind="ghost" onClick={() => setLines(ls => [...ls, { productId: '', qty: '', price: '' }])}>Add another item</Button></Section>
      {err && <Banner tone="bad">{err}</Banner>}
      <Save onClick={() => run(() => addOrder({ customerId: cid, due: due || undefined, note: note.trim() || undefined, lines: lines.filter(l => l.productId && num(l.qty) > 0).map(l => ({ productId: l.productId, qty: num(l.qty), price: num(l.price) })) }), 'Order saved', () => go('/sell/orders'), setErr)}>Save order</Save>
    </Shell>
  )
}
