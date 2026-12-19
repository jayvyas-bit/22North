import { useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'

/* Local-first data layer. Everything is saved in this browser. A Supabase adapter can replace `persist` and `load` later without touching the screens. */

export type ItemType = 'raw_material' | 'packaging' | 'finished_good' | 'consumable'
export const ITEM_TYPES: { id: ItemType; label: string }[] = [
  { id: 'raw_material', label: 'Raw material' }, { id: 'packaging', label: 'Packaging' },
  { id: 'finished_good', label: 'Finished product' }, { id: 'consumable', label: 'Consumable' },
]
export type Partner = { id: string; name: string; email?: string }
export type Place = { id: string; name: string; heldBy?: string; city: string; state: string; isHub: boolean }
export type Item = { id: string; name: string; type: ItemType; unit: string; reorder?: number; rate?: number; gst?: number; archived?: boolean }
export type Supplier = { id: string; name: string }
export type MoveKind = 'receipt' | 'adjustment' | 'transfer_out' | 'transfer_in' | 'issue_to_batch' | 'batch_output' | 'dispatch' | 'offline_sale' | 'giveaway' | 'return'
export type Movement = { id: string; itemId: string; placeId: string; qty: number; unitCost?: number; kind: MoveKind; note?: string; supplierId?: string; at: string; by?: string; ts?: string }
export type LedgerKind = 'money_in' | 'bill_paid' | 'stock_or_equipment' | 'money_out'
export type Ledger = { id: string; partnerId: string; kind: LedgerKind; amount: number; countsAs: 'capital' | 'loan'; note?: string; date: string; ref?: string; by?: string; ts?: string }
export type Expense = { id: string; category: string; amount: number; date: string; paidBy?: string; vendor?: string; note?: string; dueOn?: string; paidOn?: string; repeat?: boolean; repeatOf?: string; by?: string; ts?: string }

export type Recipe = { id: string; name: string; outputItemId: string; lines: { itemId: string; qty: number }[] }
export type Batch = { id: string; code: string; recipeId: string; placeId: string; made: number; wasted: number; unitCost?: number; date: string; note?: string }

export type InputTax = { id: string; source: 'stock' | 'expense'; refId: string; date: string; label: string; rate: number; taxable: number; tax: number; eligible: boolean; gstin?: string; billNo?: string }
export type Order = { id: string; customerId: string; due?: string; note?: string; lines: { productId: string; qty: number; price: number }[]; done: boolean }
export type Business = { name: string; gstin: string; state: string; address: string; prefix: string }
export const PRODUCT_KINDS = [{ id: 'candle', label: 'Candle' }, { id: 'incense', label: 'Incense' }, { id: 'decor', label: 'Décor' }, { id: 'concrete', label: 'Concrete décor' }, { id: 'other', label: 'Other' }]
/* Usual GST rate and HSN per type, as per the rates in force from 22 Sep 2025. A starting point, always editable. */
export const KIND_TAX: Record<string, { gst: string; hsn: string; note: string }> = {
  candle: { gst: '5', hsn: '3406', note: 'Candles are usually 5% (HSN 3406).' },
  incense: { gst: '5', hsn: '33074100', note: 'Agarbatti and dhoop are usually 5% (HSN 33074100). Other fragrance sticks and room sprays can be 18%.' },
  decor: { gst: '5', hsn: '', note: 'Handicraft décor such as glass, ceramic, wood and metal artware may be 5%, but the rate depends on the material. Confirm with your CA. Concrete décor has its own type.' },
  concrete: { gst: '18', hsn: '6810', note: 'Articles of cement or concrete, including decorative pieces, are 18% (HSN 6810). Confirm with your CA.' },
  other: { gst: '18', hsn: '', note: '' },
}
export type Product = { id: string; name: string; itemId: string; price: number; gst: number; hsn?: string; kind?: string; extras?: ExtraCost[]; weightG?: number }
export type ExtraCost = { label: string; amount: number }
export type Customer = { id: string; name: string; state: string; gstin?: string }
export type InvLine = { productId: string; desc: string; hsn?: string; qty: number; price: number; gst: number }
export type Invoice = { id: string; number: string; date: string; customerId: string; supplyState: string; lines: InvLine[]; taxable: number; cgst: number; sgst: number; igst: number; total: number; channelId?: string; cod?: boolean; cancelled?: boolean; cancelReason?: string; by?: string; ts?: string }
export type OfflineSale = { id: string; placeId: string; whereSold: string; productId: string; qty: number; price: number; gst?: number; date: string }

export type Channel = { id: string; name: string; feePct: number }
export type Return = { id: string; invoiceId: string; productId: string; qty: number; restock: boolean; refund: number; shipping: number; reason?: string; date: string }
export type Gift = { id: string; kind: string; recipient?: string; itemId: string; placeId: string; qty: number; unitCost?: number; approvedBy?: string; note?: string; date: string }
export type Payment = { id: string; invoiceId: string; amount: number; date: string; method?: string; by?: string; ts?: string }

export type State = {
  inputTax: InputTax[]; archivedProducts: Product[]; orders: Order[]
  channels: Channel[]; returns: Return[]; gifts: Gift[]; split: Record<string, number>
  payments: Payment[]
  business?: Business; products: Product[]; customers: Customer[]; invoices: Invoice[]; offlineSales: OfflineSale[]
  recipes: Recipe[]; batches: Batch[]
  invites: string[]; inviteNames: Record<string, string>
  partners: Partner[]; places: Place[]; items: Item[]; suppliers: Supplier[]
  movements: Movement[]; ledger: Ledger[]; expenses: Expense[]
}
const empty: State = { orders: [], inputTax: [], archivedProducts: [], channels: [], returns: [], gifts: [], split: {}, payments: [], products: [], customers: [], invoices: [], offlineSales: [], recipes: [], batches: [], invites: [], inviteNames: {}, partners: [], places: [], items: [], suppliers: [], movements: [], ledger: [], expenses: [] }
const KEY = 'brand-app-v1'

function load(): State {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...empty, ...JSON.parse(raw) } } catch { /* private mode or bad data */ }
  return empty
}
function persist(s: State) { if (remote) return; try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage full or blocked */ } }

export const remote = !!supabase
let state: State = remote ? empty : load()
const listeners = new Set<() => void>()
const set = (next: State) => { state = next; persist(state); listeners.forEach(l => l()) }
export const useStore = (): State => useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => state)
export const getState = () => state

/* Loading and error status, shown by the app when talking to the shared database. */
type Status = { loading: boolean; error: string }
let status: Status = { loading: remote, error: '' }
const setStatus = (x: Status) => { status = x; listeners.forEach(l => l()) }
export const useStatus = (): Status => useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => status)

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw new Error(friendly(r.error.message)); return (r.data ?? []) as T }
const friendly = (m: string) => /negative|enough/i.test(m) ? 'There is not that much in stock.' : /duplicate key.*one_main_hub/i.test(m) ? 'There is already a main place.' : /row-level security|permission/i.test(m) ? 'You do not have access. Ask a partner to invite you.' : m

