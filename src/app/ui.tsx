import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { NotificationBell } from './alerts'
import { Home, Boxes, Wallet, Receipt, Menu, Flame, ArrowLeft, ChevronDown, ChevronRight, Plus, Pencil, Check, AlertTriangle, Info } from 'lucide-react'

/* ---------- hash router ---------- */
export const useRoute = () => {
  const read = () => (location.hash.replace(/^#/, '') || '/')
  const [path, setPath] = useState(read)
  useEffect(() => { const f = () => { const apply = () => { flushSync(() => setPath(read())); window.scrollTo(0, 0) }; const d = document as Document & { startViewTransition?: (cb: () => void) => unknown }; if (d.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(apply); else apply() }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return path
}
export const go = (path: string) => { location.hash = path }
export const back = (fallback = '/') => { if (history.length > 1) history.back(); else go(fallback) }

/* ---------- shell ---------- */
const tabs = [
  { to: '/', label: 'Home', icon: Home, match: (p: string) => p === '/' },
  { to: '/sell', label: 'Sell', icon: Receipt, match: (p: string) => p.startsWith('/sell') && p !== '/sell/channels' },
  { to: '/stock', label: 'Stock', icon: Boxes, match: (p: string) => ['/stock', '/item', '/products', '/make'].some(x => p.startsWith(x)) },
  { to: '/money', label: 'Money', icon: Wallet, match: (p: string) => ['/money', '/costs', '/bills', '/owed', '/report', '/partners'].some(x => p.startsWith(x)) },
  { to: '/more', label: 'More', icon: Menu, match: (p: string) => p === '/more' || p.startsWith('/more/') || p.startsWith('/places') || p === '/sell/channels' },
]
const CtaCtx = createContext<{ slot: HTMLElement | null; setHas: (v: boolean) => void }>({ slot: null, setHas: () => {} })
export function Shell({ title, path, sub = false, children, action, onBack }: { title: string; path: string; sub?: boolean; children: ReactNode; action?: ReactNode; onBack?: () => void }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null); const [has, setHas] = useState(false)
  return (
    <CtaCtx.Provider value={{ slot, setHas }}>
    <div className="min-h-dvh bg-canvas text-ink md:flex">
      <aside className="print:hidden hidden w-56 shrink-0 flex-col gap-1 border-r border-line p-4 md:flex">
        <div className="mb-4 flex items-center gap-2 px-2"><div aria-hidden className="grid size-9 place-items-center rounded-xl bg-brand text-on-brand"><Flame size={18} /></div><span className="font-semibold">Brand ops</span></div>
        {tabs.map(t => (
          <button key={t.to} onClick={() => go(t.to)} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ${t.match(path) ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:text-ink'}`}><t.icon size={18} />{t.label}</button>
        ))}
      </aside>
      <div className={`mx-auto w-full max-w-xl flex-1 ${has ? 'pb-44 md:pb-44' : 'pb-24 md:pb-10'}`}>
        <header style={{ viewTransitionName: 'vt-header' }} className="print:hidden sticky top-0 z-10 mb-3 flex h-16 items-center gap-2 border-b border-line bg-card px-4">
          {sub ? <button aria-label="Back" onClick={() => onBack ? onBack() : back()} className="-ml-1 grid size-10 place-items-center rounded-full border border-line bg-card"><ArrowLeft size={20} /></button>
            : <div aria-hidden className="grid size-9 place-items-center rounded-xl bg-brand text-on-brand md:hidden"><Flame size={18} /></div>}
          <h1 className="flex-1 truncate text-xl font-semibold tracking-tight">{title}</h1>{action}<NotificationBell />
        </header>
        <main className="space-y-4 px-4 pt-1">{children}</main>
      </div>
      <div ref={setSlot} className={`print:hidden fixed inset-x-0 bottom-0 z-20 mx-auto max-w-xl md:left-56 border-t border-line bg-card px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md ${has ? '' : 'hidden'}`} />
      {!has && <nav style={{ viewTransitionName: 'vt-nav' }} className={`print:hidden fixed inset-x-4 bottom-4 z-10 mx-auto flex max-w-sm rounded-full bg-card/95 p-1.5 pb-1.5 ring-1 ring-line backdrop-blur-md md:hidden`}>
        {tabs.map(t => {
          const on = t.match(path)
          return <button key={t.to} onClick={() => go(t.to)} aria-current={on ? 'page' : undefined} className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] ${on ? 'bg-brand font-medium text-on-brand' : 'text-muted'}`}><t.icon size={20} />{t.label}</button>
        })}
      </nav>}
    </div>
    </CtaCtx.Provider>
  )
}

/* ---------- building blocks ---------- */
export const Button = ({ children, onClick, kind = 'primary', type = 'button', disabled }: { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'ghost' | 'danger'; type?: 'button' | 'submit'; disabled?: boolean }) => (
  <button type={type} disabled={disabled} onClick={onClick} className={`w-full min-h-12 font-medium transition-transform active:scale-[.98] disabled:opacity-40 ${kind === 'primary' ? 'rounded-full bg-brand py-3 text-on-brand' : kind === 'danger' ? 'rounded-full border border-bad py-2.5 text-bad' : 'rounded-full border border-line bg-card py-2.5 text-ink'}`}>{children}</button>
)
export const Banner = ({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'bad'; children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null)
  // An error must never sit unseen below the fold: bring it into view.
  useEffect(() => { if (tone === 'bad') ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [tone, children])
  return (
    <div ref={ref} role={tone === 'bad' ? 'alert' : undefined} className={`flex gap-3 rounded-2xl p-4 text-sm ${tone === 'warn' ? 'bg-warn-soft text-warn' : tone === 'bad' ? 'bg-bad-soft text-bad' : 'bg-brand-soft text-ink'}`}>
      <span className="mt-0.5 shrink-0">{tone === 'info' ? <Info size={18} /> : <AlertTriangle size={18} />}</span><div>{children}</div>
    </div>
  )
}
export const Section = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="space-y-2">{title && <h2 className="px-1 text-sm font-semibold tracking-tight text-ink">{title}</h2>}{children}</section>
)
export const List = ({ children }: { children: ReactNode }) => <div className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card px-4">{children}</div>
export const RowLink = ({ title, sub, meta, right, onClick, icon }: { title: string; sub?: string; meta?: string; right?: ReactNode; onClick?: () => void; icon?: ReactNode }) => (
  <button onClick={onClick} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
    {icon && <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">{icon}</span>}
    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{title}</span>{sub && <span className="block truncate text-sm text-muted">{sub}</span>}{meta && <span className="block truncate text-xs text-muted">{meta}</span>}</span>
    {right && <span className="text-sm">{right}</span>}{onClick && <ChevronRight size={16} className="shrink-0 text-muted" />}
  </button>
)
export const Empty = ({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
    <div className="grid size-14 place-items-center rounded-full bg-brand-soft text-brand">{icon}</div>
    <div className="text-lg font-semibold">{title}</div><p className="max-w-xs text-sm text-muted">{text}</p>{children && <div className="w-full max-w-xs pt-2">{children}</div>}
  </div>
)
export const Stat = ({ label, value, tone, onClick }: { label: string; value: string; tone?: string; onClick?: () => void }) => {
  const body = <><div className="text-[13px] text-muted">{label}</div><div className={`mt-0.5 text-xl font-semibold tracking-tight ${tone ?? ''}`}>{value}</div></>
  const cls = 'min-h-11 rounded-3xl border border-line bg-card px-4 py-3 text-left'
  return onClick ? <button type="button" onClick={onClick} className={cls + ' transition-transform active:scale-[.98]'}>{body}</button> : <div className={cls}>{body}</div>
}

/* ---------- form fields (controlled) ---------- */
const box = 'w-full rounded-2xl border border-line bg-card px-4 py-3 text-base text-ink placeholder:text-muted'
type Common = { label: string; hint?: string; error?: string; hideLabel?: boolean }
const Wrap = ({ label, hint, error, hideLabel, children }: Common & { children: ReactNode }) => (
  <label className="block"><span className={hideLabel ? 'sr-only' : 'mb-1 block px-1 text-[13px] font-medium text-muted'}>{label}</span>{children}
    {error ? <span role="alert" className="mt-1 block text-sm text-bad">{error}</span> : hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}</label>
)
export const TextField = (p: Common & { value: string; onChange: (v: string) => void; placeholder?: string; type?: 'text' | 'email' | 'tel' | 'date'; note?: boolean }) => (
  <Wrap {...p}>{p.note
    ? <textarea rows={3} className={box} value={p.value} placeholder={p.placeholder} onChange={e => p.onChange(e.target.value)} />
    : <input className={box} type={p.type ?? 'text'} value={p.value} placeholder={p.placeholder} onChange={e => p.onChange(e.target.value)} />}</Wrap>
)
export const NumberField = (p: Common & { value: string; onChange: (v: string) => void; prefix?: string; suffix?: string; placeholder?: string }) => (
  <Wrap {...p}>
    <div className="relative">
      {p.prefix && <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-muted">{p.prefix}</span>}
      <input className={`${box} ${p.prefix ? 'pl-9' : ''} ${p.suffix ? 'pr-14' : ''}`} inputMode="decimal" value={p.value} placeholder={p.placeholder ?? '0'} onChange={e => p.onChange(e.target.value.replace(/[^0-9.]/g, ''))} />
      {p.suffix && <span className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-muted">{p.suffix}</span>}
    </div>
  </Wrap>
)
/* Few choices show as chips, one choice is picked for you, many open a bottom sheet. */
export function SelectField(p: Common & { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder?: string; sheet?: boolean }) {
  const [open, setOpen] = useState(false)
  const only = p.options.length === 1 ? p.options[0].value : ''
  useEffect(() => { if (only && p.value !== only) p.onChange(only) }, [only, p.value]) // eslint-disable-line react-hooks/exhaustive-deps
  const short = p.options.every(o => o.label.length <= 14) && p.options.reduce((a, o) => a + o.label.length, 0) <= 44
  if (!p.sheet && p.options.length <= 5 && short) {
    return <Wrap {...p}><div role="radiogroup" aria-label={p.label} className="flex flex-wrap gap-2">
      {p.options.map(o => <button key={o.value} type="button" role="radio" aria-checked={p.value === o.value} onClick={() => p.onChange(o.value)} className={`min-h-11 rounded-full px-4 text-sm ${p.value === o.value ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{o.label}</button>)}
      {p.options.length === 0 && <span className="text-sm text-muted">Nothing to choose yet.</span>}
    </div></Wrap>
  }
  const cur = p.options.find(o => o.value === p.value)
  return (
    <Wrap {...p}>
      <button type="button" onClick={() => setOpen(true)} className={`${box} relative text-left ${cur ? 'text-ink' : 'text-muted'}`}>{cur?.label ?? p.placeholder ?? 'Choose'}
        <ChevronDown size={16} className="absolute top-1/2 right-4 -translate-y-1/2 text-muted" /></button>
      {open && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40" onClick={() => setOpen(false)}>
          <div role="listbox" aria-label={p.label} onClick={e => e.stopPropagation()} className="max-h-[70dvh] w-full max-w-[390px] overflow-y-auto rounded-t-3xl bg-canvas p-2 pb-6">
            <div className="px-4 py-3 text-sm text-muted">{p.label}</div>
            {p.options.map(o => <button key={o.value} type="button" role="option" aria-selected={o.value === p.value} onClick={() => { p.onChange(o.value); setOpen(false) }}
              className={`flex min-h-12 w-full items-center rounded-xl px-4 text-left ${o.value === p.value ? 'bg-brand-soft text-brand font-medium' : 'text-ink'}`}>{o.label}</button>)}
          </div>
        </div>
      )}
    </Wrap>
  )
}
/* Two or three short choices sit in one segmented bar, a handful become wrapping pills, and long lists become tappable rows. */
export const Chips = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) => {
  const longest = Math.max(...options.map(o => o.label.length))
  const segmented = (options.length <= 3 && longest <= 12) || (options.length === 2 && longest <= 28)
  const pills = !segmented && options.length <= 10 && longest <= 22
  return (
    <div>{label && <div className="mb-2 px-1 text-[13px] font-medium text-muted">{label}</div>}
      {segmented
        ? <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-2xl border border-line bg-card p-1">
            {options.map(o => <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={`min-h-11 flex-1 rounded-xl px-2 text-sm font-medium leading-tight ${value === o.value ? 'bg-ink text-canvas' : 'text-muted'}`}>{o.label}</button>)}
          </div>
        : pills
        ? <div role="radiogroup" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {options.map(o => <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-medium ${value === o.value ? 'border-brand bg-brand text-on-brand' : 'border-line bg-card text-ink'}`}>{o.label}</button>)}
          </div>
        : <div role="radiogroup" aria-label={label} className="overflow-hidden rounded-2xl border border-line bg-card">
            {options.map((o, i) => {
              const on = value === o.value
              return <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.value)} className={`flex min-h-14 w-full items-center gap-3 px-4 text-left ${i ? 'border-t border-line' : ''} ${on ? 'bg-brand-soft' : ''}`}>
                <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${on ? 'bg-brand text-on-brand' : 'bg-canvas text-muted'}`}>{o.label.trim().charAt(0).toUpperCase()}</span>
                <span className={`flex-1 truncate ${on ? 'font-medium text-ink' : 'text-ink'}`}>{o.label}</span>
                <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full border ${on ? 'border-brand bg-brand text-on-brand' : 'border-line'}`}>{on && <Check size={12} strokeWidth={3} />}</span>
              </button>
            })}
          </div>}
    </div>
  )
}

/* ---------- toast ---------- */
let toastSet: ((m: string) => void) | null = null
export const toast = (m: string) => toastSet?.(m)
type Ask = { title: string; text: string; ok: string; danger?: boolean; done: (v: boolean) => void }
let askSet: ((a: Ask) => void) | null = null
/** In-app confirmation sheet, used instead of the browser's own pop-up. Resolves true when confirmed. */
export const ask = (o: { title: string; text: string; ok?: string; danger?: boolean }) => new Promise<boolean>(res => { if (!askSet) return res(window.confirm(o.text)); askSet({ title: o.title, text: o.text, ok: o.ok ?? 'Confirm', danger: o.danger, done: res }) })
function AskHost() {
  const [a, setA] = useState<Ask | null>(null)
  useEffect(() => { askSet = setA; return () => { askSet = null } }, [])
  useEffect(() => { if (!a) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  const close = (v: boolean) => { a?.done(v); setA(null) }
  if (!a) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 p-4 md:items-center" onClick={() => close(false)}>
      <div role="alertdialog" aria-modal="true" aria-label={a.title} onClick={e => e.stopPropagation()} className="w-full max-w-sm space-y-4 rounded-3xl border border-line bg-card p-5">
        <div><h2 className="text-lg font-semibold">{a.title}</h2><p className="mt-1 text-sm text-muted">{a.text}</p></div>
        <div className="grid grid-cols-2 gap-2">
          <Button kind="ghost" onClick={() => close(false)}>Cancel</Button>
          <Button kind={a.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{a.ok}</Button>
        </div>
      </div>
    </div>
  )
}
export function Toaster() {
  const [m, setM] = useState('')
  useEffect(() => { toastSet = (t: string) => { setM(t); setTimeout(() => setM(''), 2200) }; return () => { toastSet = null } }, [])
  return <>{m && <div role="status" className="toast-in fixed bottom-24 left-1/2 z-20 rounded-full bg-ink px-4 py-2 text-sm text-canvas md:bottom-8">{m}</div>}<AskHost /></>
}
export const num = (s: string) => (s === '' || isNaN(+s) ? NaN : +s)

/** Shows the first few rows of a long list with a toggle for the rest. */
export function Fold({ items, n = 4, label = 'Show all' }: { items: ReactNode[]; n?: number; label?: string }) {
  const [shown, setShown] = useState(n)
  const more = items.length - shown
  return <>{items.slice(0, shown)}{more > 0 && <button type="button" onClick={() => setShown(shown + Math.max(25, n))} className="min-h-11 w-full text-center text-sm font-medium text-brand">{shown === n && items.length <= 25 + n ? `${label} (${items.length})` : `Show ${Math.min(more, 25)} more of ${more}`}</button>}{shown > n && more <= 0 && <button type="button" onClick={() => setShown(n)} className="min-h-11 w-full text-center text-sm font-medium text-brand">Show less</button>}</>
}

/** The one main action of a form: pinned to the bottom of the screen, in the same place on every form. */
export function Save({ children, onClick, disabled, kind = 'primary', above }: { children: ReactNode; onClick?: () => void; disabled?: boolean; kind?: 'primary' | 'danger'; above?: ReactNode }) {
  const { slot, setHas } = useContext(CtaCtx)
  useEffect(() => { setHas(true); return () => setHas(false) }, [setHas])
  return slot ? createPortal(<>{above}<Button kind={kind} onClick={onClick} disabled={disabled}>{children}</Button></>, slot) : null
}
/** Header action for list screens: the add button sits at the top, so it never drifts down as the list grows. */
/* Icon-only round action for the header; the label is for screen readers. */
export const HeaderBtn = ({ children, onClick }: { children: string; onClick: () => void }) => (
  <button type="button" aria-label={children === 'Edit' ? 'Edit' : 'Add ' + (children === 'Add' ? '' : children.toLowerCase())} onClick={onClick} className="grid size-10 place-items-center rounded-full bg-brand text-on-brand">{children === 'Edit' ? <Pencil size={17} /> : <Plus size={19} />}</button>
)
