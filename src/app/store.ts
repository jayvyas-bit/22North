import { useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'

/* Local-first data layer. Everything is saved in this browser. A Supabase adapter can replace `persist` and `load` later without touching the screens. */

export type ItemType = 'raw_material' | 'packaging' | 'finished_good' | 'consumable'
export const ITEM_TYPES: { id: ItemType; label: string }[] = [
  { id: 'raw_material', label: 'Raw material' }, { id: 'packaging', label: 'Packaging' },
  { id: 'finished_good', label: 'Finished product' }, { id: 'consumable', label: 'Consumable' },
]
export type Partner = { id: string; name: string }
export type Place = { id: string; name: string; heldBy?: string; city: string; state: string; isHub: boolean }
export type Item = { id: string; name: string; type: ItemType; unit: string; reorder?: number; archived?: boolean }
export type Supplier = { id: string; name: string }
export type MoveKind = 'receipt' | 'adjustment' | 'transfer_out' | 'transfer_in' | 'batch_use' | 'batch_output' | 'sale' | 'giveaway'
export type Movement = { id: string; itemId: string; placeId: string; qty: number; unitCost?: number; kind: MoveKind; note?: string; supplierId?: string; at: string }
export type LedgerKind = 'money_in' | 'bill_paid' | 'stock_or_equipment' | 'money_out'
export type Ledger = { id: string; partnerId: string; kind: LedgerKind; amount: number; countsAs: 'capital' | 'loan'; note?: string; date: string; ref?: string }
export type Expense = { id: string; category: string; amount: number; date: string; paidBy?: string; vendor?: string; note?: string }

export type State = {
  invites: string[]
  partners: Partner[]; places: Place[]; items: Item[]; suppliers: Supplier[]
  movements: Movement[]; ledger: Ledger[]; expenses: Expense[]
}
const empty: State = { invites: [], partners: [], places: [], items: [], suppliers: [], movements: [], ledger: [], expenses: [] }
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
    const q = (t: string) => supabase!.from(t).select('*')
    const [mem, inv, pl, it, su, mv, lg, ex] = await Promise.all([q('member').eq('active', true), q('invite'), q('place').eq('active', true), q('item').eq('active', true), q('supplier'), q('stock_movement').order('at'), q('partner_ledger').order('on_date'), q('expense').order('on_date')])
    const unit = new Map<string, string>()
    const items = must<Row[]>(it).map(r => { unit.set(r.id, r.base_unit); return { id: r.id, name: r.name, type: r.type, unit: r.base_unit, reorder: r.reorder_level == null ? undefined : +r.reorder_level } as Item })
    state = {
      invites: must<Row[]>(inv).map(r => r.email),
      partners: must<Row[]>(mem).map(r => ({ id: r.id, name: r.name || r.email })),
      places: must<Row[]>(pl).map(r => ({ id: r.id, name: r.name, heldBy: r.held_by ?? undefined, city: r.city ?? '', state: r.state ?? '', isHub: r.is_main_hub })),
      items, suppliers: must<Row[]>(su).map(r => ({ id: r.id, name: r.name })),
      movements: must<Row[]>(mv).map(r => ({ id: r.id, itemId: r.item_id, placeId: r.place_id, qty: +r.qty, unitCost: r.unit_cost == null ? undefined : +r.unit_cost, kind: r.kind, note: r.note ?? undefined, at: String(r.at).slice(0, 10) })),
      ledger: must<Row[]>(lg).map(r => ({ id: r.id, partnerId: r.partner, kind: r.kind, amount: +r.amount, countsAs: r.counts_as, note: r.note ?? undefined, date: r.on_date, ref: r.ref_id ?? undefined })),
      expenses: must<Row[]>(ex).map(r => ({ id: r.id, category: r.category, amount: +r.amount, date: r.on_date, paidBy: r.paid_by ?? undefined, vendor: r.vendor ?? undefined, note: r.note ?? undefined })),
    }
    setStatus({ loading: false, error: '' })
  } catch (e) { setStatus({ loading: false, error: (e as Error).message }) }
}

type Op = () => PromiseLike<{ error: { message: string } | null }>
/* Save to the shared database first (when connected), then show the change here. */
async function commit(next: State, ops: Op[] = []) {
  if (supabase) for (const op of ops) { const { error } = await op(); if (error) throw new Error(friendly(error.message)) }
  set(next)
}
const ins = (table: string, row: Row | Row[]): Op => () => supabase!.from(table).insert(row)

const id = () => crypto.randomUUID()
const today = () => new Date().toISOString().slice(0, 10)

/* ---------- reads ---------- */
export const stockOf = (s: State, itemId: string, placeId?: string) =>
  s.movements.filter(m => m.itemId === itemId && (!placeId || m.placeId === placeId)).reduce((a, m) => a + m.qty, 0)
