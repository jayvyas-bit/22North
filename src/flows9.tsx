import type { ReactNode } from 'react'
import { List } from './screens'
import { Btn, Field, Banner, Row, Empty, F } from './flows'
import { ChevronRight, Undo2, Info, AlertTriangle } from 'lucide-react'

/* Returns and cash on delivery. Reasons and conditions are editable lists. Nothing is pre-filled. */

const Seg = ({ items, on = 0 }: { items: string[]; on?: number }) => (
  <div className="flex flex-wrap gap-2">
    {items.map((t, i) => <button key={t} className={`min-h-11 rounded-full px-4 text-sm ${i === on ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>)}
  </div>
)
const Label = ({ children }: { children: ReactNode }) => <div className="mb-2 text-sm text-muted">{children}</div>

export const ReturnsEmpty = () => (
  <F tab="more" title="Returns" nav={false}>
    <Empty icon={<Undo2 size={28} />} title="No returns yet" text="When a parcel comes back or a customer returns an item, record it here so stock and money stay right." cta="Record a return" />
  </F>
)

export const ReturnsList = () => (
  <F tab="more" title="Returns" nav={false}>
    <div className="flex gap-2 text-xs">
      {['On the way back', 'Checked', 'All'].map((t, i) => (
        <button key={t} className={`min-h-11 rounded-full px-4 ${i === 0 ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>
      ))}
    </div>
    <List>
      {['Returned by customer', 'Not delivered (RTO)', 'Refused at the door'].map(c => (
        <button key={c} className="flex min-h-11 w-full items-center justify-between border-t border-line py-3 text-left first:border-0">
          <span className="text-sm">{c}</span>
          <span className="flex items-center gap-1 text-sm text-muted">0<ChevronRight size={16} /></span>
        </button>
      ))}
    </List>
    <Btn>Record a return</Btn>
    <Btn kind="ghost">Cash on delivery</Btn>
  </F>
)

export const RecordReturn = () => (
  <F tab="more" title="Record a return" nav={false}>
    <Field label="Which order" kind="select" placeholder="Choose order" options={['Choose from sent orders']} />
    <div><Label>What happened</Label><Seg items={['Customer returned it', 'Courier brought it back', 'Refused at the door']} /></div>
    <Field label="Product" kind="select" placeholder="Choose product" options={['Standard candle', 'Sandal incense', 'Table décor']} />
    <Field label="Quantity" kind="number" />
    <Field label="Reason" kind="select" placeholder="Choose" options={['Damaged', 'Wrong item', 'Changed mind', 'Address problem', 'Other']} hint="You can edit this list" />
    <div><Label>Condition when it came back</Label><Seg items={['Good, can sell again', 'Damaged, cannot sell']} /></div>
    <Field label="Return shipping cost" kind="money" hint="Counts as a cost" />
    <Field label="Refund to customer" kind="money" />
    <Banner tone="info" icon={<Info size={18} />}>Good items go back into stock. Damaged items are written off at cost. A credit note is made for the tax.</Banner>
    <Btn>Save return</Btn>
  </F>
)

export const CodTracker = () => (
  <F tab="more" title="Cash on delivery" nav={false}>
    <div className="px-0.5">
      <div className="text-sm text-muted">Cash collected by the courier, not yet paid to us</div>
      <div className="text-2xl font-semibold">₹0</div>
    </div>
    <Banner tone="warn" icon={<AlertTriangle size={18} />}>COD parcels can be refused at the door. The courier fee is still charged when a parcel comes back.</Banner>
    <List>
      {['Collected, awaiting payout', 'Out for delivery', 'Refused or returned'].map(c => (
        <button key={c} className="flex min-h-11 w-full items-center justify-between border-t border-line py-3 text-left first:border-0">
          <span className="text-sm">{c}</span>
          <span className="flex items-center gap-1 text-sm text-muted">₹0<ChevronRight size={16} /></span>
        </button>
      ))}
    </List>
    <Btn>Record a courier payout</Btn>
  </F>
)

export const CourierPayout = () => (
  <F tab="more" title="Courier payout" nav={false}>
    <Field label="Courier" kind="select" placeholder="Choose courier" options={['Courier 1', 'Courier 2', 'Add a courier']} />
    <Field label="Date received" kind="date" />
    <Field label="Amount received" kind="money" />
    <Field label="COD fee kept by courier" kind="money" />
    <Row k="Expected from these parcels" v="₹0" />
    <Row k="Difference" v="₹0" strong />
    <Field label="Reference" hint="Bank or UPI reference, optional" />
    <Btn>Save payout</Btn>
  </F>
)