/* Pull everything from the shared database. */
export async function refresh() {
  if (!supabase) return
  try {
    // The database returns at most 1000 rows per request, so read every table in pages.
    const q = (t: string) => {
      const calls: [string, unknown[]][] = []
      const run = async () => {
        const out: Row[] = []
        for (let from = 0; ; from += 1000) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          let b: any = supabase!.from(t).select('*')
          for (const [k, a] of calls) b = b[k](...a)
          const { data, error } = await b.order(t === 'invite' ? 'email' : 'id').range(from, from + 999)
          if (error) return { data: null, error }
          out.push(...(data as Row[])); if ((data as Row[]).length < 1000) break
        }
        return { data: out, error: null }
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const w: any = new Proxy({}, { get: (_, k) => k === 'then' ? (ok: any, no: any) => run().then(ok, no) : (...a: unknown[]) => { calls.push([String(k), a]); return w } })
      return w
    }
    const [mem, inv, pl, it, su, mv, lg, ex, rc, rl, bt, pr, cu, iv, il, os, pm, bz, ch, rt, gv, sp] = await Promise.all([q('member').eq('active', true), q('invite'), q('place').eq('active', true), q('item').eq('active', true), q('supplier'), q('stock_movement').order('at'), q('partner_ledger').order('on_date'), q('expense').order('on_date'), q('recipe'), q('recipe_line'), q('batch').order('created_at'), q('product'), q('customer'), q('invoice').order('created_at'), q('invoice_line'), q('offline_sale').order('on_date'), q('payment').eq('direction', 'received'), supabase!.from('setting').select('*').eq('key', 'business').order('created_at', { ascending: false }).limit(1), q('channel'), q('sale_return'), q('giveaway'), supabase!.from('setting').select('*').eq('key', 'split').order('created_at', { ascending: false }).limit(1)])
    const mapProduct = (r: Row): Product => ({ id: r.id, name: r.name, itemId: r.item_id, price: +(r.sell_price ?? 0), gst: +(r.gst_percent ?? 0), hsn: r.hsn ?? undefined, kind: r.family && r.family !== 'general' ? r.family : undefined, weightG: r.weight_g != null ? +r.weight_g : undefined, extras: Array.isArray(r.extra_costs) ? r.extra_costs.map((x: Row) => ({ label: String(x.label ?? ''), amount: +x.amount || 0 })) : [] })
    const unit = new Map<string, string>()
    const itxr = await q('input_tax').order('on_date'); // older databases may not have this table yet
    const itx: InputTax[] = itxr.error ? [] : (itxr.data as Row[]).map(r => ({ id: r.id, source: r.source, refId: r.ref_id, date: r.on_date, label: r.label ?? '', rate: +r.gst_percent, taxable: +r.taxable, tax: +r.tax, eligible: !!r.eligible, gstin: r.supplier_gstin ?? undefined, billNo: r.bill_no ?? undefined }))
    const ordr = await q('sales_order').order('created_at') // older databases may not have this table yet
    const ords: Order[] = ordr.error ? [] : (ordr.data as Row[]).map(r => ({ id: r.id, customerId: r.customer_id, due: r.due_date ?? undefined, note: r.note ?? undefined, lines: Array.isArray(r.lines) ? r.lines.map((l: Row) => ({ productId: l.productId, qty: +l.qty, price: +l.price })) : [], done: !!r.done }))
    const items = must<Row[]>(it).map(r => { unit.set(r.id, r.base_unit); return { id: r.id, name: r.name, type: r.type, unit: r.base_unit, reorder: r.reorder_level == null ? undefined : +r.reorder_level, rate: r.market_rate == null ? undefined : +r.market_rate, gst: r.gst_rate == null || +r.gst_rate === 0 ? undefined : +r.gst_rate } as Item })
    const lines = must<Row[]>(rl)
    const ilines = must<Row[]>(il); const bzr = must<Row[]>(bz)[0]
    state = {
      split: must<Row[]>(sp)[0]?.value ?? {},
      inputTax: itx, orders: ords,
      channels: must<Row[]>(ch).filter(r => r.active).map(r => ({ id: r.id, name: r.name, feePct: +(r.fee_percent ?? 0) })),
      returns: must<Row[]>(rt).map(r => ({ id: r.id, invoiceId: r.invoice_id, productId: r.product_id, qty: +r.qty, restock: !!r.restock, refund: +(r.refund ?? 0), shipping: +(r.shipping_cost ?? 0), reason: r.reason ?? undefined, date: r.on_date })),
      gifts: must<Row[]>(gv).map(r => ({ id: r.id, kind: r.kind, recipient: r.recipient ?? undefined, itemId: r.item_id, placeId: r.place_id, qty: +r.qty, unitCost: r.unit_cost == null ? undefined : +r.unit_cost, approvedBy: r.approved_by ?? undefined, note: r.note ?? undefined, date: r.on_date })),
      business: bzr?.value, payments: must<Row[]>(pm).filter(r => r.invoice_id).map(r => ({ id: r.id, invoiceId: r.invoice_id, amount: +r.amount, date: r.on_date, method: r.method ?? undefined, by: r.created_by ?? undefined, ts: r.created_at })), products: must<Row[]>(pr).filter(r => r.item_id && r.active).map(mapProduct), archivedProducts: must<Row[]>(pr).filter(r => r.item_id && !r.active).map(mapProduct),
      customers: must<Row[]>(cu).filter(r => r.active).map(r => ({ id: r.id, name: r.name, state: r.state ?? '', gstin: r.gstin ?? undefined })),
      invoices: must<Row[]>(iv).map(r => ({ id: r.id, number: r.number, date: r.on_date, customerId: r.customer_id, supplyState: r.place_of_supply ?? '', taxable: +r.taxable, cgst: +r.cgst, sgst: +r.sgst, igst: +r.igst, total: +r.total, channelId: r.channel_id ?? undefined, cod: !!r.cod, cancelled: r.status === 'cancelled', cancelReason: r.cancel_reason ?? undefined, by: r.created_by ?? undefined, ts: r.created_at,
        lines: ilines.filter(l => l.invoice_id === r.id).map(l => ({ productId: l.product_id, desc: l.description ?? '', hsn: l.hsn ?? undefined, qty: +l.qty, price: +l.price, gst: +l.gst_percent })) })),
      offlineSales: must<Row[]>(os).map(r => ({ id: r.id, placeId: r.place_id, whereSold: r.where_sold, productId: r.product_id, qty: +r.qty, price: +r.price, gst: r.gst_percent != null ? +r.gst_percent : undefined, date: r.on_date })),
      recipes: must<Row[]>(rc).filter(r => r.output_item_id).map(r => ({ id: r.id, name: r.name, outputItemId: r.output_item_id, lines: lines.filter(l => l.recipe_id === r.id).map(l => ({ itemId: l.item_id, qty: +l.qty })) })),
      batches: must<Row[]>(bt).map(r => ({ id: r.id, code: r.code, recipeId: r.recipe_id, placeId: r.place_id, made: +(r.qty_made ?? 0), wasted: +r.qty_planned - +(r.qty_made ?? 0), unitCost: r.unit_cost == null ? undefined : +r.unit_cost, date: r.made_on, note: r.note ?? undefined })),
      invites: must<Row[]>(inv).map(r => r.email),
      inviteNames: Object.fromEntries(must<Row[]>(inv).filter(r => r.name).map(r => [r.email, r.name])),
      partners: must<Row[]>(mem).map(r => ({ id: r.id, name: r.name || String(r.email).split('@')[0], email: r.email })),
      places: must<Row[]>(pl).map(r => ({ id: r.id, name: r.name, heldBy: r.held_by ?? undefined, city: r.city ?? '', state: r.state ?? '', isHub: r.is_main_hub })),
      items, suppliers: must<Row[]>(su).map(r => ({ id: r.id, name: r.name })),
      movements: must<Row[]>(mv).map(r => ({ id: r.id, itemId: r.item_id, placeId: r.place_id, qty: +r.qty, unitCost: r.unit_cost == null ? undefined : +r.unit_cost, kind: r.kind, note: r.note ?? undefined, at: String(r.at).slice(0, 10), by: r.member ?? undefined, ts: r.at })),
      ledger: must<Row[]>(lg).map(r => ({ id: r.id, partnerId: r.partner, kind: r.kind, amount: +r.amount, countsAs: r.counts_as, note: r.note ?? undefined, date: r.on_date, ref: r.ref_id ?? undefined, by: r.created_by ?? undefined, ts: r.created_at })),
      expenses: must<Row[]>(ex).map(r => ({ id: r.id, category: r.category, amount: +r.amount, date: r.on_date, paidBy: r.paid_by ?? undefined, vendor: r.vendor ?? undefined, note: r.note ?? undefined, dueOn: r.due_on ?? undefined, paidOn: r.paid_on ?? undefined, repeat: r.repeat_every === 'monthly', repeatOf: r.repeat_of ?? undefined, by: r.created_by ?? undefined, ts: r.created_at })),
    }
    setStatus({ loading: false, error: '' })
  } catch (e) { setStatus({ loading: false, error: (e as Error).message }) }
}

type Op = () => PromiseLike<{ error: { message: string } | null }>
/* Save to the shared database first (when connected), then show the change here. */
async function commit(next: State, ops: Op[] = []) {
  if (supabase) { let done = 0; for (const op of ops) { const { error } = await op(); if (error) { if (done > 0) await refresh().catch(() => {}); throw new Error(friendly(error.message)) } done++ } }
  set(next)
  if (supabase && ops.length) void refresh()
}
const ins = (table: string, row: Row | Row[]): Op => () => supabase!.from(table).insert(row)

const id = () => crypto.randomUUID()
/* Local date, not UTC: before 5:30 am in India the UTC date is still yesterday. */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/* ---------- reads ---------- */
export const stockOf = (s: State, itemId: string, placeId?: string) =>
  s.movements.filter(m => m.itemId === itemId && (!placeId || m.placeId === placeId)).reduce((a, m) => a + m.qty, 0)
export const putIn = (s: State, partnerId?: string) =>
  s.ledger.filter(l => (!partnerId || l.partnerId === partnerId)).reduce((a, l) => a + (l.kind === 'money_out' ? -l.amount : l.amount), 0)
/* Weighted average cost of what is on hand, from receipts. */
/* A purchase cancelled by mistake stays in the history, but a reversing line marks it void. */
export const voidedIds = (s: State) => new Set(s.movements.filter(m => m.note?.startsWith('void:')).map(m => m.note!.slice(5)))
export const avgCost = (s: State, itemId: string) => {
  const dead = voidedIds(s)
  const r = s.movements.filter(m => m.itemId === itemId && (m.kind === 'receipt' || m.kind === 'batch_output') && m.unitCost != null && !dead.has(m.id))
  const q = r.reduce((a, m) => a + m.qty, 0)
  return q ? r.reduce((a, m) => a + m.qty * (m.unitCost ?? 0), 0) / q : (it => it?.rate == null ? undefined : it.rate / (1 + (it.gst ?? 0) / 100))(s.items.find(i => i.id === itemId))
}
export const inr = (n: number) => { const r = Math.round(n * 100) / 100; const neg = r < 0; return (neg ? '-' : '') + '₹' + Math.abs(r).toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 }) }
export const fmtQty = (n: number) => Number(n.toFixed(3)).toLocaleString('en-IN')
/* Small amounts read better in the small unit: 0.15 kg is 150 g. */
export const nice = (n: number, unit: string) => n < 1 && n > 0 && (unit === 'kg' || unit === 'L') ? `${fmtQty(n * 1000)} ${unit === 'kg' ? 'g' : 'ml'}` : `${fmtQty(n)} ${unit}`

