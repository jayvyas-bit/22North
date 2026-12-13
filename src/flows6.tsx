import type { ReactNode } from 'react'
import { List } from './screens'
import { Btn, Field, Banner, Row, F, UNITS, STATES } from './flows'
import { ChevronRight, MapPin, Info, AlertTriangle } from 'lucide-react'

/* Partners live in different cities, so stock sits in several places and moves between them. Nothing is pre-filled. */

const Seg = ({ items, on = 0 }: { items: string[]; on?: number }) => (
  <div className="flex flex-wrap gap-2">
    {items.map((t, i) => <button key={t} className={`min-h-11 rounded-full px-4 text-sm ${i === on ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>)}
  </div>
)
const Label = ({ children }: { children: ReactNode }) => <div className="mb-2 text-sm text-muted">{children}</div>
const PLACES = ['Partner 1, city not set', 'Partner 2, city not set', 'Partner 3, city not set', 'Partner 4, city not set', 'Partner 5, city not set']

export const Places = () => (
  <F tab="stock" title="Places and who holds stock" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>Online orders and courier parcels ship from Gujarat. Other places hold stock only to sell offline in that city and state.</Banner>
    <List>
      {PLACES.map(p => (
        <button key={p} className="flex min-h-11 w-full items-center gap-3 border-t border-line py-3 text-left first:border-0">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><MapPin size={16} /></span>
          <span className="flex-1"><span className="block text-sm font-medium">{p}</span><span className="block text-sm text-muted">0 items held</span></span>
          <ChevronRight size={16} className="text-muted" />
        </button>
      ))}
    </List>
    <Btn>Add a place</Btn>
    <Btn kind="ghost">Move stock between places</Btn>
  </F>
)

export const AddPlace = () => (
  <F tab="stock" title="Add a place" nav={false}>
    <Field label="Name" hint="For example: Partner 2's home, Surat workshop, Mumbai pickup" />
    <Field label="Held by" kind="select" placeholder="Choose partner" options={['Partner 1', 'Partner 2', 'Partner 3', 'Partner 4', 'Partner 5', 'Nobody, a rented space']} />
    <Field label="City" />
    <Field label="State" kind="select" placeholder="Choose state" options={STATES} hint="Decides the tax on offline sales made here" />
    <Field label="Pincode" kind="number" hint="Used for courier prices" />
    <div><Label>What happens here</Label><Seg items={['Ships orders (main hub)', 'Offline selling', 'Making', 'Packing', 'Storing']} on={1} /></div>
    <Field label="Address" kind="note" />
    <Btn>Save place</Btn>
  </F>
)

export const MoveStock = () => (
  <F tab="stock" title="Move stock" nav={false}>
    <Field label="From" kind="select" placeholder="Choose place" options={PLACES} />
    <Field label="To" kind="select" placeholder="Choose place" options={PLACES} />
    <Field label="Item" kind="select" placeholder="Choose item" options={['Soy wax', 'Paraffin wax', 'Fragrance oil', 'Glass jar 150 g', 'Standard candle', 'Sandal incense']} />
    <div className="grid grid-cols-2 gap-3"><Field label="Quantity" kind="number" /><Field label="Unit" kind="select" value="kg" options={UNITS} /></div>
    <div><Label>Why</Label><Seg items={['To make', 'To pack', 'To sell or ship', 'Storage']} /></div>
    <Field label="Sent by courier" kind="select" placeholder="Not by courier" options={['Not by courier', 'Courier', 'Hand delivery', 'Train or bus parcel']} />
    <Field label="Shipping cost" kind="money" hint="Optional. Added to the cost of what you moved" />
    <Banner tone="warn" icon={<AlertTriangle size={18} />}>Stock leaving Gujarat to sell offline in another state can need a delivery challan, and selling there can need a registration in that state. Ask your CA before the first one.</Banner>
    <Btn>Send</Btn>
  </F>
)

export const InTransit = () => (
  <F tab="stock" title="On the way" nav={false}>
    <div className="text-sm text-muted">Stock that has been sent and not yet confirmed as received.</div>
    <List><Row k="Nothing on the way" v="" /></List>
    <Banner tone="info" icon={<Info size={18} />}>The receiving partner taps Received and counts. If the count is short, the difference is recorded as lost in transit with a note.</Banner>
    <Btn>Move stock between places</Btn>
  </F>
)

export const StockByPlace = () => (
  <F tab="stock" title="Paraffin wax by place" nav={false}>
    <List>
      {PLACES.slice(0, 3).map(p => <Row key={p} k={p} v="0 kg" />)}
      <Row k="On the way" v="0 kg" />
      <Row k="Total" v="0 kg" strong />
    </List>
    <div className="text-sm text-muted">The reorder alert uses the total across all places, so two partners don't both reorder.</div>
    <Btn kind="ghost">Move this item</Btn>
  </F>
)

export const OfflineSale = () => (
  <F tab="sell" title="Offline sale" nav={false}>
    <Field label="Sold at" kind="select" placeholder="Choose place" options={PLACES} hint="Stock comes from this place" />
    <div><Label>Where</Label><Seg items={['Stall or exhibition', 'Local store', 'Friends and family', 'Corporate']} /></div>
    <Field label="Product" kind="select" placeholder="Choose product" options={['Standard candle', 'Sandal incense', 'Table décor']} />
    <div className="grid grid-cols-2 gap-3"><Field label="Quantity" kind="number" /><Field label="Price each" kind="money" /></div>
    <div><Label>Paid by</Label><Seg items={['Cash', 'UPI', 'Card']} /></div>
    <Field label="Customer" hint="Optional. Add GSTIN only for a business buyer" />
    <List><Row k="Tax charged by" v="State of this place" /><Row k="Total" v="₹0.00" strong /></List>
    <div className="text-sm text-muted">Tax heads follow the state where you sell, once your CA confirms you can sell there.</div>
    <Btn>Record sale</Btn>
    <Btn kind="ghost">Sales by state</Btn>
  </F>
)

export const SalesByState = () => (
  <F tab="sell" title="Sales by state" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>Your CA needs this by state for each month: what was sold where, and the tax charged.</Banner>
    <List>
      {STATES.slice(0, 4).map(st => <Row key={st} k={st} v="₹0" />)}
      <Row k="Total" v="₹0" strong />
    </List>
    <div className="text-sm text-muted">Online and courier orders always count under Gujarat as the ship-from state, split by where they were delivered.</div>
    <Btn kind="ghost">Download for CA</Btn>
  </F>
)
