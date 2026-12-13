import type { ReactNode } from 'react'
import { Card, List } from './screens'
import { Btn, Field, Banner, Row, F, UNITS } from './flows'
import { Store, ShoppingBag, Zap, Handshake, Globe, ChevronRight, Info, Scale } from 'lucide-react'

/* Everything here is user-defined: channels, fee rules, price lists, deal terms and purchase shape. Nothing is pre-filled. */

const Seg = ({ items, on = 0 }: { items: string[]; on?: number }) => (
  <div className="flex flex-wrap gap-2">
    {items.map((t, i) => <button key={t} className={`min-h-11 rounded-full px-4 text-sm ${i === on ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>)}
  </div>
)
const Label = ({ children }: { children: ReactNode }) => <div className="mb-2 text-sm text-muted">{children}</div>
const Line = ({ icon, t, sub }: { icon: ReactNode; t: string; sub: string }) => (
  <button className="flex min-h-11 w-full items-center gap-3 border-t border-line py-3 text-left first:border-0">
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">{icon}</span>
    <span className="flex-1"><span className="block text-sm font-medium">{t}</span><span className="block text-sm text-muted">{sub}</span></span>
    <ChevronRight size={16} className="text-muted" />
  </button>
)

/* ---------- CHANNELS ---------- */
export const ChannelsList = () => (
  <F tab="more" title="Channels and deals" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>A channel is anywhere you sell. Add, rename or retire them any time. Fees, prices and payment terms belong to the channel, so nothing is fixed in the app.</Banner>
    <List>
      <Line icon={<Globe size={16} />} t="Website" sub="Direct sale" />
      <Line icon={<ShoppingBag size={16} />} t="Amazon" sub="Marketplace, fees apply" />
      <Line icon={<Zap size={16} />} t="Blinkit" sub="Retail PO, paid after delivery" />
      <Line icon={<Zap size={16} />} t="DMart" sub="Retail PO, paid after delivery" />
      <Line icon={<Store size={16} />} t="Local stores" sub="Set per store: buy outright or consignment" />
    </List>
    <Btn>Add channel</Btn>
    <Btn kind="ghost">Customer deals</Btn>
  </F>
)

export const ChannelEditor = () => (
  <F tab="more" title="New channel" nav={false}>
    <Field label="Channel name" hint="For example: Exhibition, Corporate gifting, Instagram" />
    <div><Label>How you sell here</Label><Seg items={['Direct sale', 'Marketplace', 'Retail PO', 'Consignment', 'Other']} /></div>
    <div><Label>When money arrives</Label><Seg items={['At sale', 'Net days after invoice', 'After settlement report']} /></div>
    <div><Label>Prices come from</Label><Seg items={['A price list', 'Per product here']} /></div>
    <Card>
      <div className="mb-1 text-sm font-medium">Fees and deductions</div>
      <div className="mb-2 text-sm text-muted">Add as many as this channel charges. Each can change later with a start date.</div>
      <List><Row k="Referral fee" v="Add rule" /><Row k="Shipping" v="Add rule" /><Row k="TCS / TDS" v="Add rule" /></List>
    </Card>
    <Btn kind="ghost">Add fee rule</Btn>
    <Btn>Save channel</Btn>
  </F>
)

export const AddFeeRule = () => (
  <F tab="more" title="Fee rule" nav={false}>
    <Field label="Rule name" hint="For example: Referral fee, Closing fee, Trade margin, Listing fee" />
    <div><Label>Charged as</Label><Seg items={['% of price', 'Per order', 'Per unit', '% above a limit']} /></div>
    <div className="grid grid-cols-2 gap-3"><Field label="Amount" kind="number" hint="% or ₹ as chosen above" /><Field label="Starts on" kind="date" hint="Old invoices keep old fees" /></div>
    <div><Label>Applies to</Label><Seg items={['All products', 'One category', 'Chosen products']} /></div>
    <div><Label>Who pays</Label><Seg items={['Deducted from me', 'Added for buyer']} /></div>
    <Btn>Add rule</Btn>
  </F>
)

/* ---------- PRICES AND DEALS ---------- */
export const PriceLists = () => (
  <F tab="more" title="Price lists" nav={false}>
    <Banner tone="info" icon={<Scale size={18} />}>Make as many price lists as you need: retail, wholesale, festival, one for a single buyer. Each has its own start date.</Banner>
    <List><Line icon={<Globe size={16} />} t="Retail MRP" sub="Used by Website" /><Line icon={<Store size={16} />} t="Wholesale" sub="Used by local stores" /><Line icon={<Handshake size={16} />} t="Special deals" sub="Prices for one customer" /></List>
    <Btn>New price list</Btn>
    <Btn kind="ghost">New customer deal</Btn>
  </F>
)

export const DealTerms = () => (
  <F tab="more" title="Customer deal" nav={false}>
    <Field label="Customer" kind="select" placeholder="Choose customer" options={['Local store A', 'Local store B', 'Corporate buyer']} />
    <div><Label>How they buy</Label><Seg items={['Buy outright', 'Consignment', 'Sale or return']} /></div>
    <div><Label>Price</Label><Seg items={['A price list', '% off retail', 'Own price per product']} /></div>
    <div className="grid grid-cols-2 gap-3"><Field label="Discount" kind="percent" hint="Optional" /><Field label="Payment" kind="number" unit="days" hint="0 = at delivery" /></div>
    <div className="grid grid-cols-2 gap-3"><Field label="Minimum order" kind="money" hint="Optional" /><Field label="Valid until" kind="date" hint="Optional" /></div>
    <Field label="Notes" kind="note" hint="Anything agreed: free shipping, return window, festival scheme" />
    <Banner tone="warn" icon={<Info size={18} />}>On an invoice you can still change any price for that one sale. The app records the reason.</Banner>
    <Btn>Save deal</Btn>
  </F>
)

/* ---------- PURCHASING ---------- */
export const PurchaseEntry = () => (
  <F tab="stock" title="Purchase" nav={false}>
    <Field label="Supplier" kind="select" placeholder="Choose supplier" options={['Wax supplier', 'Fragrance supplier']} /><Field label="Item" kind="select" placeholder="Choose item" options={['Soy wax', 'Paraffin wax', 'Fragrance oil']} />
    <div><Label>You were quoted</Label><Seg items={['Per kg or unit', 'Per pack', 'Bill total']} /></div>
    <div className="grid grid-cols-2 gap-3"><Field label="Quantity" kind="number" /><Field label="Unit or pack size" kind="select" placeholder="Choose" options={[...UNITS, '25 kg bag', '12 pcs box', 'Custom pack']} hint="Pick a unit, or a pack you buy in" /></div>
    <div className="grid grid-cols-2 gap-3"><Field label="Price" kind="money" /><Field label="Discount" kind="number" hint="% or ₹, set by the chips above" /></div>
    <div><Label>GST on the price</Label><Seg items={['Excluded', 'Included', 'None']} /></div>
    <div><Label>Freight and extras</Label><Seg items={['Add to item cost', 'Spread by weight', 'Keep separate']} /></div>
    <Field label="Freight or other charges" kind="money" hint="Optional" />
    <Field label="Paid by" kind="select" value="Business account" options={['Business account', 'Partner 1 (own pocket)', 'Partner 2 (own pocket)', 'Partner 3 (own pocket)', 'Partner 4 (own pocket)', 'Partner 5 (own pocket)']} hint="Own pocket counts as that partner's money in" />
    <Card><div className="text-sm text-muted">Cost per kg, after discount and freight</div><div className="text-lg font-semibold">Shows once you enter a price</div></Card>
    <Btn>Save receipt</Btn>
    <Btn kind="ghost">Compare suppliers</Btn>
  </F>
)

export const SupplierPrices = () => (
  <F tab="stock" title="Paraffin wax prices" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>Keep prices from more than one supplier. Your costing method decides which one drives product cost.</Banner>
    <List><Row k="Supplier 1, last bought" v="Enter" /><Row k="Supplier 2, last quote" v="Enter" /><Row k="Quantity discount from" v="Add break" /></List>
    <div><Label>Cost used in products</Label><Seg items={['Weighted average', 'Latest price', 'Pick supplier']} /></div>
    <Btn>Save</Btn>
  </F>
)
