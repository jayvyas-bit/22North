import type { ReactNode } from 'react'
import { List } from './screens'
import { Btn, Field, Banner, Row, Empty, F } from './flows'
import { ChevronRight, Wallet, Info } from 'lucide-react'

/* Running costs: rent, courier, ads, packaging, fees. Categories are user-defined. Nothing is pre-filled. */

const Seg = ({ items, on = 0 }: { items: string[]; on?: number }) => (
  <div className="flex flex-wrap gap-2">
    {items.map((t, i) => <button key={t} className={`min-h-11 rounded-full px-4 text-sm ${i === on ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>)}
  </div>
)
const Label = ({ children }: { children: ReactNode }) => <div className="mb-2 text-sm text-muted">{children}</div>
const PARTNERS = ['Business account', 'Partner 1 (own pocket)', 'Partner 2 (own pocket)', 'Partner 3 (own pocket)', 'Partner 4 (own pocket)', 'Partner 5 (own pocket)']

export const ExpensesEmpty = () => (
  <F tab="more" title="Running costs" nav={false}>
    <Empty icon={<Wallet size={28} />} title="No costs recorded yet" text="Add courier, ads, rent, packaging or any other spend so profit is not overstated." cta="Add a cost" />
  </F>
)

export const ExpensesList = () => (
  <F tab="more" title="Running costs" nav={false}>
    <div className="flex gap-2 text-xs">
      {['This month', 'Last month', 'All'].map((t, i) => (
        <button key={t} className={`min-h-11 rounded-full px-4 ${i === 0 ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>
      ))}
    </div>
    <div className="px-0.5">
      <div className="text-sm text-muted">Spent this month</div>
      <div className="text-2xl font-semibold">₹0</div>
    </div>
    <List>
      {['Courier', 'Advertising', 'Packaging', 'Stall fees', 'Other'].map(c => (
        <button key={c} className="flex min-h-11 w-full items-center justify-between border-t border-line py-3 text-left first:border-0">
          <span className="text-sm">{c}</span>
          <span className="flex items-center gap-1 text-sm text-muted">₹0<ChevronRight size={16} /></span>
        </button>
      ))}
    </List>
    <Btn>Add a cost</Btn>
    <Btn kind="ghost">Edit categories</Btn>
    <Btn kind="ghost">Share costs across products</Btn>
  </F>
)

export const AddExpense = () => (
  <F tab="more" title="Add a cost" nav={false}>
    <Field label="What for" kind="select" placeholder="Choose category" options={['Courier', 'Advertising', 'Packaging', 'Stall fees', 'Rent', 'Software', 'Other']} hint="You can add your own categories" />
    <Field label="Amount" kind="money" />
    <Field label="GST on the bill" kind="select" placeholder="Choose rate" options={['No GST', '5%', '12%', '18%', '28%']} hint="Lets your CA claim the credit when allowed" />
    <Field label="Date" kind="date" />
    <Field label="Paid by" kind="select" placeholder="Choose" options={PARTNERS} hint="A partner's own pocket adds to what they put in" />
    <div><Label>Applies to</Label><Seg items={['The whole business', 'One product', 'One sales channel']} /></div>
    <Field label="Vendor" />
    <Field label="Note" kind="note" />
    <Btn>Save cost</Btn>
  </F>
)

export const RepeatingCosts = () => (
  <F tab="more" title="Repeating costs" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>Costs that come every month, such as rent or software. The app adds them for you on the due date.</Banner>
    <Field label="Name" />
    <Field label="Amount" kind="money" />
    <Field label="Repeats" kind="select" value="Every month" options={['Every week', 'Every month', 'Every 3 months', 'Every year']} />
    <Field label="Starts on" kind="date" />
    <Field label="Paid by" kind="select" placeholder="Choose" options={PARTNERS} />
    <Btn>Save repeating cost</Btn>
  </F>
)

export const CostPerProduct = () => (
  <F tab="more" title="Share costs across products" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>Pick how shared costs such as rent are spread over products. This is a setting, not a rule.</Banner>
    <div><Label>Spread by</Label><Seg items={['Units sold', 'Sales value', 'Do not spread']} /></div>
    <Row k="Shared costs this month" v="₹0" />
    <Row k="Profit before shared costs" v="₹0" />
    <Row k="Profit after shared costs" v="₹0" strong />
    <Btn>Save</Btn>
  </F>
)
