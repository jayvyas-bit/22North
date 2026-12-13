import type { ReactNode } from 'react'
import { Home, Boxes, Hammer, Receipt, Menu, AlertTriangle, ChevronRight, Plus, Flame, FileText, Search, Bell, ArrowLeft } from 'lucide-react'

export type Tab = 'home' | 'stock' | 'make' | 'sell' | 'more'

export const tabs: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'stock', label: 'Stock', icon: Boxes },
  { id: 'make', label: 'Make', icon: Hammer },
  { id: 'sell', label: 'Sell', icon: Receipt },
  { id: 'more', label: 'More', icon: Menu },
]

export function Card({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-line bg-card p-4">{children}</div>
}

/* Flat divided rows for plain lists: no box, just hairlines. */
export function List({ children }: { children: ReactNode }) {
  return <div className="border-y border-line px-0.5">{children}</div>
}

export function Shell({ active, title, onTab, children, fab = true, nav = true }: { active: Tab; title: string; onTab?: (t: Tab) => void; children: ReactNode; fab?: boolean; nav?: boolean }) {
  return (
    <div className="relative mx-auto flex h-dvh max-h-[780px] min-h-[780px] w-[390px] max-w-full flex-col overflow-hidden bg-canvas">
      <header className="flex items-center gap-2 border-b border-line bg-canvas px-4 pt-5 pb-3">
        {nav
          ? <div aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-on-brand"><Flame size={18} /></div>
          : <button aria-label="Back" className="-ml-1 grid size-11 shrink-0 place-items-center rounded-full text-ink"><ArrowLeft size={20} /></button>}
        <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
        {nav && <>
          <button aria-label="Search" className="grid size-11 place-items-center rounded-full text-ink"><Search size={20} /></button>
          <button aria-label="Notifications" className="relative grid size-11 place-items-center rounded-full text-ink">
            <Bell size={20} />
            <span aria-hidden className="absolute top-1.5 right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-bad px-1 text-[10px] leading-none font-semibold text-canvas">3</span>
          </button>
          <button aria-label="Account" className="grid size-11 place-items-center rounded-full"><span className="grid size-9 place-items-center rounded-full bg-brand-soft text-xs font-medium text-brand">JV</span></button>
        </>}
      </header>
      <main className="flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-28">{children}</main>
      {fab && <button className="absolute right-5 bottom-24 flex size-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-lg" aria-label="Quick add"><Plus /></button>}
      {nav && <nav className="absolute inset-x-0 bottom-0 flex border-t border-line bg-card pb-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => onTab?.(id)} className={`flex flex-1 flex-col items-center gap-1 py-3 text-xs ${active === id ? 'font-medium text-brand' : 'text-muted'}`}>
            <Icon size={20} />{label}
          </button>
        ))}
      </nav>}
    </div>
  )
}

const items = [
  { name: 'Soy wax', qty: '12.4 kg', low: false },
  { name: 'Paraffin wax', qty: '3.1 kg', low: true },
  { name: 'Fragrance oil – Sandal', qty: '420 g', low: false },
  { name: 'Glass jar 150 g', qty: '38 pcs', low: true },
]

export function HomeBody() {
  return (<>
    <Card>
      <div className="text-sm text-muted">This month</div>
      <div className="mt-1 text-3xl font-semibold">₹0</div>
      <div className="text-sm text-muted">No sales yet. Add your first sale to see margin.</div>
    </Card>
    <button className="flex min-h-11 w-full items-center justify-between rounded-xl border border-line bg-card p-4 text-left">
      <span><span className="block text-sm text-muted">Partners have put in</span><span className="block text-lg font-semibold">₹0</span></span>
      <ChevronRight size={16} className="text-muted" />
    </button>
    <Card>
      <div className="mb-2 flex items-center gap-2 font-medium"><AlertTriangle size={16} className="text-warn" /> Low stock</div>
      {items.filter(i => i.low).map(i => (
        <div key={i.name} className="flex justify-between border-t border-line py-2 text-sm first:border-0"><span>{i.name}</span><span className="text-warn">{i.qty}</span></div>
      ))}
    </Card>
    <div className="grid grid-cols-2 gap-3">
      <button className="rounded-2xl bg-brand-soft p-4 text-left text-sm font-medium text-brand"><Hammer size={18} className="mb-2" />Log a batch</button>
      <button className="rounded-2xl bg-brand-soft p-4 text-left text-sm font-medium text-brand"><FileText size={18} className="mb-2" />New invoice</button>
    </div>
  </>)
}

