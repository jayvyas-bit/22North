import { useMemo, useState } from 'react'
import { Hammer, Trash2, Boxes, Plus, MapPin, Users, Download, Upload, AlertTriangle, PackagePlus, ArrowLeftRight, SlidersHorizontal, Wallet, Search, Check, Circle } from 'lucide-react'
import { useStore, stockOf, putIn, avgCost, inr, fmtQty, todayISO, ITEM_TYPES, addPartner, removePartner, addPlace, addItem, archiveItem, receiveStock, adjustStock, moveStock, addLedger, addRecipe, logBatch, planBatch, remote, exportBackup, importBackup, type ItemType } from './store'
import { Shell, Button, Banner, Section, List, RowLink, Empty, Stat, TextField, NumberField, SelectField, Chips, toast, go, back, num } from './ui'

const typeLabel = (t: ItemType) => ITEM_TYPES.find(x => x.id === t)?.label ?? t
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const run = async (fn: () => unknown, ok: string, then: () => void, setErr: (e: string) => void) => { try { await fn(); toast(ok); then() } catch (e) { setErr((e as Error).message) } }

/* ---------- Home ---------- */
export function HomePage({ path }: { path: string }) {
  const s = useStore()
  const active = s.items.filter(i => !i.archived)
  const low = active.filter(i => i.reorder != null && stockOf(s, i.id) <= i.reorder)
  const spent = s.movements.filter(m => m.kind === 'receipt').reduce((a, m) => a + m.qty * (m.unitCost ?? 0), 0)
  const steps = [
    ...(remote ? [] : [{ done: s.partners.length > 0, label: 'Add your partners', to: '/partners/add' }]),
    { done: s.places.length > 0, label: 'Add where stock is kept', to: '/places/add' },
    { done: active.length > 0, label: 'Add your first material or product', to: '/stock/add' },
    { done: s.movements.some(m => m.kind === 'receipt'), label: 'Record stock you have bought', to: '/stock/receive' },
  ]
  const left = steps.filter(x => !x.done)
  return (
    <Shell title="Home" path={path}>
      {left.length > 0 && (
        <Section title={`First steps (${steps.length - left.length} of ${steps.length} done)`}>
          <List>{steps.map(x => <RowLink key={x.label} title={x.label} onClick={() => go(x.to)} icon={x.done ? <Check size={16} /> : <Circle size={16} />} />)}</List>
        </Section>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Stat label="Stock bought" value={inr(spent)} />
        <Stat label="Partners put in" value={inr(putIn(s))} />
      </div>
      {low.length > 0 && (
        <Section title="Low stock">
          <List>{low.map(i => <RowLink key={i.id} title={i.name} right={<span className="font-medium text-warn">{fmtQty(stockOf(s, i.id))} {i.unit}</span>} onClick={() => go('/item/' + i.id)} icon={<AlertTriangle size={16} />} />)}</List>
        </Section>
      )}
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => go('/stock/receive')} className="rounded-2xl bg-brand-soft p-4 text-left text-sm font-medium text-brand"><PackagePlus size={18} className="mb-2" />Receive stock</button>
        <button onClick={() => go('/stock/add')} className="rounded-2xl bg-brand-soft p-4 text-left text-sm font-medium text-brand"><Plus size={18} className="mb-2" />Add item</button>
      </div>
    </Shell>
  )
}

/* ---------- Stock ---------- */
export function StockPage({ path }: { path: string }) {
  const s = useStore()
  const [q, setQ] = useState(''); const [t, setT] = useState('all')
  const rows = useMemo(() => s.items.filter(i => !i.archived && (t === 'all' || i.type === t) && i.name.toLowerCase().includes(q.toLowerCase())), [s.items, q, t])
  return (
    <Shell title="Stock" path={path}>
      {s.items.filter(i => !i.archived).length === 0
        ? <Empty icon={<Boxes size={28} />} title="No items yet" text="Add the materials and products you keep, then record what you have bought."><Button onClick={() => go('/stock/add')}>Add item</Button></Empty>
        : <>
          <div className="relative"><Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input aria-label="Search stock" value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className="w-full rounded-xl border border-line bg-card py-3 pr-4 pl-10 text-base" /></div>
          <div className="flex flex-wrap gap-2">{[{ id: 'all', label: 'All' }, ...ITEM_TYPES].map(o => <button key={o.id} onClick={() => setT(o.id)} className={`min-h-11 rounded-full px-4 text-sm ${t === o.id ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{o.label}</button>)}</div>
          {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted">Nothing matches.</p>
            : <List>{rows.map(i => { const n = stockOf(s, i.id); const isLow = i.reorder != null && n <= i.reorder
              return <RowLink key={i.id} title={i.name} sub={typeLabel(i.type)} right={<span className={isLow ? 'font-medium text-warn' : 'text-muted'}>{fmtQty(n)} {i.unit}</span>} onClick={() => go('/item/' + i.id)} /> })}</List>}
          <div className="grid grid-cols-2 gap-3"><Button onClick={() => go('/stock/receive')}>Receive stock</Button><Button kind="ghost" onClick={() => go('/stock/add')}>Add item</Button></div>
        </>}
    </Shell>
  )
}

export function AddItemPage({ path }: { path: string }) {
  const [name, setName] = useState(''); const [type, setType] = useState<ItemType>('raw_material'); const [unit, setUnit] = useState('kg'); const [reorder, setReorder] = useState(''); const [err, setErr] = useState('')
  const save = () => {
    if (!name.trim()) return setErr('Give the item a name.')
    run(() => addItem({ name: name.trim(), type, unit, reorder: reorder === '' ? undefined : num(reorder) }), 'Item added', () => back('/stock'), setErr)
  }
  return (
    <Shell title="Add item" path={path} sub>
      <TextField label="Name" value={name} onChange={setName} placeholder="Soy wax" error={err} />
      <Chips label="Type" value={type} onChange={v => setType(v as ItemType)} options={ITEM_TYPES.map(t => ({ value: t.id, label: t.label }))} />
      <Chips label="Counted in" value={unit} onChange={setUnit} options={['kg', 'g', 'L', 'ml', 'pcs', 'box'].map(u => ({ value: u, label: u }))} />
      <NumberField label="Tell me when it falls to" hint="Optional. Shows a low stock flag." value={reorder} onChange={setReorder} suffix={unit} />
      <Button onClick={save}>Save item</Button>
    </Shell>
  )
}

export function ItemPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const item = s.items.find(i => i.id === id)
  if (!item) return <Shell title="Item" path={path} sub><Empty icon={<Boxes size={28} />} title="Item not found" text="It may have been removed." /></Shell>
  const places = s.places.map(p => ({ p, n: stockOf(s, id, p.id) })).filter(x => x.n !== 0)
  const hist = s.movements.filter(m => m.itemId === id).slice().reverse()
  const cost = avgCost(s, id)
  return (
    <Shell title={item.name} path={path} sub>
      <div className="grid grid-cols-2 gap-4"><Stat label="On hand" value={`${fmtQty(stockOf(s, id))} ${item.unit}`} /><Stat label="Average cost" value={cost != null ? `${inr(cost)}/${item.unit}` : 'Not known'} /></div>
      <div className="grid grid-cols-3 gap-2">
        <Button kind="ghost" onClick={() => go('/stock/receive?item=' + id)}>Receive</Button>
        <Button kind="ghost" onClick={() => go('/stock/move?item=' + id)}>Move</Button>
        <Button kind="ghost" onClick={() => go('/stock/adjust?item=' + id)}>Adjust</Button>
      </div>
      <Section title="Where it is"><List>{places.length ? places.map(x => <RowLink key={x.p.id} title={x.p.name} sub={x.p.state} right={`${fmtQty(x.n)} ${item.unit}`} />) : <p className="py-4 text-sm text-muted">None in stock.</p>}</List></Section>
      <Section title="History"><List>{hist.length ? hist.map(m => <RowLink key={m.id} title={m.kind.replace('_', ' ')} sub={`${fmtDate(m.at)} · ${s.places.find(p => p.id === m.placeId)?.name ?? ''}${m.note ? ' · ' + m.note : ''}`} right={<span className={m.qty < 0 ? 'text-bad' : 'text-ok'}>{m.qty > 0 ? '+' : ''}{fmtQty(m.qty)}</span>} />) : <p className="py-4 text-sm text-muted">No movements yet.</p>}</List></Section>
      <Button kind="danger" onClick={() => { if (confirm('Archive this item? Its history is kept.')) archiveItem(id).then(() => { toast('Archived'); go('/stock') }).catch(e => toast((e as Error).message)) }}>Archive item</Button>
    </Shell>
  )
}

const qs = () => new URLSearchParams(location.hash.split('?')[1] ?? '')
const itemOpts = (s: ReturnType<typeof useStore>) => s.items.filter(i => !i.archived).map(i => ({ value: i.id, label: i.name }))
const placeOpts = (s: ReturnType<typeof useStore>) => s.places.map(p => ({ value: p.id, label: p.name }))
const NeedSetup = ({ path, title }: { path: string; title: string }) => (
  <Shell title={title} path={path} sub><Empty icon={<MapPin size={28} />} title="Set up first" text="You need at least one item and one place before you can do this.">
    <div className="space-y-2"><Button onClick={() => go('/stock/add')}>Add item</Button><Button kind="ghost" onClick={() => go('/places/add')}>Add place</Button></div></Empty></Shell>
)

export function ReceivePage({ path }: { path: string }) {
  const s = useStore(); const [item, setItem] = useState(qs().get('item') ?? ''); const [place, setPlace] = useState(s.places.find(p => p.isHub)?.id ?? '')
  const [qty, setQty] = useState(''); const [cost, setCost] = useState(''); const [sup, setSup] = useState(''); const [by, setBy] = useState(''); const [date, setDate] = useState(todayISO()); const [err, setErr] = useState('')
  if (!s.items.some(i => !i.archived) || !s.places.length) return <NeedSetup path={path} title="Receive stock" />
  const unit = s.items.find(i => i.id === item)?.unit ?? ''
  const total = num(qty) * num(cost)
  const save = () => {
    if (!item || !place) return setErr('Choose the item and where it goes.')
    if (!(num(qty) > 0)) return setErr('Enter how much you received.')
    if (!(num(cost) >= 0)) return setErr('Enter the price for one ' + (unit || 'unit') + '.')
    run(() => receiveStock({ itemId: item, placeId: place, qty: num(qty), unitCost: num(cost), supplierName: sup, paidBy: by || undefined, date }), 'Stock received', () => back('/stock'), setErr)
  }
  return (
    <Shell title="Receive stock" path={path} sub>
      <SelectField label="Item" value={item} onChange={setItem} options={itemOpts(s)} />
      <NumberField label="Quantity" value={qty} onChange={setQty} suffix={unit} />
      <NumberField label={`Price for one ${unit || 'unit'}`} value={cost} onChange={setCost} prefix="₹" hint={total > 0 ? `Bill total ${inr(total)}` : undefined} />
      <SelectField label="Goes to" value={place} onChange={setPlace} options={placeOpts(s)} />
      <TextField label="Supplier (optional)" value={sup} onChange={setSup} />
      <SelectField label="Paid by (optional)" value={by} onChange={setBy} options={[{ value: '', label: 'Paid from business money' }, ...s.partners.map(p => ({ value: p.id, label: p.name }))]} hint="If a partner paid, it is added to what they have put in." />
      <TextField label="Date" type="date" value={date} onChange={setDate} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Button onClick={save}>Save</Button>
    </Shell>
  )
}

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
      <SelectField label="Place" value={place} onChange={setPlace} options={placeOpts(s)} />
      <Chips label="Change" value={dir} onChange={setDir} options={[{ value: '-', label: 'Remove' }, { value: '+', label: 'Add' }]} />
      <NumberField label="Quantity" value={qty} onChange={setQty} suffix={s.items.find(i => i.id === item)?.unit} />
      <TextField label="Why" value={note} onChange={setNote} placeholder="Broken in transit" />
      {err && <Banner tone="bad">{err}</Banner>}
      <Button onClick={save}>Save</Button>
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
      <Button onClick={save}>Move</Button>
    </Shell>
  )
}

/* ---------- Places ---------- */
export function PlacesPage({ path }: { path: string }) {
  const s = useStore()
  return (
    <Shell title="Places" path={path} sub>
      {s.places.length === 0 ? <Empty icon={<MapPin size={28} />} title="No places yet" text="Add the main place first, then any partner who keeps stock."><Button onClick={() => go('/places/add')}>Add place</Button></Empty>
        : <><List>{s.places.map(p => <RowLink key={p.id} title={p.name} sub={`${p.city}, ${p.state}${p.heldBy ? ' · ' + (s.partners.find(x => x.id === p.heldBy)?.name ?? '') : ''}`} right={p.isHub ? 'Main' : ''} />)}</List><Button onClick={() => go('/places/add')}>Add place</Button></>}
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
      <TextField label="City" value={city} onChange={setCity} /><TextField label="State" value={state} onChange={setState} />
      <SelectField label="Kept by (optional)" value={by} onChange={setBy} options={[{ value: '', label: 'Nobody in particular' }, ...s.partners.map(p => ({ value: p.id, label: p.name }))]} />
      {s.places.length > 0 && <Chips label="Main place that ships online orders" value={hub} onChange={setHub} options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }]} />}
      {err && <Banner tone="bad">{err}</Banner>}
      <Button onClick={save}>Save place</Button>
    </Shell>
  )
}

/* ---------- Partners ---------- */
export function PartnersPage({ path }: { path: string }) {
  const s = useStore()
  return (
    <Shell title="Partners and capital" path={path} sub>
      <Stat label="Total put in" value={inr(putIn(s))} />
      {s.partners.length === 0 ? <Empty icon={<Users size={28} />} title="No partners yet" text="Add each partner so money they put in is tracked."><Button onClick={() => go('/partners/add')}>Add partner</Button></Empty>
        : <><List>{s.partners.map(p => <RowLink key={p.id} title={p.name} right={inr(putIn(s, p.id))} onClick={() => go('/partners/' + p.id)} />)}</List>
          {s.invites.length > 0 && <Section title="Invited, not joined yet"><List>{s.invites.map(e => <RowLink key={e} title={e} />)}</List></Section>}
          <div className="grid grid-cols-2 gap-3"><Button onClick={() => go('/partners/money')}>Add money</Button><Button kind="ghost" onClick={() => go('/partners/add')}>{remote ? 'Invite partner' : 'Add partner'}</Button></div></>}
    </Shell>
  )
}
export function AddPartnerPage({ path }: { path: string }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [err, setErr] = useState('')
  return (
    <Shell title={remote ? 'Invite partner' : 'Add partner'} path={path} sub>
      {remote
        ? <><TextField label="Their email" type="email" value={email} onChange={setEmail} error={err} hint="They create an account with this email and join straight away." />
          <Button onClick={() => run(() => addPartner('', email), 'Invited', () => back('/partners'), setErr)}>Send invite</Button></>
        : <><TextField label="Name" value={name} onChange={setName} error={err} />
          <Button onClick={() => name.trim() ? run(() => addPartner(name), 'Partner added', () => back('/partners'), setErr) : setErr('Enter a name.')}>Save</Button></>}
    </Shell>
  )
}
export function PartnerPage({ path, id }: { path: string; id: string }) {
  const s = useStore(); const p = s.partners.find(x => x.id === id); const [err, setErr] = useState('')
  if (!p) return <Shell title="Partner" path={path} sub><Empty icon={<Users size={28} />} title="Partner not found" text="" /></Shell>
  const rows = s.ledger.filter(l => l.partnerId === id).slice().reverse()
  return (
    <Shell title={p.name} path={path} sub>
      <Stat label="Put in" value={inr(putIn(s, id))} />
      <List>{rows.length ? rows.map(l => <RowLink key={l.id} title={l.kind === 'bill_paid' ? 'Paid a bill' : l.kind === 'money_in' ? 'Put money in' : l.kind === 'money_out' ? 'Took money out' : 'Stock or equipment'} sub={`${fmtDate(l.date)}${l.note ? ' · ' + l.note : ''}`} right={(l.kind === 'money_out' ? '-' : '') + inr(l.amount)} />) : <p className="py-4 text-sm text-muted">No entries yet.</p>}</List>
      {err && <Banner tone="bad">{err}</Banner>}
      {!remote && <Button kind="danger" onClick={() => { if (confirm('Remove this partner?')) run(() => removePartner(id), 'Removed', () => go('/partners'), setErr) }}>Remove partner</Button>}
    </Shell>
  )
}
export function AddMoneyPage({ path }: { path: string }) {
  const s = useStore(); const [who, setWho] = useState(''); const [kind, setKind] = useState('money_in'); const [amt, setAmt] = useState(''); const [as, setAs] = useState('capital'); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  const save = () => {
    if (!who) return setErr('Choose the partner.')
    if (!(num(amt) > 0)) return setErr('Enter the amount.')
    run(() => addLedger({ partnerId: who, kind: kind as 'money_in', amount: num(amt), countsAs: as as 'capital', note: note.trim() || undefined, date: todayISO() }), 'Saved', () => back('/partners'), setErr)
  }
  return (
    <Shell title="Add money" path={path} sub>
      <SelectField label="Partner" value={who} onChange={setWho} options={s.partners.map(p => ({ value: p.id, label: p.name }))} />
      <Chips label="What happened" value={kind} onChange={setKind} options={[{ value: 'money_in', label: 'Put money in' }, { value: 'money_out', label: 'Took money out' }, { value: 'stock_or_equipment', label: 'Gave stock or equipment' }]} />
      <NumberField label="Amount" prefix="₹" value={amt} onChange={setAmt} />
      <Chips label="Counts as" value={as} onChange={setAs} options={[{ value: 'capital', label: 'Capital' }, { value: 'loan', label: 'Loan to the business' }]} />
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Button onClick={save}>Save</Button>
    </Shell>
  )
}

/* ---------- Make / Sell (coming) ---------- */
export const SoonPage = ({ path, title, text }: { path: string; title: string; text: string }) => (
  <Shell title={title} path={path}><Empty icon={<Wallet size={28} />} title="Not built yet" text={text}><Button kind="ghost" onClick={() => go('/demo')}>See how it will look</Button></Empty></Shell>
)

/* ---------- More ---------- */
export function MorePage({ path }: { path: string }) {
  const [err, setErr] = useState('')
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportBackup()], { type: 'application/json' })); a.download = `backup-${todayISO()}.json`; a.click(); toast('Backup downloaded') }
  const restore = (f?: File) => { if (!f) return; f.text().then(t => { if (confirm('Replace everything in this browser with this backup?')) run(() => importBackup(t), 'Backup restored', () => go('/'), setErr) }).catch(() => setErr('Could not read the file.')) }
  return (
    <Shell title="More" path={path}>
      <List>
        <RowLink title="Partners and capital" onClick={() => go('/partners')} icon={<Users size={16} />} />
        <RowLink title="Places" onClick={() => go('/places')} icon={<MapPin size={16} />} />
        <RowLink title="Adjust stock" onClick={() => go('/stock/adjust')} icon={<SlidersHorizontal size={16} />} />
        <RowLink title="Move stock between places" onClick={() => go('/stock/move')} icon={<ArrowLeftRight size={16} />} />
      </List>
      <Section title="Your data">
        <Banner>{remote ? 'Your data is saved in the shared database, so every partner sees the same numbers. A backup file is an extra copy for you.' : 'Data is saved in this browser only until the shared database is connected. Download a backup now and then.'}</Banner>
        <Button kind="ghost" onClick={download}><span className="inline-flex items-center gap-2"><Download size={16} />Download backup</span></Button>
        {!remote && <label className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-card py-3 font-medium"><Upload size={16} />Restore from backup<input type="file" accept="application/json" className="sr-only" onChange={e => restore(e.target.files?.[0])} /></label>}
        {err && <Banner tone="bad">{err}</Banner>}
      </Section>
      <RowLink title="Screen preview (design demo)" onClick={() => go('/demo')} />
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
    <Shell title="Make" path={path}>
      {s.recipes.length === 0
        ? <Empty icon={<Hammer size={28} />} title="No recipe yet" text="Save a recipe once, then log each batch. The app takes the materials out of stock and works out the cost of each one."><Button onClick={() => go('/make/recipe')}>Create a recipe</Button></Empty>
        : <>
          <Button onClick={() => go('/make/batch')}>Log a batch</Button>
          <Section title="Recipes"><List>{s.recipes.map(r => <RowLink key={r.id} title={r.name} sub={`Makes 1 ${name(r.outputItemId)} from ${r.lines.length} materials`} />)}</List></Section>
          <Section title="Batches"><List>{s.batches.length ? s.batches.slice().reverse().map(b => <RowLink key={b.id} title={`${b.code} · ${s.recipes.find(r => r.id === b.recipeId)?.name ?? ''}`} sub={`${fmtDate(b.date)} · ${fmtQty(b.made)} made${b.wasted ? `, ${fmtQty(b.wasted)} wasted` : ''}`} right={b.unitCost != null ? `${inr(b.unitCost)} each` : 'Cost not known'} />) : <p className="py-4 text-sm text-muted">No batches yet.</p>}</List></Section>
          <Button kind="ghost" onClick={() => go('/make/recipe')}>New recipe</Button>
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
      <Button onClick={save}>Save recipe</Button>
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
      {plan?.short && <Banner tone="warn">Not enough materials at this place. Receive or move stock first.</Banner>}
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      {err && <Banner tone="bad">{err}</Banner>}
      <Button onClick={save} disabled={!!plan?.short}>Log batch</Button>
    </Shell>
  )
}
