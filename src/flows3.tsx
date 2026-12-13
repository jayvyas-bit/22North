import type { ReactNode } from 'react'
import { Card, List } from './screens'
import { Btn, Field, Banner, Row, Empty, F, GST } from './flows'
import { Flame, Wind, Sofa, Shapes, ChevronRight, Plus, Package, AlertTriangle, Copy, Archive, Info } from 'lucide-react'

const Choice = ({ icon, t, d, on }: { icon: ReactNode; t: string; d: string; on?: boolean }) => (
  <div className={`flex items-center gap-3 rounded-2xl border p-4 ${on ? 'border-brand bg-brand-soft' : 'border-line bg-card'}`}>
    <span className="flex size-10 items-center justify-center rounded-xl bg-canvas text-brand">{icon}</span>
    <div className="flex-1"><div className="text-sm font-medium">{t}</div><div className="text-sm text-muted">{d}</div></div>
    {on && <span className="text-xs font-medium text-brand">Selected</span>}
  </div>
)
const Chip = ({ t, on }: { t: string; on?: boolean }) => <button className={`min-h-11 rounded-full px-4 text-sm ${on ? 'bg-ink text-canvas' : 'border border-line bg-card text-muted'}`}>{t}</button>
const Example = () => <Banner tone="info" icon={<Info size={18} />}>Example numbers only, to show how it works. Your own prices go here.</Banner>

