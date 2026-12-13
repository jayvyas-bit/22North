import { useEffect, useState } from 'react'
import { Bell, AlertTriangle, Wallet, Receipt, Repeat, X, FileWarning, Truck } from 'lucide-react'
import { useStore, stockOf, balanceOf, isBill, repeatsDue, restockBlocked, orderShort, creditAtRisk, gstPosition, inr, fmtQty, todayISO } from './store'
import { go } from './ui'

type Alert = { id: string; tone: 'bad' | 'warn'; icon: typeof Bell; title: string; sub: string; to: string }
const day = (d: string) => Math.floor((new Date(todayISO()).getTime() - new Date(d).getTime()) / 86400000)
const SEEN = 'brand-app-seen'
const readSeen = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN) ?? '[]') } catch { return [] } }

/** Things that need attention, worked out from the data: no extra setup, nothing to switch on. */
export function useAlerts(): Alert[] {
  const s = useStore(); const out: Alert[] = []
  s.expenses.filter(isBill).forEach(b => { const left = -day(b.dueOn!); if (left <= 3) out.push({ id: 'bill:' + b.id, tone: left < 0 ? 'bad' : 'warn', icon: Wallet, title: `${b.category}${b.vendor ? ' · ' + b.vendor : ''}: ${inr(b.amount)}`, sub: left < 0 ? `Bill ${-left} days late` : left === 0 ? 'Bill due today' : `Bill due in ${left} days`, to: '/bills/pay/' + b.id }) })
  s.invoices.filter(i => !i.cancelled && balanceOf(s, i) > 0 && day(i.date) >= 7).forEach(i => out.push({ id: 'inv:' + i.id, tone: day(i.date) >= 30 ? 'bad' : 'warn', icon: Receipt, title: `${i.number}: ${inr(balanceOf(s, i))} not received`, sub: `${s.customers.find(c => c.id === i.customerId)?.name ?? ''} · ${day(i.date)} days old`, to: '/owed/pay/' + i.id }))
  s.items.filter(i => !i.archived && i.reorder != null && stockOf(s, i.id) <= i.reorder).forEach(i => out.push({ id: `low:${i.id}:${stockOf(s, i.id)}`, tone: 'warn', icon: AlertTriangle, title: `${i.name} is running low`, sub: `${fmtQty(stockOf(s, i.id))} ${i.unit} left`, to: '/item/' + i.id }))
  const due = repeatsDue(s); if (due.length) out.push({ id: 'rep:' + due.length, tone: 'warn', icon: Repeat, title: `${due.length} repeating ${due.length === 1 ? 'expense' : 'expenses'} due`, sub: [...new Set(due.map(d => d.template.category))].join(', '), to: '/costs' })
  restockBlocked(s).forEach(x => out.push({ id: `blocked:${x.product.id}:${x.can}`, tone: 'bad', icon: AlertTriangle, title: `${x.product.name} is low and cannot be made`, sub: `${x.short.slice(0, 2).join(' and ')} ${x.short.length > 1 ? 'are' : 'is'} too low (enough for ${fmtQty(x.can)})`, to: '/products/' + x.product.id }))
  creditAtRisk(s).forEach(x => out.push({ id: 'risk:' + x.e.id, tone: x.days >= 175 ? 'bad' : 'warn', icon: FileWarning, title: `Pay ${x.e.vendor || x.e.category} to keep ${inr(x.tax)} GST credit`, sub: `Unpaid ${x.days} days. Credit is lost after 180`, to: '/bills/pay/' + x.e.id }))
  s.orders.filter(o => !o.done).forEach(o => { const short = orderShort(s, o); const left = o.due ? -day(o.due) : 99; if (left <= 2 || short.length) out.push({ id: 'ord:' + o.id + ':' + short.length, tone: left < 0 || (left <= 2 && short.length) ? 'bad' : 'warn', icon: Truck, title: `Order for ${s.customers.find(c => c.id === o.customerId)?.name ?? 'customer'}${o.due ? (left < 0 ? ' is late' : left === 0 ? ' is due today' : left <= 2 ? ` is due in ${left} days` : '') : ''}`, sub: short.length ? `Not enough ${short.map(x => x.name).join(', ')} in stock` : 'Ready to invoice', to: '/sell/orders' }) })
  const ym = todayISO().slice(0, 7), prev = new Date(new Date(ym + '-01').getTime() - 86400000).toISOString().slice(0, 7)
  const miss = [ym, prev].flatMap(m => gstPosition(s, m).noGstin); if (miss.length) out.push({ id: 'gstin:' + miss.length, tone: 'warn', icon: FileWarning, title: `${miss.length} ${miss.length === 1 ? 'bill has' : 'bills have'} no supplier GSTIN`, sub: 'That GST credit may be refused', to: '/report/gst' })
  return out.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'bad' ? -1 : 1))
}

export function NotificationBell() {
  const alerts = useAlerts(); const [open, setOpen] = useState(false); const [seen, setSeen] = useState<string[]>(readSeen)
  const fresh = alerts.filter(a => !seen.includes(a.id)).length
  const show = () => { setOpen(true); const ids = alerts.map(a => a.id); try { localStorage.setItem(SEEN, JSON.stringify(ids)) } catch { /* private mode */ } setSeen(ids) }
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [open])
  return (
    <>
      <button type="button" aria-label={fresh ? `Notifications, ${fresh} new` : 'Notifications'} onClick={show} className="relative grid size-10 place-items-center rounded-full border border-line bg-card">
        <Bell size={18} />{fresh > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-bad px-1 text-[10px] font-semibold leading-4 text-white">{fresh}</span>}
      </button>
      {open && <div className="fixed inset-0 z-30 flex flex-col bg-ink/30" onClick={() => setOpen(false)}>
        <div role="dialog" aria-label="Notifications" onClick={e => e.stopPropagation()} className="mx-auto mt-16 w-full max-w-xl rounded-b-3xl border-b border-line bg-card px-4 pb-4">
          <div className="flex items-center justify-between py-3"><h2 className="font-semibold">Notifications</h2><button aria-label="Close" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full border border-line"><X size={16} /></button></div>
          {alerts.length === 0 ? <p className="py-8 text-center text-sm text-muted">You are all caught up.</p>
            : <div className="max-h-[60dvh] divide-y divide-line overflow-y-auto">{alerts.map(a => (
              <button key={a.id} onClick={() => { setOpen(false); go(a.to) }} className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left">
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${a.tone === 'bad' ? 'bg-bad-soft text-bad' : 'bg-warn-soft text-warn'}`}><a.icon size={16} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{a.title}</span><span className="block truncate text-sm text-muted">{a.sub}</span></span>
              </button>))}</div>}
        </div>
      </div>}
    </>
  )
}