/* ---------- writes (all async; they throw a readable message on failure) ---------- */
export async function addPartner(name: string, email?: string) {
  if (remote) {
    const e = email?.trim().toLowerCase()
    if (!e || !/^\S+@\S+\.\S+$/.test(e)) throw new Error('Enter their email address.')
    const { error } = await supabase!.from('invite').insert(name.trim() ? { email: e, name: name.trim() } : { email: e }); if (error) throw new Error(friendly(error.message))
    set({ ...state, invites: [...state.invites, e], inviteNames: { ...state.inviteNames, [e]: name.trim() } }); return
  }
  await commit({ ...state, partners: [...state.partners, { id: id(), name: name.trim() }] })
}
export async function removePartner(pid: string) {
  if (remote) throw new Error('Partners in the shared app cannot be removed here.')
  if (state.ledger.some(l => l.partnerId === pid)) throw new Error('This partner has money entries, so they cannot be removed.')
  await commit({ ...state, partners: state.partners.filter(p => p.id !== pid) })
}
export async function addPlace(p: Omit<Place, 'id'>) {
  const pid = id(); const hub = p.isHub || state.places.length === 0
  const places = hub ? state.places.map(x => ({ ...x, isHub: false })) : state.places
  const ops: Op[] = []
  if (hub && state.places.some(x => x.isHub)) ops.push(() => supabase!.from('place').update({ is_main_hub: false }).eq('is_main_hub', true))
  ops.push(ins('place', { id: pid, name: p.name, held_by: p.heldBy ?? null, city: p.city, state: p.state, is_main_hub: hub }))
  await commit({ ...state, places: [...places, { ...p, id: pid, isHub: hub }] }, ops)
}
/* The three places the brand keeps stock. Ahmedabad ships online orders. */
export const FIXED_PLACES = [
  { name: 'Ahmedabad', city: 'Ahmedabad', state: 'Gujarat' },
  { name: 'Jodhpur', city: 'Jodhpur', state: 'Rajasthan' },
  { name: 'Mumbai', city: 'Mumbai', state: 'Maharashtra' },
]
export const missingPlaces = (st: State) => FIXED_PLACES.filter(f => !st.places.some(p => p.name.toLowerCase() === f.name.toLowerCase()))
export async function setUpPlaces() {
  for (const f of missingPlaces(state)) await addPlace({ ...f, isHub: f.name === 'Ahmedabad' && !state.places.some(x => x.isHub) })
}
export async function editPlace(pid: string, c: { name: string; city: string; state: string; heldBy?: string }) {
  if (!c.name.trim()) throw new Error('Give the place a name.')
  await commit({ ...state, places: state.places.map(x => x.id === pid ? { ...x, ...c, name: c.name.trim() } : x) },
    [() => supabase!.from('place').update({ name: c.name.trim(), city: c.city, state: c.state, held_by: c.heldBy ?? null }).eq('id', pid)])
}
/* Hidden from every list; stock history keeps pointing at it. */
export async function archivePlace(pid: string) {
  const pl = state.places.find(x => x.id === pid); if (!pl) return
  if (state.items.some(i => stockOf(state, i.id, pid) !== 0)) throw new Error('There is still stock here. Move it to another place first.')
  await commit({ ...state, places: state.places.filter(x => x.id !== pid) }, [() => supabase!.from('place').update({ active: false, is_main_hub: false }).eq('id', pid)])
}
export async function restoreProduct(pid: string) {
  const p = state.archivedProducts.find(x => x.id === pid); if (!p) throw new Error('Product not found.')
  await commit({ ...state, products: [...state.products, p], archivedProducts: state.archivedProducts.filter(x => x.id !== pid) }, [() => supabase!.from('product').update({ active: true }).eq('id', pid)])
}
export async function archiveProduct(pid: string) {
  const gone = state.products.find(x => x.id === pid)
  await commit({ ...state, products: state.products.filter(x => x.id !== pid), archivedProducts: gone ? [...state.archivedProducts, gone] : state.archivedProducts }, [() => supabase!.from('product').update({ active: false }).eq('id', pid)])
}
export async function editCustomer(cid: string, c: { name: string; state: string; gstin?: string }) {
  if (!c.name.trim()) throw new Error('Enter the customer name.')
  await commit({ ...state, customers: state.customers.map(x => x.id === cid ? { ...x, name: c.name.trim(), state: c.state, gstin: c.gstin } : x) },
    [() => supabase!.from('customer').update({ name: c.name.trim(), state: c.state || null, gstin: c.gstin ?? null }).eq('id', cid)])
}
export async function archiveCustomer(cid: string) {
  await commit({ ...state, customers: state.customers.filter(x => x.id !== cid) }, [() => supabase!.from('customer').update({ active: false }).eq('id', cid)])
}
export async function addItem(i: Omit<Item, 'id'>): Promise<string> {
  const iid = id()
  await commit({ ...state, items: [...state.items, { ...i, id: iid }] }, [ins('item', { id: iid, name: i.name, type: i.type, base_unit: i.unit, reorder_level: i.reorder ?? null, market_rate: i.rate ?? null, gst_rate: i.gst ?? null })])
  return iid
}
export async function editItem(iid: string, c: { name: string; type: ItemType; reorder?: number; rate?: number; gst?: number }) {
  if (!c.name.trim()) throw new Error('Give the item a name.')
  await commit({ ...state, items: state.items.map(i => i.id === iid ? { ...i, name: c.name.trim(), type: c.type, reorder: c.reorder, rate: c.rate, gst: c.gst } : i) },
    [() => supabase!.from('item').update({ name: c.name.trim(), type: c.type, reorder_level: c.reorder ?? null, market_rate: c.rate ?? null, gst_rate: c.gst ?? null }).eq('id', iid)])
}
export async function archiveItem(iid: string) {
  await commit({ ...state, items: state.items.map(i => i.id === iid ? { ...i, archived: true } : i) }, [() => supabase!.from('item').update({ active: false }).eq('id', iid)])
}

/** True when nothing in the books refers to this item, so it can be erased for real. */
export const itemIsUnused = (iid: string) => !state.movements.some(m => m.itemId === iid) && !state.gifts.some(g => g.itemId === iid) && !state.products.some(p => p.itemId === iid)
  && !state.recipes.some(r => r.outputItemId === iid || r.lines.some(l => l.itemId === iid))
/** Erases an unused item. One that already has history is hidden everywhere instead, so the books still add up. */
export async function deleteItem(iid: string): Promise<'deleted' | 'archived'> {
  if (!itemIsUnused(iid)) { await archiveItem(iid); return 'archived' }
  await commit({ ...state, items: state.items.filter(i => i.id !== iid) }, [() => supabase!.from('item').delete().eq('id', iid)])
  return 'deleted'
}

const unitOf = (itemId: string) => state.items.find(i => i.id === itemId)?.unit ?? 'pcs'
const moveRow = (m: Movement): Row => ({ operation_id: m.id, id: m.id, item_id: m.itemId, place_id: m.placeId, qty: m.qty, unit: unitOf(m.itemId), unit_cost: m.unitCost ?? null, kind: m.kind, note: m.note ?? null, at: m.at })
const ledgerRow = (l: Ledger): Row => ({ id: l.id, partner: l.partnerId, kind: l.kind, amount: l.amount, counts_as: l.countsAs, note: l.note ?? null, on_date: l.date, ref_type: l.ref ? 'record' : null, ref_id: l.ref ?? null })

/* ---------- GST paid on purchases (input tax credit) ---------- */
export type GstIn = { rate: number; eligible: boolean; gstin?: string; billNo?: string }
export const GST_RATES = [0, 5, 18, 40]
/** A bill total that includes GST, split into the price before GST and the GST. */
export const splitGst = (total: number, rate: number) => { const taxable = r2(total / (1 + rate / 100)); return { taxable, tax: r2(total - taxable) } }
const gstinOk = (g?: string) => !g || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g.trim().toUpperCase())
export const checkGstin = (g?: string) => { if (!gstinOk(g)) throw new Error('That GSTIN does not look right. It has 15 letters and numbers, or leave it empty.') }
const taxRow = (x: InputTax): Row => ({ id: x.id, source: x.source, ref_id: x.refId, on_date: x.date, label: x.label, gst_percent: x.rate, taxable: x.taxable, tax: x.tax, eligible: x.eligible, supplier_gstin: x.gstin ?? null, bill_no: x.billNo ?? null })
/** The part of an expense that is a real cost: the GST you can claim back is not a cost. */
export const expenseCost = (st: State, e: Expense) => r2(e.amount - st.inputTax.filter(x => x.source === 'expense' && x.refId === e.id && x.eligible).reduce((a, x) => a + x.tax, 0))
/** Output GST collected, input credit, and what is left to pay (or carry forward) for a month. */
/* A shop (cash) sale: the price the customer paid includes GST, so split it out. */
export const shopSale = (st: State, o: OfflineSale) => { const rate = o.gst ?? st.products.find(p => p.id === o.productId)?.gst ?? 0; const { taxable, tax } = splitGst(o.qty * o.price, rate); return { rate, taxable, tax, total: r2(o.qty * o.price) } }
/* Credit already claimed on goods that were then given away has to be paid back (section 17(5)(h)). The rate is what we claimed on that item's purchases. */
export function giftReversal(st: State, g: Gift) {
  const ids = new Set(st.movements.filter(m => m.itemId === g.itemId && m.kind === 'receipt').map(m => m.id))
  const rows = st.inputTax.filter(x => x.source === 'stock' && x.eligible && ids.has(x.refId))
  const taxable = rows.reduce((a, x) => a + x.taxable, 0); if (!taxable) return 0
  return r2(g.qty * (g.unitCost ?? avgCost(st, g.itemId) ?? 0) * rows.reduce((a, x) => a + x.tax, 0) / taxable)
}
export function gstPosition(st: State, ym: string) {
  const inv = st.invoices.filter(i => !i.cancelled && i.date.startsWith(ym))
  const out = inv.reduce((a, i) => ({ cgst: a.cgst + i.cgst, sgst: a.sgst + i.sgst, igst: a.igst + i.igst }), { cgst: 0, sgst: 0, igst: 0 })
  const back = r2(st.returns.filter(r => r.date.startsWith(ym)).reduce((a, r) => { const l = st.invoices.find(i => i.id === r.invoiceId)?.lines.find(x => x.productId === r.productId); return a + (l ? r.qty * l.price * l.gst / 100 : 0) }, 0))
  const shop = r2(st.offlineSales.filter(o => o.date.startsWith(ym)).reduce((a, o) => a + shopSale(st, o).tax, 0))
  const collected = r2(out.cgst + out.sgst + out.igst - back + shop)
  const rows = st.inputTax.filter(x => x.date.startsWith(ym))
  const bought = r2(rows.filter(x => x.eligible).reduce((a, x) => a + x.tax, 0))
  const reversed = r2(st.gifts.filter(g => g.date.startsWith(ym)).reduce((a, g) => a + giftReversal(st, g), 0))
  const credit = r2(Math.max(0, bought - reversed))
  const blocked = r2(rows.filter(x => !x.eligible).reduce((a, x) => a + x.tax, 0))
  const noGstin = rows.filter(x => x.eligible && x.tax > 0 && !x.gstin)
  return { collected, shop, bought, reversed, credit, blocked, net: r2(collected - credit), rows, noGstin, noGstinTax: r2(noGstin.reduce((a, x) => a + x.tax, 0)) }
}
/* Supplier bills still unpaid with credit claimed on them: credit is lost if unpaid after 180 days. */
export function creditAtRisk(st: State, today0 = today()) {
  const age = (d: string) => Math.floor((new Date(today0).getTime() - new Date(d).getTime()) / 86400000)
  return st.expenses.filter(isBill).map(e => ({ e, tax: st.inputTax.filter(x => x.source === 'expense' && x.refId === e.id && x.eligible).reduce((a, x) => a + x.tax, 0), days: age(e.date) })).filter(x => x.tax > 0 && x.days >= 150)
}