export const ProductsList = () => (
  <F tab="stock" title="Products" fab>
    <input placeholder="Search products" className="w-full rounded-xl border border-line bg-card px-4 py-3 text-sm" />
    <div className="flex flex-wrap gap-2"><Chip t="All 8" on /><Chip t="Incense 5" /><Chip t="Candles 2" /><Chip t="Décor 1" /></div>
    <Card>
      {[['Sandal incense', 'Incense · cost not set'], ['Rose incense', 'Incense · cost not set'], ['Soy candle', 'Candle · cost from recipe'], ['Table décor', 'Décor · cost not set']].map(([n, s]) => (
        <div key={n} className="flex items-center gap-3 border-t border-line py-3 first:border-0"><span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand"><Package size={18} /></span><div className="flex-1"><div className="text-sm font-medium">{n}</div><div className="text-xs text-muted">{s}</div></div><ChevronRight size={16} className="text-muted" /></div>
      ))}
    </Card>
  </F>
)
export const ProductsEmpty = () => <F tab="stock" title="Products"><Empty icon={<Package />} title="Your catalogue is empty" text="Add each thing you sell. Pick a type, name it, then enter what it costs you." cta="Add first product" /></F>
export const NewProductType = () => (
  <F tab="stock" title="New product" nav={false}>
    <div className="text-sm text-muted">What kind of product is it?</div>
    <Choice icon={<Wind size={20} />} t="Incense (bought finished)" d="Buy from maker, pack with your own box" />
    <Choice icon={<Flame size={20} />} t="Candle (you make it)" d="Uses a recipe of raw materials" on />
    <Choice icon={<Sofa size={20} />} t="Décor (you make it)" d="Own materials list" />
    <Choice icon={<Shapes size={20} />} t="Something else" d="Trade item or any custom type" />
    <Btn>Continue</Btn>
  </F>
)
export const NewProductBasics = () => (
  <F tab="stock" title="Basics" nav={false}>
    <Field label="Product name" value="Cedar candle" /><Field label="Short code (SKU)" value="CND-CED" hint="Auto-suggested, editable" />
    <div className="grid grid-cols-2 gap-3"><Field label="HSN code" hint="Ask your CA if unsure" /><Field label="GST %" kind="select" options={GST} placeholder="Choose" /></div>
    <Field label="Barcode / EAN" hint="Optional. Scan with camera" />
    <Card><div className="mb-1 text-sm font-medium">Variants</div><div className="flex flex-wrap gap-2"><Chip t="150 g" on /><Chip t="+ Add size or scent" /></div></Card>
    <Btn>Next: costing</Btn>
  </F>
)
export const NewProductVariants = () => (
  <F tab="stock" title="Variants" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>One product, many versions. Each variant has its own SKU, stock and price. Cost can be shared or set per variant.</Banner>
    <List><Row k="Cedar · 150 g" v="CND-CED-150" /><Row k="Cedar · 250 g" v="CND-CED-250" /><button className="mt-1 flex items-center gap-1 text-sm text-brand"><Plus size={14} /> Add variant</button></List>
    <Btn>Done</Btn>
  </F>
)
export const CostBuilderEmpty = () => (
  <F tab="stock" title="Cost" nav={false}>
    <Card><div className="text-sm font-medium">Cost per unit</div><div className="mt-1 text-3xl font-semibold">₹0</div><div className="text-xs text-muted">Add everything it takes to make or buy one unit.</div></Card>
    <button className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-brand py-4 text-sm font-medium text-brand"><Plus size={16} /> Add cost</button>
    <div className="flex flex-wrap gap-2"><Chip t="Material" /><Chip t="Packaging" /><Chip t="Freight" /><Chip t="Printing" /><Chip t="Labour" /><Chip t="Other" /></div>
  </F>
)
export const AddCostSheet = () => (
  <F tab="stock" title="Add cost" nav={false}>
    <Field label="Type" kind="select" value="Packaging" options={['Raw material', 'Packaging', 'Finished', 'Consumable']} /><Field label="Name" value="Printed box" />
    <Field label="Linked to stock item?" kind="select" value="Printed box" options={['Printed box', 'Glass jar 150 g', 'None, type a price']} hint="Linked items use the latest cost. Or type a fixed price instead" />
    <div className="grid grid-cols-2 gap-3"><Field label="Quantity per unit" kind="number" value="1" /><Field label="Price each" kind="money" hint="Taken from stock if linked" /></div>
    <Btn>Add to cost</Btn>
  </F>
)
export const CostExampleCandle = () => (
  <F tab="stock" title="Cedar candle · cost" nav={false}>
    <Example />
    <Card>
      <div className="text-xs text-muted">Cost per candle</div><div className="text-3xl font-semibold">₹94.37</div>
      <div className="mt-2"><Row k="Soy wax 94.5 g" v="₹17.01" /><Row k="Paraffin 40.5 g" v="₹4.86" /><Row k="Fragrance 15 g" v="₹22.50" /><Row k="Jar" v="₹35.00" /><Row k="Wick" v="₹3.00" /><Row k="Box and label" v="₹12.00" /></div>
      <div className="mt-2 text-sm text-muted">Wax and fragrance come from your Recipe. Jar, wick, box come from stock prices.</div>
    </Card>
    <Btn>See margin</Btn><Btn kind="ghost">Add another cost</Btn>
  </F>
)
export const MarginExample = () => (
  <F tab="stock" title="Cedar candle · margin" nav={false}>
    <Example />
    <Card><Row k="MRP (incl. 5% GST)" v="₹499" /><Row k="Taxable value" v="₹475.24" /><Row k="Cost" v="₹94.37" /><Row k="Margin" v="₹380.87 · 80%" strong tone="text-ok" /></Card>
    <Card><div className="mb-1 text-sm font-medium">By channel</div><Row k="Website" v="80%" /><Row k="Blinkit (30% trade margin)" v="72%" /><Row k="Amazon (fees set in Settings)" v="Needs fee %" /></Card>
  </F>
)
export const ProductDetailFull = () => (
  <F tab="stock" title="Cedar candle" nav={false}>
    <List><Row k="SKU" v="CND-CED-150" /><Row k="In stock" v="0" /><Row k="Cost" v="Not set" tone="text-warn" /><Row k="MRP" v="Not set" tone="text-warn" /></List>
    <Banner tone="warn" icon={<AlertTriangle size={18} />}>Add cost and MRP to see margin.</Banner>
    <Btn>Enter cost</Btn><Btn kind="ghost">Set prices</Btn>
    <div className="flex gap-3"><div className="flex-1"><Btn kind="ghost"><span className="inline-flex items-center gap-2"><Copy size={16} />Duplicate</span></Btn></div><div className="flex-1"><Btn kind="ghost"><span className="inline-flex items-center gap-2"><Archive size={16} />Archive</span></Btn></div></div>
  </F>
)
export const CostHistory = () => (
  <F tab="stock" title="Cost history" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>Every cost change is saved with date and person. Past sales keep the cost they had.</Banner>
    <List><Row k="Today · cost set" v="by Partner" /><Row k="Soy wax price changed" v="by Partner" /></List>
  </F>
)
export const ProductSaveError = () => (
  <F tab="stock" title="Basics" nav={false}>
    <Field label="Product name" value="Cedar candle" error="A product with this name already exists. Open it or choose another name." />
    <Field label="Short code (SKU)" value="CND-CED" error="This code is used by another product." />
    <Btn disabled>Next: costing</Btn>
  </F>
)
export const CustomFieldsSetup = () => (
  <F tab="more" title="Product fields" nav={false}>
    <Banner tone="info" icon={<Info size={18} />}>Add any extra detail you want on products: burn time, scent notes, ingredients, vendor code.</Banner>
    <List><Row k="Burn time" v="Number · hours" /><Row k="Scent notes" v="Text" /><Row k="Vegan" v="Yes / No" /><button className="mt-1 flex items-center gap-1 text-sm text-brand"><Plus size={14} /> Add field</button></List>
    <List><Row k="Categories" v="Incense, Candle, Décor" /><button className="mt-1 flex items-center gap-1 text-sm text-brand"><Plus size={14} /> Add category</button></List>
  </F>
)