export const putIn = (s: State, partnerId?: string) =>
  s.ledger.filter(l => (!partnerId || l.partnerId === partnerId)).reduce((a, l) => a + (l.kind === 'money_out' ? -l.amount : l.amount), 0)
/* Weighted average cost of what is on hand, from receipts. */
export const avgCost = (s: State, itemId: string) => {
  const r = s.movements.filter(m => m.itemId === itemId && m.kind === 'receipt' && m.unitCost != null)
  const q = r.reduce((a, m) => a + m.qty, 0)
  return q ? r.reduce((a, m) => a + m.qty * (m.unitCost ?? 0), 0) / q : undefined
}
export const inr = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
export const fmtQty = (n: number) => Number(n.toFixed(3)).toLocaleString('en-IN')

/* ---------- writes (all async; they throw a readable message on failure) ---------- */
export async function addPartner(name: string, email?: string) {
  if (remote) {
    const e = email?.trim().toLowerCase()
    if (!e || !/^\S+@\S+\.\S+$/.test(e)) throw new Error('Enter their email address.')
    const { error } = await supabase!.from('invite').insert({ email: e }); if (error) throw new Error(friendly(error.message))
    set({ ...state, invites: [...state.invites, e] }); return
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
export async function addItem(i: Omit<Item, 'id'>) {
  const iid = id()
  await commit({ ...state, items: [...state.items, { ...i, id: iid }] }, [ins('item', { id: iid, name: i.name, type: i.type, base_unit: i.unit, reorder_level: i.reorder ?? null })])
}
export async function archiveItem(iid: string) {
  await commit({ ...state, items: state.items.map(i => i.id === iid ? { ...i, archived: true } : i) }, [() => supabase!.from('item').update({ active: false }).eq('id', iid)])
}

const unitOf = (itemId: string) => state.items.find(i => i.id === itemId)?.unit ?? 'pcs'
const moveRow = (m: Movement): Row => ({ operation_id: m.id, id: m.id, item_id: m.itemId, place_id: m.placeId, qty: m.qty, unit: unitOf(m.itemId), unit_cost: m.unitCost ?? null, kind: m.kind, note: m.note ?? null, at: m.at })
const ledgerRow = (l: Ledger): Row => ({ id: l.id, partner: l.partnerId, kind: l.kind, amount: l.amount, counts_as: l.countsAs, note: l.note ?? null, on_date: l.date, ref_type: l.ref ? 'record' : null, ref_id: l.ref ?? null })

export async function receiveStock(a: { itemId: string; placeId: string; qty: number; unitCost: number; supplierName?: string; paidBy?: string; date: string; note?: string }) {
  let suppliers = state.suppliers; let supplierId: string | undefined; const ops: Op[] = []
  const sn = a.supplierName?.trim()
  if (sn) { const found = suppliers.find(x => x.name.toLowerCase() === sn.toLowerCase()); if (found) supplierId = found.id; else { supplierId = id(); suppliers = [...suppliers, { id: supplierId, name: sn }]; ops.push(ins('supplier', { id: supplierId, name: sn })) } }
  const mid = id()
  const movement: Movement = { id: mid, itemId: a.itemId, placeId: a.placeId, qty: a.qty, unitCost: a.unitCost, kind: 'receipt', note: a.note, supplierId, at: a.date }
  ops.push(ins('stock_movement', moveRow(movement)))
  let ledger = state.ledger
  if (a.paidBy) { const l: Ledger = { id: id(), partnerId: a.paidBy, kind: 'bill_paid', amount: +(a.qty * a.unitCost).toFixed(2), countsAs: 'capital', note: 'Stock bought', date: a.date, ref: mid }; ledger = [...ledger, l]; if (l.amount > 0) ops.push(ins('partner_ledger', ledgerRow(l))) }
  await commit({ ...state, suppliers, movements: [...state.movements, movement], ledger }, ops)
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
export async function addExpense(e: Omit<Expense, 'id'>) {
  const eid = id(); const ops: Op[] = [ins('expense', { id: eid, category: e.category, amount: e.amount, on_date: e.date, paid_by: e.paidBy ?? null, vendor: e.vendor ?? null, note: e.note ?? null })]
  let ledger = state.ledger
  if (e.paidBy && e.amount > 0) { const l: Ledger = { id: id(), partnerId: e.paidBy, kind: 'bill_paid', amount: e.amount, countsAs: 'capital', note: e.category, date: e.date, ref: eid }; ledger = [...ledger, l]; ops.push(ins('partner_ledger', ledgerRow(l))) }
  await commit({ ...state, expenses: [...state.expenses, { ...e, id: eid }], ledger }, ops)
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