/* ---------- who sold what, who paid what ---------- */
export type SalesRow = { key: string; name: string; qty: number; revenue: number; cost: number; profit: number; unknownCost: boolean }
/* Sales split by product, channel or customer, for one month or all time ('all'). Revenue is before GST; cost comes from what the stock actually cost when it left. */
export function salesBy(st: State, by: 'product' | 'channel' | 'customer', ym: string): SalesRow[] {
  const m = new Map<string, SalesRow>(); const inP = (d: string) => ym === 'all' || d.startsWith(ym)
  const add = (key: string, name: string, qty: number, revenue: number, unit: number | undefined) => { const r = m.get(key) ?? { key, name, qty: 0, revenue: 0, cost: 0, profit: 0, unknownCost: false }; r.qty += qty; r.revenue = r2(r.revenue + revenue); if (unit == null) r.unknownCost = true; else r.cost = r2(r.cost + qty * unit); r.profit = r2(r.revenue - r.cost); m.set(key, r) }
  const key = (kind: 'product' | 'channel' | 'customer', pid: string, i?: Invoice): [string, string] => kind === 'product' ? [pid, st.products.find(p => p.id === pid)?.name ?? st.archivedProducts.find(p => p.id === pid)?.name ?? 'Product'] : kind === 'channel' ? [i?.channelId ?? 'direct', i ? st.channels.find(c => c.id === i.channelId)?.name ?? 'Direct' : 'Shop or cash sale'] : [i?.customerId ?? 'shop', i ? st.customers.find(c => c.id === i.customerId)?.name ?? 'Customer' : 'Shop or cash sales']
  st.invoices.filter(i => !i.cancelled && inP(i.date)).forEach(i => i.lines.forEach(l => {
    const item = (st.products.find(p => p.id === l.productId) ?? st.archivedProducts.find(p => p.id === l.productId))?.itemId
    const out = st.movements.find(x => x.kind === 'dispatch' && x.note === i.number && x.itemId === item)
    const [k, n] = key(by, l.productId, i); add(k, n, l.qty, l.qty * l.price, out ? out.unitCost : undefined)
  }))
  st.offlineSales.filter(o => inP(o.date)).forEach(o => {
    const item = st.products.find(p => p.id === o.productId)?.itemId
    const out = st.movements.find(x => x.kind === 'offline_sale' && x.at === o.date && x.note === o.whereSold && x.itemId === item)
    const [k, n] = by === 'channel' ? ['shop', 'Shop or cash sale'] : by === 'customer' ? ['shop', 'Shop or cash sales'] : key('product', o.productId)
    add(k, n, o.qty, shopSale(st, o).taxable, out ? out.unitCost : undefined)
  })
  return [...m.values()].sort((a, b) => b.revenue - a.revenue)
}
/* What each partner paid for costs and for stock (cancelled costs net out). */
export function partnerSpend(st: State, ym: string) {
  return st.partners.map(p => {
    const rows = st.ledger.filter(l => l.partnerId === p.id && (ym === 'all' || l.date.startsWith(ym)))
    const bought = r2(rows.filter(l => l.kind === 'bill_paid' && l.note === 'Stock bought' && !isUndone(st, l)).reduce((a, l) => a + l.amount, 0))
    const costs = r2(rows.filter(l => l.kind === 'bill_paid' && l.note !== 'Stock bought' && !isUndone(st, l)).reduce((a, l) => a + l.amount, 0))
    return { partner: p, bought, costs, total: r2(bought + costs) }
  }).sort((a, b) => b.total - a.total)
}
/* Products that are low AND cannot be made again because a material is short. */
export function restockBlocked(st: State) {
  return st.products.map(p => { const item = st.items.find(i => i.id === p.itemId); if (!item || item.archived || item.reorder == null || stockOf(st, item.id) > item.reorder) return null
    const r = recipeFor(st, item.id); if (!r) return null
    const need = Math.max(item.reorder - stockOf(st, item.id), 1)
    const short = r.lines.map(l => ({ l, m: st.items.find(i => i.id === l.itemId), can: l.qty > 0 ? Math.floor(stockOf(st, l.itemId) / l.qty + 1e-9) : Infinity })).filter(x => x.m && x.can < need).sort((a, b) => a.can - b.can)
    return short.length ? { product: p, item, can: short[0].can, short: short.map(x => x.m!.name) } : null
  }).filter((x): x is NonNullable<typeof x> => !!x)
}