export function StockBody() {
  return (<>
    <input placeholder="Search materials and products" className="w-full rounded-xl border border-line bg-card px-4 py-3 text-sm" />
    <div className="flex gap-2 text-xs">
      {['Raw materials', 'Finished', 'Packaging'].map((t, i) => (
        <button key={t} className={`min-h-11 rounded-full px-4 ${i === 0 ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>
      ))}
    </div>
    <List>
      {items.map(i => (
        <button key={i.name} className="flex min-h-11 w-full items-center justify-between border-t border-line py-3 text-left first:border-0">
          <span className="text-sm">{i.name}</span>
          <span className="flex items-center gap-1 text-sm">
            <span className={i.low ? 'font-medium text-warn' : 'text-muted'}>{i.qty}</span><ChevronRight size={16} className="text-muted" />
          </span>
        </button>
      ))}
    </List>
    <div className="grid grid-cols-2 gap-3"><button className="rounded-2xl bg-brand-soft p-3 text-sm font-medium text-brand">Receive stock</button><button className="rounded-2xl bg-brand-soft p-3 text-sm font-medium text-brand">Products</button></div>
  </>)
}

export function MakeBody() {
  const rows = [['Soy wax', '94.5 g'], ['Paraffin wax', '40.5 g'], ['Fragrance oil', '15 g']]
  return (<>
    <Card>
      <div className="flex items-center gap-2 text-sm text-muted"><Flame size={16} /> Recipe</div>
      <div className="mt-1 font-medium">Standard candle, 150 g</div>
      <div className="mt-3 flex items-center justify-between rounded-xl bg-canvas px-4 py-3">
        <span className="text-sm text-muted">Candles to make</span><span className="text-2xl font-semibold">10</span>
      </div>
    </Card>
    <Card>
      <div className="mb-1 text-sm font-medium">Will be used</div>
      {rows.map(([n, q]) => (
        <div key={n} className="flex justify-between border-t border-line py-2 text-sm first:border-0"><span>{n}</span><span className="text-muted">{q} each</span></div>
      ))}
      <div className="mt-2 text-sm text-muted">Totals and cost per candle appear once you enter material prices.</div>
    </Card>
    <button className="w-full rounded-2xl bg-brand py-4 font-medium text-on-brand">Log batch</button>
    <button className="w-full rounded-2xl border border-line bg-card py-4 text-sm">Try 40 candles (short on stock)</button>
  </>)
}

export function SellBody() {
  return (<>
    <Card>
      <div className="text-sm text-muted">Customer</div>
      <div className="mt-1 flex items-center justify-between font-medium">Choose customer <ChevronRight size={16} className="text-muted" /></div>
    </Card>
    <Card>
      <div className="mb-2 text-sm font-medium">Items</div>
      <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-4 text-sm text-muted"><Plus size={16} /> Add product</button>
    </Card>
    <Card>
      {[['Taxable value', '₹0.00'], ['CGST / SGST or IGST', '₹0.00'], ['Total', '₹0.00']].map(([k, v], i) => (
        <div key={k} className={`flex justify-between py-1 text-sm ${i === 2 ? 'border-t border-line pt-2 font-semibold' : 'text-muted'}`}><span>{k}</span><span>{v}</span></div>
      ))}
      <div className="mt-2 text-sm text-muted">Gujarat buyer: CGST + SGST. Other state: IGST.</div>
    </Card>
    <button className="w-full rounded-2xl bg-brand py-4 font-medium text-on-brand">Generate invoice</button>
    <button className="w-full rounded-xl border border-line bg-card py-3 text-sm">Offline sale at a stall or store</button>
  </>)
}
