import type { ReactNode } from 'react'
import { List } from './screens'
import { Btn, Field, Banner, Row, F } from './flows'
import { ChevronRight, Info } from 'lucide-react'

/* Partners and capital: who put in what, who took out what, and how profit is shared. Nothing is pre-filled. */

const Seg = ({ items, on = 0 }: { items: string[]; on?: number }) => (
  <div className="flex flex-wrap gap-2">
    {items.map((t, i) => <button key={t} className={`min-h-11 rounded-full px-4 text-sm ${i === on ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>)}
  </div>
)
const Label = ({ children }: { children: ReactNode }) => <div className="mb-2 text-sm text-muted">{children}</div>
const PARTNERS = ['Partner 1', 'Partner 2', 'Partner 3', 'Partner 4', 'Partner 5']

export const PartnersCapital = () => (
  <F tab="more" title="Partners and capital" nav={false}>
    <div>
      <div className="text-sm text-muted">Total put into the business</div>
      <div className="text-3xl font-semibold">₹0</div>
      <div className="text-sm text-muted">Add each partner's money to see shares.</div>
    </div>
    <List>
      {PARTNERS.map(p => (
        <button key={p} className="flex min-h-11 w-full items-center justify-between border-t border-line py-3 text-left first:border-0">
          <span><span className="block text-sm font-medium">{p}</span><span className="block text-sm text-muted">Put in ₹0 · Taken out ₹0</span></span>
          <span className="flex items-center gap-1 text-sm text-muted">0% <ChevronRight size={16} /></span>
        </button>
      ))}
    </List>
    <Btn>Add money in or out</Btn>
    <Btn kind="ghost">How profit is shared</Btn>
  </F>
)

export const AddContribution = () => (
  <F tab="more" title="Add money in or out" nav={false}>
    <Field label="Partner" kind="select" placeholder="Choose partner" options={PARTNERS} />
    <div><Label>What happened</Label><Seg items={['Put money in', 'Paid a bill for the business', 'Stock or equipment', 'Took money out']} /></div>
    <Field label="Amount" kind="money" />
    <Field label="Date" kind="date" />
    <Field label="Paid through" kind="select" placeholder="Choose" options={['Bank transfer', 'UPI', 'Cash', 'Cheque', 'Other']} />
    <div><Label>Counts as</Label><Seg items={['Capital (owns a share)', 'Loan (to be repaid)']} /></div>
    <Field label="Note" kind="note" hint="What it was for, for example: first wax order, jars deposit" />
    <Btn>Save entry</Btn>
  </F>
)

export const PartnerLedger = () => (
  <F tab="more" title="Partner 1" nav={false}>
    <List><Row k="Put in" v="₹0" /><Row k="Loans to repay" v="₹0" /><Row k="Taken out" v="₹0" /><Row k="Share of capital" v="0%" strong /></List>
    <div className="text-sm font-medium">Entries</div>
    <div className="text-sm text-muted">Nothing yet. Money in and out will list here with date, how it was paid and the note.</div>
    <Btn>Add entry for Partner 1</Btn>
  </F>
)

export const ProfitSplit = () => (
  <F tab="more" title="How profit is shared" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>Used for reports only. You can change it any time, and past months keep the rule they used.</Banner>
    <div><Label>Split profit</Label><Seg items={['Equally', 'By money put in', 'Custom %']} /></div>
    <div className="grid grid-cols-2 gap-3">
      {PARTNERS.map(p => <Field key={p} label={p} kind="percent" />)}
    </div>
    <div><Label>Pay back first</Label><Seg items={['Loans, then split', 'Loans and capital, then split', 'Just split']} /></div>
    <Field label="Starts on" kind="date" hint="Earlier months keep the old rule" />
    <Btn>Save</Btn>
  </F>
)