/* ---------- registers for the CA ---------- */
const csvCell = (c: string | number | undefined) => '"' + String(c ?? '').replace(/"/g, '""') + '"'
export const toCsv = (rows: (string | number | undefined)[][]) => rows.map(r => r.map(csvCell).join(',')).join('\n')
export function salesRegister(st: State, ym: string) {
  const rows: (string | number | undefined)[][] = [['Date', 'Invoice no', 'Customer', 'Customer GSTIN', 'Place of supply', 'HSN', 'Description', 'Qty', 'Rate %', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'Status']]
  st.invoices.filter(i => i.date.startsWith(ym)).sort((a, b) => a.number.localeCompare(b.number)).forEach(i => {
    const c = st.customers.find(x => x.id === i.customerId); const same = i.igst === 0
    i.lines.forEach(l => { const t = r2(l.qty * l.price), tax = r2(t * l.gst / 100); rows.push([i.date, i.number, c?.name, c?.gstin, i.supplyState, l.hsn, l.desc, l.qty, l.gst, t, same ? r2(tax / 2) : 0, same ? r2(tax / 2) : 0, same ? 0 : tax, r2(t + tax), i.cancelled ? 'Cancelled' : ''] ) })
  })
  st.offlineSales.filter(o => o.date.startsWith(ym)).forEach(o => { const p = st.products.find(x => x.id === o.productId); const v = shopSale(st, o); rows.push([o.date, 'Shop sale', o.whereSold, '', '', p?.hsn, p?.name, o.qty, v.rate, v.taxable, r2(v.tax / 2), r2(v.tax / 2), 0, v.total, '']) })
  return rows
}
export function purchaseRegister(st: State, ym: string) {
  const rows: (string | number | undefined)[][] = [['Date', 'Supplier or item', 'Supplier GSTIN', 'Bill no', 'Rate %', 'Taxable', 'GST', 'Credit', 'Note']]
  st.inputTax.filter(x => x.date.startsWith(ym)).sort((a, b) => a.date.localeCompare(b.date)).forEach(x => rows.push([x.date, x.label, x.gstin, x.billNo, x.rate, x.taxable, x.tax, x.eligible ? 'Claimable' : 'Blocked', !x.gstin && x.eligible && x.tax > 0 ? 'No supplier GSTIN: credit may be refused' : '']))
  return rows
}
export function hsnSummary(st: State, ym: string) {
  const m = new Map<string, { hsn: string; desc: string; rate: number; qty: number; taxable: number; tax: number }>()
  const add = (hsn: string | undefined, desc: string, rate: number, qty: number, taxable: number, tax: number) => { const k = (hsn ?? '') + '|' + rate; const c = m.get(k) ?? { hsn: hsn ?? '', desc, rate, qty: 0, taxable: 0, tax: 0 }; c.qty += qty; c.taxable = r2(c.taxable + taxable); c.tax = r2(c.tax + tax); m.set(k, c) }
  st.invoices.filter(i => !i.cancelled && i.date.startsWith(ym)).forEach(i => i.lines.forEach(l => { const t = r2(l.qty * l.price); add(l.hsn, l.desc, l.gst, l.qty, t, r2(t * l.gst / 100)) }))
  st.offlineSales.filter(o => o.date.startsWith(ym)).forEach(o => { const p = st.products.find(x => x.id === o.productId); const v = shopSale(st, o); add(p?.hsn, p?.name ?? '', v.rate, o.qty, v.taxable, v.tax) })
  return [['HSN', 'Description', 'Rate %', 'Total qty', 'Taxable', 'Tax'] as (string | number)[], ...[...m.values()].sort((a, b) => a.hsn.localeCompare(b.hsn)).map(x => [x.hsn || 'MISSING', x.desc, x.rate, x.qty, x.taxable, x.tax])]
}

/* unitCost is the price before GST. If the GST cannot be claimed it becomes part of the cost. */
export async function receiveStock(a: { itemId: string; placeId: string; qty: number; unitCost: number; supplierName?: string; paidBy?: string; date: string; note?: string; gst?: GstIn }) {
  if (a.gst) checkGstin(a.gst.gstin)
  const g = a.gst && a.gst.rate > 0 ? a.gst : undefined; const taxAmt = g ? r2(a.qty * a.unitCost * g.rate / 100) : 0
  const paidTotal = r2(a.qty * a.unitCost + taxAmt); const costPer = g && !g.eligible ? a.unitCost * (1 + g.rate / 100) : a.unitCost
  let suppliers = state.suppliers; let supplierId: string | undefined; const ops: Op[] = []
  const sn = a.supplierName?.trim()
  if (sn) { const found = suppliers.find(x => x.name.toLowerCase() === sn.toLowerCase()); if (found) supplierId = found.id; else { supplierId = id(); suppliers = [...suppliers, { id: supplierId, name: sn }]; ops.push(ins('supplier', { id: supplierId, name: sn })) } }
  const mid = id()
  const movement: Movement = { id: mid, itemId: a.itemId, placeId: a.placeId, qty: a.qty, unitCost: a.unitCost, kind: 'receipt', note: a.note, supplierId, at: a.date }
  movement.unitCost = costPer
  ops.push(ins('stock_movement', moveRow(movement)))
  let inputTax = state.inputTax
  if (g) { const x: InputTax = { id: id(), source: 'stock', refId: mid, date: a.date, label: state.items.find(i => i.id === a.itemId)?.name ?? 'Stock', rate: g.rate, taxable: r2(a.qty * a.unitCost), tax: taxAmt, eligible: g.eligible, gstin: g.gstin?.trim().toUpperCase() || undefined, billNo: g.billNo?.trim() || undefined }; inputTax = [...inputTax, x]; ops.push(ins('input_tax', taxRow(x))) }
  let ledger = state.ledger
  if (a.paidBy) { const l: Ledger = { id: id(), partnerId: a.paidBy, kind: 'bill_paid', amount: paidTotal, countsAs: 'capital', note: 'Stock bought', date: a.date, ref: mid }; ledger = [...ledger, l]; if (l.amount > 0) ops.push(ins('partner_ledger', ledgerRow(l))) }
  await commit({ ...state, suppliers, movements: [...state.movements, movement], ledger, inputTax }, ops)
}
export async function adjustStock(a: { itemId: string; placeId: string; qty: number; note: string; date: string }) {
  if (a.qty < 0 && stockOf(state, a.itemId, a.placeId) + a.qty < 0) throw new Error('There is not that much in this place.')
  const m: Movement = { id: id(), itemId: a.itemId, placeId: a.placeId, qty: a.qty, kind: 'adjustment', note: a.note, at: a.date }
  await commit({ ...state, movements: [...state.movements, m] }, [ins('stock_movement', moveRow(m))])
}
export async function moveStock(a: { itemId: string; from: string; to: string; qty: number; date: string; note?: string }) {
  if (stockOf(state, a.itemId, a.from) < a.qty) throw new Error('There is not that much at the sending place.')
  const cost = avgCost(state, a.itemId)
  const out: Movement = { id: id(), itemId: a.itemId, placeId: a.from, qty: -a.qty, unitCost: cost, kind: 'transfer_out', note: a.note, at: a.date }
  const inn: Movement = { id: id(), itemId: a.itemId, placeId: a.to, qty: a.qty, unitCost: cost, kind: 'transfer_in', note: a.note, at: a.date }
  await commit({ ...state, movements: [...state.movements, out, inn] }, [ins('stock_movement', [moveRow(out), moveRow(inn)])])
}
export async function addLedger(l: Omit<Ledger, 'id'>) {
  const row: Ledger = { ...l, id: id() }
  await commit({ ...state, ledger: [...state.ledger, row] }, [ins('partner_ledger', ledgerRow(row))])
}
/* Money records are never erased (the books stay honest). A wrong one is cancelled by an opposite entry that points back to it. */
export const isUndo = (l: Ledger) => !!l.ref && (l.note ?? '').startsWith('Undo')
export const isUndone = (s: State, l: Ledger) => s.ledger.some(x => x.ref === l.id && isUndo(x))
export async function undoLedger(lid: string) {
  const l = state.ledger.find(x => x.id === lid)
  if (!l || (l.kind !== 'money_in' && l.kind !== 'money_out')) throw new Error('Only money added or paid back can be undone here.')
  if (isUndone(state, l)) throw new Error('Already undone.')
  await addLedger({ partnerId: l.partnerId, kind: l.kind === 'money_in' ? 'money_out' : 'money_in', amount: l.amount, countsAs: l.countsAs, note: 'Undo: ' + (l.kind === 'money_in' ? 'money added' : 'paid back'), date: todayISO(), ref: l.id })
}
type NewExpense = Omit<Expense, 'id'>
const expenseRow = (eid: string, e: NewExpense): Row => ({ id: eid, category: e.category, amount: e.amount, on_date: e.date, paid_by: e.paidBy ?? null, vendor: e.vendor ?? null, note: e.note ?? null,
  ...(e.dueOn ? { due_on: e.dueOn } : {}), ...(e.paidOn ? { paid_on: e.paidOn } : {}), ...(e.repeat ? { repeat_every: 'monthly' } : {}), ...(e.repeatOf ? { repeat_of: e.repeatOf } : {}) })
export const isBill = (e: Expense) => !!e.dueOn && !e.paidOn
export async function addExpense(e: NewExpense, gst?: GstIn) {
  if (gst) checkGstin(gst.gstin)
  const eid = id(); const ops: Op[] = [ins('expense', expenseRow(eid, e))]
  let inputTax = state.inputTax
  if (gst && gst.rate > 0) { const sp = splitGst(e.amount, gst.rate); const x: InputTax = { id: id(), source: 'expense', refId: eid, date: e.date, label: e.category, rate: gst.rate, taxable: sp.taxable, tax: sp.tax, eligible: gst.eligible, gstin: gst.gstin?.trim().toUpperCase() || undefined, billNo: gst.billNo?.trim() || undefined }; inputTax = [...inputTax, x]; ops.push(ins('input_tax', taxRow(x))) }
  let ledger = state.ledger
  if (e.paidBy && e.amount > 0 && !(e.dueOn && !e.paidOn)) { const l: Ledger = { id: id(), partnerId: e.paidBy, kind: 'bill_paid', amount: e.amount, countsAs: 'capital', note: e.category, date: e.date, ref: eid }; ledger = [...ledger, l]; ops.push(ins('partner_ledger', ledgerRow(l))) }
  await commit({ ...state, expenses: [...state.expenses, { ...e, id: eid }], ledger, inputTax }, ops)
}
/* A bill that was recorded as unpaid is now paid, by business money or by a partner. */
/* Cancel a cost entered by mistake. The cost and its GST row go; the partner ledger keeps the original line and gets an opposite one, so the trail stays complete. Re-enter the cost correctly afterwards. */
export async function cancelExpense(eid: string) {
  const e = state.expenses.find(x => x.id === eid); if (!e) throw new Error('Cost not found.')
  const paid = state.ledger.filter(l => l.ref === eid && l.kind === 'bill_paid' && !isUndone(state, l))
  const back: Ledger[] = paid.map(l => ({ id: id(), partnerId: l.partnerId, kind: 'money_out', amount: l.amount, countsAs: l.countsAs, note: 'Undo: cost cancelled (' + e.category + ')', date: todayISO(), ref: l.id }))
  const ops: Op[] = [...back.map(l => ins('partner_ledger', ledgerRow(l))), () => supabase!.from('input_tax').delete().eq('ref_id', eid), () => supabase!.from('expense').delete().eq('id', eid)]
  await commit({ ...state, expenses: state.expenses.filter(x => x.id !== eid), inputTax: state.inputTax.filter(x => x.refId !== eid), ledger: [...state.ledger, ...back] }, ops)
}
/* Cancel a stock purchase entered by mistake: the stock comes back out, the GST row goes, the partner who paid gets an opposite line. Enter it again correctly afterwards. */
export async function cancelPurchase(mid: string) {
  const m = state.movements.find(x => x.id === mid && x.kind === 'receipt'); if (!m) throw new Error('Purchase not found.')
  if (voidedIds(state).has(mid)) throw new Error('Already cancelled.')
  const itemGone = !state.items.some(i => i.id === m.itemId && !i.archived)
  if (!itemGone && stockOf(state, m.itemId, m.placeId) < m.qty) throw new Error('Some of this stock is already used or moved, so it cannot be cancelled. Adjust the stock instead.')
  const rev: Movement = { id: id(), itemId: m.itemId, placeId: m.placeId, qty: -m.qty, kind: 'adjustment', note: 'void:' + mid, at: todayISO() }
  /* If that stock is already gone (item removed or written off), the stock cannot go below zero. Put it back and take it out in one go, so stock stays as it is and the purchase is still marked cancelled. */
  const short = stockOf(state, m.itemId, m.placeId) < m.qty
  const fix: Movement[] = short ? [{ id: id(), itemId: m.itemId, placeId: m.placeId, qty: m.qty, kind: 'adjustment', note: 'Purchase cancelled, stock already gone', at: todayISO() }] : []
  const paid = state.ledger.filter(l => l.ref === mid && l.kind === 'bill_paid' && !isUndone(state, l))
  const back: Ledger[] = paid.map(l => ({ id: id(), partnerId: l.partnerId, kind: 'money_out', amount: l.amount, countsAs: l.countsAs, note: 'Undo: purchase cancelled', date: todayISO(), ref: l.id }))
  const ops: Op[] = [ins('stock_movement', [...fix, rev].map(moveRow)), ...back.map(l => ins('partner_ledger', ledgerRow(l))), () => supabase!.from('input_tax').delete().eq('ref_id', mid)]
  await commit({ ...state, movements: [...state.movements, ...fix, rev], inputTax: state.inputTax.filter(x => x.refId !== mid), ledger: [...state.ledger, ...back] }, ops)
}
export async function payBill(eid: string, a: { paidBy?: string; date: string }) {
  const e = state.expenses.find(x => x.id === eid); if (!e) throw new Error('Bill not found.')
  const ops: Op[] = [() => supabase!.from('expense').update({ paid_on: a.date, paid_by: a.paidBy ?? null }).eq('id', eid)]
  let ledger = state.ledger
  if (a.paidBy) { const l: Ledger = { id: id(), partnerId: a.paidBy, kind: 'bill_paid', amount: e.amount, countsAs: 'capital', note: e.category, date: a.date, ref: eid }; ledger = [...ledger, l]; ops.push(ins('partner_ledger', ledgerRow(l))) }
  await commit({ ...state, expenses: state.expenses.map(x => x.id === eid ? { ...x, paidOn: a.date, paidBy: a.paidBy } : x), ledger }, ops)
}
/* Repeating monthly costs that have not been added yet for a month. */
export function repeatsDue(st: State) {
  const out: { template: Expense; ym: string }[] = []; const now = today().slice(0, 7)
  for (const t of st.expenses.filter(x => x.repeat && !x.repeatOf)) {
    let ym = t.date.slice(0, 7)
    while (ym < now) {
      const [y, m] = ym.split('-').map(Number); ym = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
      if (ym <= now && !st.expenses.some(x => x.repeatOf === t.id && x.date.startsWith(ym))) out.push({ template: t, ym })
    }
  }
  return out
}
export async function addRepeats() {
  for (const { template: t, ym } of repeatsDue(state)) {
    const day = Math.min(+t.date.slice(8, 10), 28)
    await addExpense({ category: t.category, amount: t.amount, date: `${ym}-${String(day).padStart(2, '0')}`, paidBy: t.paidBy, vendor: t.vendor, note: t.note, repeatOf: t.id })
  }
}

/* ---------- making ---------- */
/* What one batch will use, and what it would cost per finished unit. */
export function planBatch(st: State, recipeId: string, placeId: string, made: number, wasted: number) {
  const r = st.recipes.find(x => x.id === recipeId)
  if (!r) return { rows: [], short: false, unitCost: undefined as number | undefined, total: undefined as number | undefined }
  const made_ = made + wasted
  const rows = r.lines.map(l => { const need = l.qty * made_; const have = placeId ? stockOf(st, l.itemId, placeId) : 0; const c = avgCost(st, l.itemId); return { itemId: l.itemId, need, have, cost: c }})
  const known = rows.every(x => x.cost != null)
  const total = known ? rows.reduce((a, x) => a + x.need * (x.cost ?? 0), 0) : undefined
  return { rows, short: rows.some(x => x.have < x.need - 1e-9), total, unitCost: total != null && made > 0 ? total / made : undefined }
}
export async function addRecipe(a: { name: string; outputItemId: string; lines: { itemId: string; qty: number }[] }) {
  const rid = id(); const out = state.items.find(i => i.id === a.outputItemId)
  const recipe: Recipe = { id: rid, ...a }
  const ops: Op[] = [ins('recipe', { id: rid, name: a.name, output_qty: 1, output_unit: out?.unit ?? 'pcs', output_item_id: a.outputItemId, status: 'approved' }),
    ins('recipe_line', a.lines.map(l => ({ recipe_id: rid, item_id: l.itemId, qty: l.qty, unit: unitOf(l.itemId) })))]
  await commit({ ...state, recipes: [...state.recipes, recipe] }, ops)
}
/* The materials one unit of a product needs. Creates the recipe the first time, then replaces its lines. */
export const recipeFor = (st: State, itemId: string) => st.recipes.find(r => r.outputItemId === itemId)
export function materialCost(st: State, itemId: string) {
  const r = recipeFor(st, itemId); if (!r || !r.lines.length) return undefined
  const cs = r.lines.map(l => avgCost(st, l.itemId)); if (cs.some(c => c == null)) return undefined
  return r.lines.reduce((a, l, i) => a + l.qty * (cs[i] ?? 0), 0)
}
/* Making cost of one piece: materials (or what a bought-in piece cost) plus the other costs on the product. */
export const extrasTotal = (p: Product) => (p.extras ?? []).reduce((a, x) => a + x.amount, 0)
export function productCost(st: State, p: Product) {
  const base = materialCost(st, p.itemId) ?? avgCost(st, p.itemId)
  return base == null ? undefined : base + extrasTotal(p)
}
export function canMake(st: State, itemId: string, placeId?: string) {
  const r = recipeFor(st, itemId); if (!r || !r.lines.length) return undefined
  return Math.max(0, Math.floor(Math.min(...r.lines.map(l => (placeId ? stockOf(st, l.itemId, placeId) : stockOf(st, l.itemId)) / l.qty)) + 1e-9))
}
export async function setRecipeLines(outputItemId: string, name: string, lines: { itemId: string; qty: number }[]) {
  const ex = recipeFor(state, outputItemId)
  if (!lines.length) {
    if (!ex) return
    if (state.batches.some(b => b.recipeId === ex.id)) throw new Error('Batches already use this recipe, so keep at least one material.')
    await commit({ ...state, recipes: state.recipes.filter(r => r.id !== ex.id) }, [() => supabase!.from('recipe_line').delete().eq('recipe_id', ex.id), () => supabase!.from('recipe').delete().eq('id', ex.id)])
    return
  }
  if (!ex) return addRecipe({ name, outputItemId, lines })
  await commit({ ...state, recipes: state.recipes.map(r => r.id === ex.id ? { ...r, name, lines } : r) },
    [() => supabase!.from('recipe').update({ name }).eq('id', ex.id), () => supabase!.from('recipe_line').delete().eq('recipe_id', ex.id),
      ins('recipe_line', lines.map(l => ({ recipe_id: ex.id, item_id: l.itemId, qty: l.qty, unit: unitOf(l.itemId) })))])
}
export async function editProduct(pid: string, c: { name: string; price: number; gst: number; hsn?: string; kind?: string; extras?: ExtraCost[]; weightG?: number; hadWeight?: boolean }) {
  if (!c.name.trim()) throw new Error('Enter the product name.')
  await commit({ ...state, products: state.products.map(p => p.id === pid ? { ...p, name: c.name.trim(), price: c.price, gst: c.gst, hsn: c.hsn, kind: c.kind, extras: c.extras, weightG: c.weightG } : p) },
    [() => supabase!.from('product').update({ name: c.name.trim(), sell_price: c.price, gst_percent: c.gst, hsn: c.hsn ?? null, family: c.kind ?? 'general', ...(c.extras ? { extra_costs: c.extras } : {}), ...(c.weightG != null ? { weight_g: c.weightG } : c.hadWeight ? { weight_g: null } : {}) }).eq('id', pid)])
}
export async function logBatch(a: { recipeId: string; placeId: string; made: number; wasted: number; date: string; note?: string }) {
  const r = state.recipes.find(x => x.id === a.recipeId); if (!r) throw new Error('Choose a recipe.')
  const plan = planBatch(state, a.recipeId, a.placeId, a.made, a.wasted)
  if (plan.short) throw new Error('Not enough materials at this place.')
  const bid = id(); const code = 'B-' + String(state.batches.length + 1).padStart(4, '0')
  const uses: Movement[] = plan.rows.map(x => ({ id: id(), itemId: x.itemId, placeId: a.placeId, qty: -x.need, unitCost: x.cost, kind: 'issue_to_batch', note: code, at: a.date }))
  const out: Movement = { id: id(), itemId: r.outputItemId, placeId: a.placeId, qty: a.made, unitCost: plan.unitCost, kind: 'batch_output', note: code, at: a.date }
  const batch: Batch = { id: bid, code, recipeId: a.recipeId, placeId: a.placeId, made: a.made, wasted: a.wasted, unitCost: plan.unitCost, date: a.date, note: a.note }
  const ops: Op[] = [ins('batch', { id: bid, code, recipe_id: a.recipeId, place_id: a.placeId, qty_planned: a.made + a.wasted, qty_made: a.made, status: 'ready', unit_cost: plan.unitCost ?? null, note: a.note ?? null, made_on: a.date }),
    ins('stock_movement', [...uses, out].map(m => ({ ...moveRow(m), ref_type: 'batch', ref_id: bid })))]
  await commit({ ...state, batches: [...state.batches, batch], movements: [...state.movements, ...uses, out] }, ops)
}

/* ---------- selling ---------- */
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export function invoiceTotals(lines: { qty: number; price: number; gst: number }[], intra: boolean) {
  const taxable = r2(lines.reduce((a, l) => a + l.qty * l.price, 0))
  const gst = r2(lines.reduce((a, l) => a + l.qty * l.price * l.gst / 100, 0))
  const half = r2(gst / 2)
  return { taxable, cgst: intra ? half : 0, sgst: intra ? r2(gst - half) : 0, igst: intra ? 0 : gst, total: r2(taxable + gst) }
}
export async function saveBusiness(b: Business) {
  if (supabase) { const { error } = await supabase.from('setting').insert({ key: 'business', value: b }); if (error) throw new Error(friendly(error.message)) }
  set({ ...state, business: b })
}
export async function addProduct(a: Omit<Product, 'id'>) {
  const pid = id()
  await commit({ ...state, products: [...state.products, { ...a, id: pid }] }, [ins('product', { id: pid, name: a.name, family: a.kind ?? 'general', status: 'active', item_id: a.itemId, sell_price: a.price, gst_percent: a.gst, hsn: a.hsn ?? null, ...(a.extras?.length ? { extra_costs: a.extras } : {}), ...(a.weightG != null ? { weight_g: a.weightG } : {}) })])
}
export async function addCustomer(a: Omit<Customer, 'id'>): Promise<string> {
  const cid = id()
  await commit({ ...state, customers: [...state.customers, { ...a, id: cid }] }, [ins('customer', { id: cid, name: a.name, state: a.state, gstin: a.gstin ?? null })])
  return cid
}
const fy = (d: string) => { const y = +d.slice(0, 4), m = +d.slice(5, 7); const a = m >= 4 ? y : y - 1; return `${String(a).slice(2)}-${String(a + 1).slice(2)}` }
export async function createInvoice(a: { customerId: string; placeId: string; date: string; channelId?: string; cod?: boolean; lines: { productId: string; qty: number; price: number }[] }) {
  const b = state.business; if (!b?.state) throw new Error('Add your business details first (More, Business details).')
  const c = state.customers.find(x => x.id === a.customerId); if (!c) throw new Error('Choose a customer.')
  const lines: InvLine[] = a.lines.map(l => { const p = state.products.find(x => x.id === l.productId)!; return { productId: p.id, desc: p.name, hsn: p.hsn, qty: l.qty, price: l.price, gst: p.gst } })
  for (const l of lines) { const p = state.products.find(x => x.id === l.productId)!; const have = stockOf(state, p.itemId, a.placeId); if (have < l.qty) throw new Error(`Not enough ${p.name} at this place (${fmtQty(have)} left).`) }
  const t = invoiceTotals(lines, c.state === b.state)
  const series = `${b.prefix || 'INV'}/${fy(a.date)}`
  let no: number
  if (supabase) { const { data, error } = await supabase.rpc('next_invoice_no', { p_prefix: b.prefix || 'INV', p_fy: fy(a.date) }); if (error) throw new Error(friendly(error.message)); no = data as number }
  else no = state.invoices.filter(i => i.number.startsWith(series + '/')).length + 1
  const iid = id(); const number = `${b.prefix || 'INV'}/${fy(a.date)}/${String(no).padStart(4, '0')}`
  const inv: Invoice = { id: iid, number, date: a.date, customerId: a.customerId, supplyState: c.state, lines, ...t, channelId: a.channelId, cod: a.cod }
  const outs: Movement[] = lines.map(l => ({ id: id(), itemId: state.products.find(p => p.id === l.productId)!.itemId, placeId: a.placeId, qty: -l.qty, unitCost: avgCost(state, state.products.find(p => p.id === l.productId)!.itemId), kind: 'dispatch', note: number, at: a.date }))
  const ops: Op[] = [ins('invoice', { id: iid, series: `${b.prefix || 'INV'}/${fy(a.date)}`, no, on_date: a.date, customer_id: a.customerId, place_of_supply: c.state, taxable: t.taxable, cgst: t.cgst, sgst: t.sgst, igst: t.igst, total: t.total, ...(a.channelId ? { channel_id: a.channelId } : {}), ...(a.cod ? { cod: true } : {}) }),
    ins('invoice_line', lines.map(l => ({ invoice_id: iid, product_id: l.productId, description: l.desc, hsn: l.hsn ?? null, qty: l.qty, price: l.price, gst_percent: l.gst }))),
    ins('stock_movement', outs.map(m => ({ ...moveRow(m), kind: 'dispatch', ref_type: 'invoice', ref_id: iid })))]
  await commit({ ...state, invoices: [...state.invoices, inv], movements: [...state.movements, ...outs] }, ops)
  return iid
}
export async function addOrder(a: { customerId: string; due?: string; note?: string; lines: { productId: string; qty: number; price: number }[] }) {
  if (!a.customerId) throw new Error('Choose a customer.')
  if (!a.lines.length) throw new Error('Add at least one product with a quantity.')
  const oid = id()
  await commit({ ...state, orders: [...state.orders, { id: oid, ...a, done: false }] }, [ins('sales_order', { id: oid, customer_id: a.customerId, due_date: a.due || null, note: a.note || null, lines: a.lines })])
  return oid
}
export async function completeOrder(oid: string) {
  await commit({ ...state, orders: state.orders.map(o => o.id === oid ? { ...o, done: true } : o) }, [() => supabase!.from('sales_order').update({ done: true }).eq('id', oid)])
}
export async function deleteOrder(oid: string) {
  await commit({ ...state, orders: state.orders.filter(o => o.id !== oid) }, [() => supabase!.from('sales_order').delete().eq('id', oid)])
}
/* Open orders where stock on hand (all places) can't cover the quantity. */
export function orderShort(st: State, o: Order) {
  return o.lines.map(l => { const p = st.products.find(x => x.id === l.productId); if (!p) return null; const have = st.movements.filter(m => m.itemId === p.itemId).reduce((a, m) => a + m.qty, 0); return have < l.qty ? { name: p.name, short: l.qty - have } : null }).filter((x): x is { name: string; short: number } => !!x)
}
/* Costs paid to a vendor, matched to a supplier by name (case and spaces ignored). */
const vkey = (n?: string) => (n ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
export const vendorCosts = (st: State, name: string) => st.expenses.filter(e => vkey(e.vendor) && vkey(e.vendor) === vkey(name)).sort((a, b) => b.date.localeCompare(a.date))
/* Everyone you pay: stock suppliers plus names used only on costs. */
export function payees(st: State) {
  const out: { id: string; name: string; stock: boolean }[] = st.suppliers.map(s => ({ id: s.id, name: s.name, stock: true }))
  const seen = new Set(out.map(o => vkey(o.name)))
  st.expenses.forEach(e => { const k = vkey(e.vendor); if (k && !seen.has(k)) { seen.add(k); out.push({ id: 'v:' + encodeURIComponent(e.vendor!.trim()), name: e.vendor!.trim(), stock: false }) } })
  return out
}
export async function addChannel(a: { name: string; feePct: number }) {
  const cid = id()
  await commit({ ...state, channels: [...state.channels, { id: cid, name: a.name, feePct: a.feePct }] }, [ins('channel', { id: cid, name: a.name, fee_percent: a.feePct })])
}
export async function saveSplit(m: Record<string, number>) {
  const total = Object.values(m).reduce((a, b) => a + b, 0)
  if (Math.abs(total - 100) > 0.01) throw new Error(`The shares add up to ${Number(total.toFixed(2))}. They must add up to 100.`)
  if (supabase) { const { error } = await supabase.from('setting').insert({ key: 'split', value: m }); if (error) throw new Error(friendly(error.message)) }
  set({ ...state, split: m })
}
/* Each partner's share of a profit: the saved split if it covers everyone, otherwise equal. */
export function shares(st: State, net: number) {
  const custom = st.partners.length > 0 && st.partners.every(p => st.split[p.id] != null) && Math.abs(st.partners.reduce((a, p) => a + st.split[p.id], 0) - 100) < 0.01
  return st.partners.map(p => ({ partner: p, pct: custom ? st.split[p.id] : 100 / st.partners.length, amount: r2(net * (custom ? st.split[p.id] : 100 / st.partners.length) / 100) }))
}
export async function addOfflineSale(a: Omit<OfflineSale, 'id'>) {
  const p = state.products.find(x => x.id === a.productId); if (!p) throw new Error('Choose a product.')
  const have = stockOf(state, p.itemId, a.placeId); if (have < a.qty) throw new Error(`Only ${fmtQty(have)} ${p.name} at this place.`)
  const sid = id(); const m: Movement = { id: id(), itemId: p.itemId, placeId: a.placeId, qty: -a.qty, unitCost: avgCost(state, p.itemId), kind: 'offline_sale', note: a.whereSold, at: a.date }
  const gst = p.gst
  await commit({ ...state, offlineSales: [...state.offlineSales, { ...a, gst, id: sid }], movements: [...state.movements, m] },
    [ins('offline_sale', { id: sid, place_id: a.placeId, where_sold: a.whereSold, product_id: a.productId, qty: a.qty, price: a.price, gst_percent: gst, on_date: a.date }), ins('stock_movement', { ...moveRow(m), ref_type: 'offline_sale', ref_id: sid })])
}

/* ---------- money owed ---------- */
export const paidOn = (st: State, invoiceId: string) => r2(st.payments.filter(p => p.invoiceId === invoiceId).reduce((a, p) => a + p.amount, 0))
export const refundedOn = (st: State, invoiceId: string) => r2(st.returns.filter(r => r.invoiceId === invoiceId).reduce((a, r) => a + r.refund, 0))
export const balanceOf = (st: State, inv: Invoice) => inv.cancelled ? 0 : Math.max(0, r2(inv.total - paidOn(st, inv.id) - refundedOn(st, inv.id)))
export async function recordPayment(a: { invoiceId: string; amount: number; date: string; method?: string; by?: string; ts?: string }) {
  const inv = state.invoices.find(i => i.id === a.invoiceId); if (!inv) throw new Error('Invoice not found.')
  if (!(a.amount > 0)) throw new Error('Enter the amount received.')
  if (a.amount > balanceOf(state, inv) + 0.005) throw new Error(`Only ${inr(balanceOf(state, inv))} is still owed on this invoice.`)
  const pid = id()
  await commit({ ...state, payments: [...state.payments, { ...a, id: pid }] }, [ins('payment', { id: pid, direction: 'received', customer_id: inv.customerId, invoice_id: a.invoiceId, amount: a.amount, on_date: a.date, method: a.method ?? null })])
}

/* ---------- cancel, returns, gifts ---------- */
export async function cancelInvoice(iid: string, reason: string) {
  const inv = state.invoices.find(i => i.id === iid); if (!inv) throw new Error('Invoice not found.')
  if (inv.cancelled) throw new Error('This invoice is already cancelled.')
  if (!reason.trim()) throw new Error('Say why it is being cancelled.')
  if (state.payments.some(p => p.invoiceId === iid)) throw new Error('A payment was recorded on this invoice, so it cannot be cancelled. If the customer sent the goods back, use Customer returned goods instead.')
  if (state.returns.some(r => r.invoiceId === iid)) throw new Error('Items were returned on this invoice, so it cannot be cancelled. Record any other items that came back under Customer returned goods.')
  const backs: Movement[] = state.movements.filter(m => m.kind === 'dispatch' && m.note === inv.number).map(m => ({ id: id(), itemId: m.itemId, placeId: m.placeId, qty: -m.qty, unitCost: m.unitCost, kind: 'return' as const, note: 'Cancelled ' + inv.number, at: today() }))
  const ops: Op[] = []
  if (backs.length) ops.push(ins('stock_movement', backs.map(m => ({ ...moveRow(m), ref_type: 'invoice', ref_id: iid }))))
  ops.push(() => supabase!.from('invoice').update({ status: 'cancelled', cancel_reason: reason.trim() }).eq('id', iid))
  await commit({ ...state, invoices: state.invoices.map(i => i.id === iid ? { ...i, cancelled: true, cancelReason: reason.trim() } : i), movements: [...state.movements, ...backs] }, ops)
}
export const returnedQty = (st: State, invoiceId: string, productId: string) => st.returns.filter(r => r.invoiceId === invoiceId && r.productId === productId).reduce((a, r) => a + r.qty, 0)
export async function addReturn(a: { invoiceId: string; productId: string; qty: number; restock: boolean; refund?: number; shipping?: number; reason?: string; date: string; placeId?: string }) {
  const inv = state.invoices.find(i => i.id === a.invoiceId); if (!inv) throw new Error('Invoice not found.')
  if (inv.cancelled) throw new Error('This invoice is cancelled.')
  const line = inv.lines.find(l => l.productId === a.productId); if (!line) throw new Error('That product is not on this invoice.')
  const left = line.qty - returnedQty(state, a.invoiceId, a.productId)
  if (!(a.qty > 0)) throw new Error('Enter how many came back.')
  if (a.qty > left + 1e-9) throw new Error(`Only ${fmtQty(left)} can still be returned.`)
  const refund = a.refund ?? r2(a.qty * line.price * (1 + line.gst / 100)); const shipping = a.shipping ?? 0
  const rid = id(); const ops: Op[] = []; let movements = state.movements; let expenses = state.expenses
  ops.push(ins('sale_return', { id: rid, invoice_id: a.invoiceId, what_happened: 'return', product_id: a.productId, qty: a.qty, reason: a.reason ?? null, restock: a.restock, shipping_cost: shipping, refund, on_date: a.date }))
  if (a.restock) {
    const out = state.movements.find(m => m.kind === 'dispatch' && m.note === inv.number && m.itemId === state.products.find(p => p.id === a.productId)?.itemId)
    const itemId = state.products.find(p => p.id === a.productId)?.itemId
    if (!out && (!itemId || !a.placeId)) throw new Error('Choose where the returned stock goes back to.')
    const m: Movement = { id: id(), itemId: (out?.itemId ?? itemId)!, placeId: (out?.placeId ?? a.placeId)!, qty: a.qty, unitCost: out ? out.unitCost : avgCost(state, itemId!), kind: 'return', note: 'Return of ' + inv.number, at: a.date }
    movements = [...movements, m]; ops.push(ins('stock_movement', { ...moveRow(m), ref_type: 'sale_return', ref_id: rid }))
  }
  if (shipping > 0) { const e: Expense = { id: id(), category: 'Return shipping', amount: shipping, date: a.date, note: inv.number }; expenses = [...expenses, e]; ops.push(ins('expense', expenseRow(e.id, e))) }
  await commit({ ...state, returns: [...state.returns, { id: rid, invoiceId: a.invoiceId, productId: a.productId, qty: a.qty, restock: a.restock, refund, shipping, reason: a.reason, date: a.date }], movements, expenses }, ops)
}
export async function addGift(a: { kind: string; recipient?: string; itemId: string; placeId: string; qty: number; approvedBy?: string; note?: string; date: string }) {
  if (!(a.qty > 0)) throw new Error('Enter the quantity.')
  const have = stockOf(state, a.itemId, a.placeId); if (have < a.qty) throw new Error(`Only ${fmtQty(have)} at this place.`)
  const gid = id(); const cost = avgCost(state, a.itemId)
  const m: Movement = { id: id(), itemId: a.itemId, placeId: a.placeId, qty: -a.qty, unitCost: cost, kind: 'giveaway', note: a.kind + (a.recipient ? ' to ' + a.recipient : ''), at: a.date }
  await commit({ ...state, gifts: [...state.gifts, { ...a, id: gid, unitCost: cost }], movements: [...state.movements, m] },
    [ins('giveaway', { id: gid, kind: a.kind, recipient: a.recipient ?? null, item_id: a.itemId, place_id: a.placeId, qty: a.qty, unit_cost: cost ?? null, approved_by: a.approvedBy ?? null, note: a.note ?? null, on_date: a.date }), ins('stock_movement', { ...moveRow(m), ref_type: 'giveaway', ref_id: gid })])
}

/* ---------- profit and loss ---------- */
const returnTaxable = (st: State, r: Return) => { const l = st.invoices.find(i => i.id === r.invoiceId)?.lines.find(x => x.productId === r.productId); return l ? r2(r.qty * l.price) : 0 }
/* Stock bought on a date (what was paid, before any GST you claim back). */
export const stockBought = (st: State, ym: string) => r2(st.movements.filter(m => m.kind === 'receipt' && !voidedIds(st).has(m.id) && m.at.startsWith(ym)).reduce((a, m) => a + m.qty * (m.unitCost ?? 0), 0))
/* Stock purchases shaped like expenses, so every rupee paid out reads as one list. */
export const stockRows = (st: State): (Expense & { stock: true })[] => st.movements.filter(m => m.kind === 'receipt' && m.unitCost != null && !voidedIds(st).has(m.id)).map(m => ({ id: m.id, stock: true as const, category: 'Bought ' + (st.items.find(i => i.id === m.itemId)?.name ?? 'a removed item'), vendor: st.suppliers.find(x => x.id === m.supplierId)?.name, date: m.at, amount: r2(m.qty * (m.unitCost ?? 0)), paidBy: st.ledger.find(l => l.ref === m.id)?.partnerId, by: m.by, ts: m.ts }))
export function monthReport(st: State, ym: string) {
  const live = st.invoices.filter(i => !i.cancelled && i.date.startsWith(ym))
  const sales = r2(live.reduce((a, i) => a + i.taxable, 0) + st.offlineSales.filter(o => o.date.startsWith(ym)).reduce((a, o) => a + shopSale(st, o).taxable, 0))
  const returned = r2(st.returns.filter(r => r.date.startsWith(ym)).reduce((a, r) => a + returnTaxable(st, r), 0))
  const moved = st.movements.filter(m => (m.kind === 'dispatch' || m.kind === 'offline_sale' || m.kind === 'return') && m.at.startsWith(ym))
  const cogs = r2(moved.reduce((a, m) => a - m.qty * (m.unitCost ?? 0), 0))
  const unknown = moved.filter(m => m.unitCost == null && m.kind !== 'return').length
  const costs = r2(st.expenses.filter(e => e.date.startsWith(ym)).reduce((a, e) => a + expenseCost(st, e), 0))
  const gifts = r2(st.gifts.filter(g => g.date.startsWith(ym)).reduce((a, g) => a + g.qty * (g.unitCost ?? 0), 0))
  const fees = r2(live.reduce((a, i) => a + i.taxable * (st.channels.find(c => c.id === i.channelId)?.feePct ?? 0) / 100, 0))
  const feeBack = r2(st.returns.filter(r => r.date.startsWith(ym)).reduce((a, r) => { const i = st.invoices.find(x => x.id === r.invoiceId); return a + returnTaxable(st, r) * (st.channels.find(c => c.id === i?.channelId)?.feePct ?? 0) / 100 }, 0))
  const gross = r2(sales - returned - cogs)
  return { sales, returned, cogs, gross, gifts, fees: r2(fees - feeBack), costs, net: r2(gross - gifts - (fees - feeBack) - costs), unknown }
}
export const monthsWithData = (st: State) => {
  const set = new Set<string>([today().slice(0, 7)])
  ;[...st.invoices.map(i => i.date), ...st.offlineSales.map(o => o.date), ...st.expenses.map(e => e.date), ...st.gifts.map(g => g.date), ...st.returns.map(r => r.date)].forEach(d => set.add(d.slice(0, 7)))
  return [...set].sort().reverse()
}

/* ---------- backup ---------- */
export const exportBackup = () => JSON.stringify(state, null, 2)
export function importBackup(text: string) {
  if (remote) throw new Error('Restoring a backup is only for the offline version.')
  const data = JSON.parse(text)
  if (!data || typeof data !== 'object' || !Array.isArray(data.items)) throw new Error('This file is not a backup from this app.')
  set({ ...empty, ...data })
}
export const todayISO = today

export async function renamePartner(pid: string, name: string) {
  const n = name.trim(); if (!n) throw new Error('Enter a name.')
  if (remote) { const { error } = await supabase!.rpc('set_member_name', { member_id: pid, new_name: n }); if (error) throw new Error(friendly(error.message)) }
  set({ ...state, partners: state.partners.map(p => p.id === pid ? { ...p, name: n } : p) })
}

/* Financial year (April to March) helpers. fy is the starting year, e.g. 2025 means FY 2025-26. */
export const fyOf = (ym: string) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7); return m >= 4 ? y : y - 1 }
export const fyLabel = (fy: number) => `FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')}`
export const fyMonths = (fy: number) => Array.from({ length: 12 }, (_, i) => { const m = ((i + 3) % 12) + 1; return `${m >= 4 ? fy : fy + 1}-${String(m).padStart(2, '0')}` })
export function fyReport(st: State, fy: number) {
  const rs = fyMonths(fy).map(m => monthReport(st, m)); const sum = (k: 'sales' | 'returned' | 'cogs' | 'gross' | 'gifts' | 'fees' | 'costs' | 'net' | 'unknown') => r2(rs.reduce((a, r) => a + r[k], 0))
  return { sales: sum('sales'), returned: sum('returned'), cogs: sum('cogs'), gross: sum('gross'), gifts: sum('gifts'), fees: sum('fees'), costs: sum('costs'), net: sum('net'), unknown: sum('unknown') }
}
/* Amount in words, Indian style, for invoices. */
export function rupeesInWords(n: number) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const two = (x: number) => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '')
  const three = (x: number) => (x >= 100 ? ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '')
  const words = (x: number) => {
    const parts: string[] = []; const cr = Math.floor(x / 1e7), la = Math.floor(x / 1e5) % 100, th = Math.floor(x / 1e3) % 100, rest = x % 1000
    if (cr) parts.push(words(cr) + ' Crore'); if (la) parts.push(two(la) + ' Lakh'); if (th) parts.push(two(th) + ' Thousand'); if (rest) parts.push(three(rest))
    return parts.join(' ')
  }
  const total = Math.round(Math.abs(n) * 100); const r = Math.floor(total / 100), p = total % 100
  if (!total) return 'Zero Rupees Only'
  return (r ? words(r) + ' Rupees' : '') + (r && p ? ' and ' : '') + (p ? two(p) + ' Paise' : '') + ' Only'
}
