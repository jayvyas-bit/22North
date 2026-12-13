import { Card, List } from './screens'
import { Btn, Field, Banner, Row, Empty, F, STATES } from './flows'
import { AlertTriangle, Clock, Truck, Building2, ScrollText, Users, CheckCircle2 } from 'lucide-react'

export const ProductDetail = () => (
  <F tab="stock" title="Sandal incense" nav={false}>
    <List><Row k="Category" v="Incense" /><Row k="HSN / GST" v="Set on item" /><Row k="Barcode / EAN" v="Add" /><Row k="In stock" v="0 packs" /></List>
    <Card><div className="mb-1 text-sm font-medium">Cost per pack</div><Row k="Bought from manufacturer" v="Enter price" /><Row k="Printed box and label" v="Enter price" /><Row k="Freight share" v="Enter" /><Row k="Total cost" v="Appears when set" strong /></Card>
    <Btn kind="ghost">Edit item</Btn>
  </F>
)
export const ChannelPricing = () => (
  <F tab="sell" title="Channel prices" nav={false}>
    <Banner tone="info" icon={<Clock size={18} />}>One MRP, or a different price per channel. You choose per product.</Banner>
    <List><Row k="MRP" v="Enter" /><Row k="Website" v="= MRP" /><Row k="Amazon, after fees" v="Enter fee %" /><Row k="Blinkit / DMart" v="MRP less trade margin" /><Row k="Local store" v="Wholesale price" /></List>
    <Btn>Save prices</Btn>
  </F>
)
export const MarginView = () => (
  <F tab="home" title="Margin by channel">
    <Banner tone="warn" icon={<AlertTriangle size={18} />}>Cost or price missing for 8 items, so margin cannot be shown yet.</Banner>
    <List><Row k="Website" v="Needs price" /><Row k="Amazon" v="Needs price + fees" /><Row k="Blinkit" v="Needs trade margin" /></List>
    <Btn kind="ghost">Fix missing prices</Btn>
  </F>
)
export const CostMethod = () => (
  <F tab="more" title="Costing method" nav={false}>
    <Card><div className="font-medium">Weighted average (recommended)</div><div className="mt-1 text-sm text-muted">Each purchase blends into one average cost. Steady and simple.</div></Card>
    <Card><div className="font-medium">Latest purchase price</div><div className="mt-1 text-sm text-muted">Costs jump with every new purchase.</div></Card>
    <Btn>Use weighted average</Btn>
  </F>
)
export const SuppliersEmpty = () => <F tab="more" title="Suppliers"><Empty icon={<Building2 />} title="No suppliers yet" text="Add your wax, fragrance, jar and incense suppliers with lead time and minimum order." cta="Add supplier" /></F>
export const SupplierDetail = () => (
  <F tab="more" title="Incense maker" nav={false}>
    <List><Row k="GSTIN" v="Add" /><Row k="Lead time" v="Set days" /><Row k="Minimum order" v="Set" /><Row k="Payment terms" v="Set" /></List>
    <Card><div className="mb-1 text-sm font-medium">Price history</div><Row k="No purchases yet" v="" /></Card><Btn>New purchase order</Btn>
  </F>
)
export const CustomerForm = () => (
  <F tab="sell" title="New customer" nav={false}>
    <Field label="Name" /><Field label="GSTIN" hint="Optional. Fills state and checks format" /><Field label="State" kind="select" value="Maharashtra" options={STATES} hint="Decides CGST+SGST or IGST" /><Field label="Type" kind="select" value="Store" options={['Store', 'Corporate', 'Individual']} />
    <Btn>Save customer</Btn>
  </F>
)
export const PurchaseBill = () => (
  <F tab="stock" title="Purchase bill" nav={false}>
    <Field label="Supplier invoice no." /><Field label="Invoice date" kind="date" /><List><Row k="Taxable value" v="Enter" /><Row k="GST paid" v="Enter" /><Row k="Credit claimable by" v="180 days from date" /></List><Btn>Save bill</Btn>
  </F>
)
export const ItcClock = () => (
  <F tab="more" title="GST credit">
    <Banner tone="warn" icon={<Clock size={18} />}><b>2 bills close to the 180-day limit.</b> Pay the supplier soon or the credit may be lost. Confirm with your CA.</Banner>
    <List><Row k="Bill 14, 21 days left" v="Unpaid" tone="text-warn" /><Row k="Bill 17, 9 days left" v="Unpaid" tone="text-bad" /></List><Btn kind="ghost">Export for CA</Btn>
  </F>
)
export const RetailPO = () => (
  <F tab="sell" title="Blinkit PO">
    <List><Row k="PO number" v="Enter" /><Row k="Warehouse state" v="Enter" /><Row k="Status" v="Received" /></List>
    <List><Row k="Ordered" v="48" /><Row k="Dispatched" v="48" /><Row k="Rejected at inward" v="0" /><Row k="Payment due" v="Set terms" /></List><Btn>Create invoice for PO</Btn>
  </F>
)
export const ConsignmentStock = () => (
  <F tab="stock" title="Stock at stores">
    <Banner tone="info" icon={<Truck size={18} />}>Stock sent on consignment is still yours until the store reports a sale.</Banner>
    <List><Row k="Store, Surat" v="Sent 24 / sold 0" /><Row k="Store, Mumbai" v="Sent 0 / sold 0" /></List><Btn>Record sales report</Btn>
  </F>
)
export const Settlement = () => (
  <F tab="sell" title="Amazon settlement" nav={false}>
    <Card><Row k="Sales" v="Enter" /><Row k="Commission" v="Enter" /><Row k="Closing + shipping" v="Enter" /><Row k="TCS withheld" v="Enter" /><Row k="Paid to bank" v="Calculated" strong /></Card>
    <Banner tone="info" icon={<AlertTriangle size={18} />}>TCS and TDS rates are for your CA to confirm.</Banner><Btn>Save settlement</Btn>
  </F>
)
export const CreditNote = () => (
  <F tab="sell" title="Credit note" nav={false}>
    <List><Row k="Against invoice" v="0001" /><Row k="Reason" v="Returned goods" /><Row k="Items" v="Select quantities" /></List>
    <Banner tone="info" icon={<ScrollText size={18} />}>Stock returns to shelf if you tick "Resalable".</Banner><Btn>Issue credit note</Btn>
  </F>
)
export const Challan = () => (
  <F tab="sell" title="Delivery challan" nav={false}>
    <List><Row k="Purpose" v="Consignment to store" /><Row k="Items" v="Select" /><Row k="No tax charged" v="Goods not sold yet" /></List><Btn>Generate challan</Btn>
  </F>
)
export const IncenseReceive = () => (
  <F tab="stock" title="Receive incense" nav={false}>
    <Field label="Manufacturer" kind="select" value="Incense maker" options={['Incense maker', 'Other maker']} /><Field label="Product" kind="select" value="Sandal sticks" options={['Sandal sticks', 'Rose sticks']} /><div className="grid grid-cols-2 gap-3"><Field label="Received" kind="number" value="5000" unit="sticks" /><Field label="Rejected" kind="number" value="0" unit="sticks" /></div><Field label="Maker batch no." /><Btn>Save receipt</Btn>
  </F>
)
export const IncensePack = () => (
  <F tab="make" title="Pack incense" nav={false}>
    <List><Row k="Sticks per pack" v="Set" /><Row k="Packs to make" v="100" /><Row k="Uses" v="Sticks + printed box + label" /></List>
    <Banner tone="bad" icon={<AlertTriangle size={18} />}>Printed boxes: only 60 left. Make 60 or reorder.</Banner><Btn disabled>Log packing</Btn>
  </F>
)
export const ActivityLog = () => (
  <F tab="more" title="Activity log" nav={false}>
    <List><Row k="Partner · edited price" v="Today" /><Row k="Partner · logged batch" v="Today" /><Row k="Partner · issued invoice" v="Yesterday" /></List><Banner tone="info" icon={<Users size={18} />}>Every change shows who and when. Nothing is deleted silently.</Banner>
  </F>
)
export const BackupStatus = () => (
  <F tab="more" title="Backup and security" nav={false}>
    <Banner tone="ok" icon={<CheckCircle2 size={18} />}>Last backup: waiting for first run.</Banner>
    <List><Row k="Weekly encrypted backup" v="Not set up" tone="text-warn" /><Row k="Keep-alive ping" v="Not set up" tone="text-warn" /><Row k="Two-factor login" v="On" /></List><Btn kind="ghost">Download data now</Btn>
  </F>
)
