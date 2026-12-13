import { useState, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Shell, HomeBody, StockBody, MakeBody, SellBody } from './screens'
import * as flows from './flows'
import * as flows2 from './flows2'
import * as flows3 from './flows3'

const base: Record<string, () => ReactNode> = {
  Home: () => <Shell active="home" title="Home"><HomeBody /></Shell>,
  Stock: () => <Shell active="stock" title="Stock"><StockBody /></Shell>,
  Make: () => <Shell active="make" title="Make"><MakeBody /></Shell>,
  Sell: () => <Shell active="sell" title="Sell"><SellBody /></Shell>,
}
const registry: Record<string, () => ReactNode> = { ...base }
for (const m of [flows, flows2, flows3] as Record<string, unknown>[]) {
  for (const [k, v] of Object.entries(m)) if (/^[A-Z]/.test(k) && typeof v === 'function' && !['Btn', 'Field', 'Banner', 'Row', 'Empty', 'F', 'MenuRow'].includes(k)) registry[k] = v as () => ReactNode
}

// button label -> next screen, per screen. '*' applies everywhere.
const go: Record<string, Record<string, string>> = {
  '*': { Home: 'Home', Stock: 'Stock', Make: 'Make', Sell: 'Sell', More: 'MoreMenu', Notifications: 'Notifications', Search: 'SearchScreen', Account: 'MoreMenu' },
  Home: { 'Log a batch': 'Make', 'New invoice': 'InvoiceFilled', 'Quick add': 'NewProductType' },
  Stock: { 'Receive stock': 'ReceiveForm', Products: 'ProductsList', 'Quick add': 'ReceiveForm' },
  Make: { 'Log batch': 'MakeDone', 'Try 40 candles (short on stock)': 'MakeBlocked', 'Quick add': 'MakeNoRecipes' },
  Sell: { 'Generate invoice': 'InvoicePreview', 'Quick add': 'SellEmpty' },
  MakeNoRecipes: { 'Create recipe': 'RecipeEditor' },
  RecipeEditor: { 'Save new version': 'Make' },
  MakeBlocked: { 'Make 27 instead (max possible)': 'MakeDone', 'Record a purchase': 'ReceiveForm' },
  MakeDone: { 'Record wastage or QC note': 'BatchDetail', 'Undo batch (within 24 h)': 'Make' },
  BatchDetail: { 'Mark cured and move to finished': 'Stock' },
  StockEmpty: { 'Add first item': 'NewProductType' },
  ReceiveForm: { 'Save receipt': 'ReceiveDone' },
  ReceiveDone: { 'Receive another': 'ReceiveForm', Done: 'Stock' },
  StockCount: { 'Post adjustment': 'Stock' },
  SellEmpty: { 'New invoice': 'InvoiceFilled' },
  InvoiceMissingHsn: { 'Open item': 'ProductDetailFull' },
  InvoicePreview: { 'Issue and share PDF': 'InvoiceIssued', Print: 'InvoiceIssued' },
  InvoiceIssued: { 'Create credit note': 'CreditNote', 'Mark as paid': 'Sell' },
  EwayBanner: { 'Continue without': 'InvoicePreview' },
  CreditNote: { 'Issue credit note': 'Sell' },
  MoreMenu: { 'Prices, GST and fees': 'SettingsGst', 'Products and fields': 'CustomFieldsSetup', 'GST credit': 'ItcClock', 'Costing method': 'CostMethod', 'Samples and gifts': 'GiveawayList', 'Suppliers and customers': 'SuppliersEmpty', 'Activity log': 'ActivityLog', 'Backup and security': 'BackupStatus' },
  SettingsGst: { 'Add rate': 'MoreMenu' },
  CostMethod: { 'Use weighted average': 'MoreMenu' },
  SuppliersEmpty: { 'Add supplier': 'SupplierDetail' },
  GiveawayList: { 'Log a give-away': 'GiveawayApproval' },
  GiveawayApproval: { 'Send for approval': 'GiveawayOverBudget' },
  GiveawayOverBudget: { 'Approve anyway': 'GiveawayList', Decline: 'GiveawayList' },
  ProductsList: { 'Quick add': 'NewProductType' },
  ProductsEmpty: { 'Add first product': 'NewProductType' },
  NewProductType: { Continue: 'NewProductBasics' },
  NewProductBasics: { 'Next: costing': 'CostBuilderEmpty' },
  CostBuilderEmpty: { 'Add cost': 'AddCostSheet' },
  AddCostSheet: { 'Add to cost': 'CostExampleCandle' },
  CostExampleCandle: { 'See margin': 'MarginExample', 'Add another cost': 'AddCostSheet' },
  ProductDetailFull: { 'Enter cost': 'CostBuilderEmpty', 'Set prices': 'ChannelPricing' },
  ChannelPricing: { 'Save prices': 'MarginView' },
  Login: { 'Sign in': 'Home' },
  ErrorState: { 'Try again': 'Home' },
}

export default function App() {
  const [stack, setStack] = useState<string[]>(['Home'])
  const [dark, setDark] = useState(false)
  const cur = stack[stack.length - 1]
  const Screen = registry[cur] ?? registry.Home

  const onClick = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest('button')
    if (!el) return
    const label = el.getAttribute('aria-label') || (el.textContent || '').trim()
    if (label === 'Back') { setStack(s => (s.length > 1 ? s.slice(0, -1) : s)); return }
    const next = go[cur]?.[label] ?? go['*'][label]
    if (next && registry[next]) setStack(s => (['Home', 'Stock', 'Make', 'Sell', 'MoreMenu'].includes(next) ? [next] : [...s, next]))
  }

  return (
    <div className={`${dark ? 'dark bg-black' : 'bg-neutral-200'} flex min-h-dvh flex-col items-center py-4`} onClick={onClick}>
      <div className="mb-2 flex w-[390px] items-center justify-between text-xs text-neutral-600">
        <button disabled={stack.length < 2} onClick={e => { e.stopPropagation(); setStack(s => s.slice(0, -1)) }} className="flex items-center gap-1 rounded-full bg-white px-3 py-1 disabled:opacity-40"><ArrowLeft size={12} /> Back</button>
        <button onClick={e => { e.stopPropagation(); setDark(d => !d) }} className="rounded-full bg-white px-3 py-1 text-neutral-800">{dark ? 'Light' : 'Dark'} mode</button>
        <select value={cur} onClick={e => e.stopPropagation()} onChange={e => setStack([e.target.value])} className="max-w-32 rounded bg-white px-1 py-1">
          {Object.keys(registry).map(k => <option key={k}>{k}</option>)}
        </select>
      </div>
      <div className="overflow-hidden rounded-[28px] shadow-xl"><div className={dark ? 'dark' : ''}><Screen /></div></div>
    </div>
  )
}
