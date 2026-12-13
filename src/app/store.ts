import { useSyncExternalStore } from 'react'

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
  partners: Partner[]; places: Place[]; items: Item[]; suppliers: Supplier[]
  movements: Movement[]; ledger: Ledger[]; expenses: Expense[]
}
const empty: State = { partners: [], places: [], items: [], suppliers: [], movements: [], ledger: [], expenses: [] }
const KEY = 'brand-app-v1'

function load(): State {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...empty, ...JSON.parse(raw) } } catch { /* private mode or bad data */ }
  return empty
}
function persist(s: State) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage full or blocked */ } }

let state: State = load()
const listeners = new Set<() => void>()
const set = (next: State) => { state = next; persist(state); listeners.forEach(l => l()) }
export const useStore = (): State => useSyncExternalStore(cb => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => state)
export const getState = () => state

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

/* ---------- writes ---------- */
export const addPartner = (name: string) => set({ ...state, partners: [...state.partners, { id: id(), name: name.trim() }] })
export const removePartner = (pid: string) => {
  if (state.ledger.some(l => l.partnerId === pid)) throw new Error('This partner has money entries, so they cannot be removed.')
  set({ ...state, partners: state.partners.filter(p => p.id !== pid) })
}
export function addPlace(p: Omit<Place, 'id'>) {
  const places = p.isHub ? state.places.map(x => ({ ...x, isHub: false })) : state.places
  set({ ...state, places: [...places, { ...p, id: id(), isHub: p.isHub || state.places.length === 0 }] })
}
export const addItem = (i: Omit<Item, 'id'>) => set({ ...state, items: [...state.items, { ...i, id: id() }] })
export const archiveItem = (iid: string) => set({ ...state, items: state.items.map(i => i.id === iid ? { ...i, archived: true } : i) })

export function receiveStock(a: { itemId: string; placeId: string; qty: number; unitCost: number; supplierName?: string; paidBy?: string; date: string; note?: string }) {
  let suppliers = state.suppliers; let supplierId: string | undefined
  const sn = a.supplierName?.trim()
  if (sn) { const found = suppliers.find(x => x.name.toLowerCase() === sn.toLowerCase()); if (found) supplierId = found.id; else { supplierId = id(); suppliers = [...suppliers, { id: supplierId, name: sn }] } }
  const mid = id()
  const movement: Movement = { id: mid, itemId: a.itemId, placeId: a.placeId, qty: a.qty, unitCost: a.unitCost, kind: 'receipt', note: a.note, supplierId, at: a.date }
  const ledger = a.paidBy ? [...state.ledger, { id: id(), partnerId: a.paidBy, kind: 'bill_paid' as const, amount: +(a.qty * a.unitCost).toFixed(2), countsAs: 'capital' as const, note: 'Stock bought', date: a.date, ref: mid }] : state.ledger
  set({ ...state, suppliers, movements: [...state.movements, movement], ledger })
}
export function adjustStock(a: { itemId: string; placeId: string; qty: number; note: string; date: string }) {
  if (a.qty < 0 && stockOf(state, a.itemId, a.placeId) + a.qty < 0) throw new Error('There is not that much in this place.')
  set({ ...state, movements: [...state.movements, { id: id(), itemId: a.itemId, placeId: a.placeId, qty: a.qty, kind: 'adjustment', note: a.note, at: a.date }] })
}
export function moveStock(a: { itemId: string; from: string; to: string; qty: number; date: string; note?: string }) {
  if (stockOf(state, a.itemId, a.from) < a.qty) throw new Error('There is not that much at the sending place.')
  const cost = avgCost(state, a.itemId)
  set({ ...state, movements: [...state.movements,
    { id: id(), itemId: a.itemId, placeId: a.from, qty: -a.qty, unitCost: cost, kind: 'transfer_out', note: a.note, at: a.date },
    { id: id(), itemId: a.itemId, placeId: a.to, qty: a.qty, unitCost: cost, kind: 'transfer_in', note: a.note, at: a.date }] })
}
export const addLedger = (l: Omit<Ledger, 'id'>) => set({ ...state, ledger: [...state.ledger, { ...l, id: id() }] })
export const addExpense = (e: Omit<Expense, 'id'>) => {
  const eid = id()
  const ledger = e.paidBy ? [...state.ledger, { id: id(), partnerId: e.paidBy, kind: 'bill_paid' as const, amount: e.amount, countsAs: 'capital' as const, note: e.category, date: e.date, ref: eid }] : state.ledger
  set({ ...state, expenses: [...state.expenses, { ...e, id: eid }], ledger })
}

/* ---------- backup ---------- */
export const exportBackup = () => JSON.stringify(state, null, 2)
export function importBackup(text: string) {
  const data = JSON.parse(text)
  if (!data || typeof data !== 'object' || !Array.isArray(data.items)) throw new Error('This file is not a backup from this app.')
  set({ ...empty, ...data })
}
export const todayISO = today
