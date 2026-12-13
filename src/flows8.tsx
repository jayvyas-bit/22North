import type { ReactNode } from 'react'
import { List } from './screens'
import { Btn, Field, Banner, Row, Empty, F } from './flows'
import { ChevronRight, HandCoins, Info, AlertTriangle } from 'lucide-react'

/* Who owes whom: money customers and channels owe the business, and bills the business owes suppliers. Nothing is pre-filled. */

const Seg = ({ items, on = 0 }: { items: string[]; on?: number }) => (
  <div className="flex flex-wrap gap-2">
    {items.map((t, i) => <button key={t} className={`min-h-11 rounded-full px-4 text-sm ${i === on ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>)}
  </div>
)
const Label = ({ children }: { children: ReactNode }) => <div className="mb-2 text-sm text-muted">{children}</div>

export const OwedEmpty = () => (
  <F tab="more" title="Money owed" nav={false}>
    <Empty icon={<HandCoins size={28} />} title="Nothing owed yet" text="Unpaid invoices, marketplace payouts and supplier bills show up here once you record them." cta="Record a payment" />
  </F>
)

export const OwedOverview = () => (
  <F tab="more" title="Money owed" nav={false}>
    <div className="flex gap-2 text-xs">
      {['Owed to us', 'We owe'].map((t, i) => (
        <button key={t} className={`min-h-11 rounded-full px-4 ${i === 0 ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>
      ))}
    </div>
    <div className="px-0.5">
      <div className="text-sm text-muted">Waiting to receive</div>
      <div className="text-2xl font-semibold">₹0</div>
    </div>
    <Banner tone="warn" icon={<AlertTriangle size={18} />}>Overdue items appear first, with how many days late.</Banner>
    <List>
      {['Customers and stores', 'Amazon payout', 'Blinkit payout', 'DMart payout'].map(c => (
        <button key={c} className="flex min-h-11 w-full items-center justify-between border-t border-line py-3 text-left first:border-0">
          <span className="text-sm">{c}</span>
          <span className="flex items-center gap-1 text-sm text-muted">₹0<ChevronRight size={16} /></span>
        </button>
      ))}
    </List>
    <Btn>Record a payment</Btn>
    <Btn kind="ghost">Bills we owe</Btn>
  </F>
)

export const BillsWeOwe = () => (
  <F tab="more" title="Bills we owe" nav={false}>
    <div className="flex gap-2 text-xs">
      {['Owed to us', 'We owe'].map((t, i) => (
        <button key={t} className={`min-h-11 rounded-full px-4 ${i === 1 ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>
      ))}
    </div>
    <div className="px-0.5">
      <div className="text-sm text-muted">To pay suppliers</div>
      <div className="text-2xl font-semibold">₹0</div>
    </div>
    <Banner tone="info" icon={<Info size={18} />}>Each supplier bill shows its due date. Pay within 180 days, or the tax credit on it may need to be reversed. Ask your CA.</Banner>
    <List>
      {['Wax supplier', 'Fragrance supplier', 'Incense manufacturer', 'Packaging printer'].map(c => (
        <button key={c} className="flex min-h-11 w-full items-center justify-between border-t border-line py-3 text-left first:border-0">
          <span className="text-sm">{c}</span>
          <span className="flex items-center gap-1 text-sm text-muted">₹0<ChevronRight size={16} /></span>
        </button>
      ))}
    </List>
    <Btn>Pay a bill</Btn>
  </F>
)

export const RecordPayment = () => (
  <F tab="more" title="Record a payment" nav={false}>
    <div><Label>This payment is</Label><Seg items={['Received from a customer', 'Paid to a supplier']} /></div>
    <Field label="From or to" kind="select" placeholder="Choose customer, channel or supplier" options={['Customer or store', 'Amazon', 'Blinkit', 'DMart', 'Supplier']} />
    <Field label="Which invoice or bill" kind="select" placeholder="Choose, or leave for a general payment" options={['Not linked to one', 'Choose from open items']} />
    <Field label="Amount" kind="money" />
    <Field label="Date" kind="date" />
    <Field label="How" kind="select" placeholder="Choose" options={['Bank transfer', 'UPI', 'Cash', 'Cheque', 'Marketplace payout']} />
    <Field label="Paid by" kind="select" placeholder="Choose" options={['Business account', 'Partner 1 (own pocket)', 'Partner 2 (own pocket)', 'Partner 3 (own pocket)', 'Partner 4 (own pocket)', 'Partner 5 (own pocket)']} hint="Only for payments to suppliers" />
    <Field label="Reference" hint="Bank or UPI reference, optional" />
    <Field label="Note" kind="note" />
    <Btn>Save payment</Btn>
  </F>
)

export const PartPaid = () => (
  <F tab="more" title="Invoice, part paid" nav={false}>
    <Row k="Invoice total" v="₹0" />
    <Row k="Received so far" v="₹0" />
    <Row k="Still owed" v="₹0" strong />
    <Banner tone="info" icon={<Info size={18} />}>A short payment keeps the invoice open. Record the rest later, or write off a small balance with a reason.</Banner>
    <Btn>Record a payment</Btn>
    <Btn kind="ghost">Write off the balance</Btn>
  </F>
)
