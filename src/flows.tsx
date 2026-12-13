import { useId, type ReactNode } from 'react'
import { Shell, Card, List, type Tab } from './screens'
import { AlertTriangle, CheckCircle2, WifiOff, Lock, ChevronRight, Plus, Inbox, ShieldCheck, Clock, RefreshCw, FileWarning, Gift, Settings2, Package, Users, ScrollText, DatabaseBackup, Search as SearchIcon, Hammer, Receipt } from 'lucide-react'

export const Btn = ({ children, kind = 'primary', disabled }: { children: ReactNode; kind?: 'primary' | 'ghost'; disabled?: boolean }) => (
  <button disabled={disabled} className={`w-full font-medium ${kind === 'primary' ? 'rounded-2xl bg-brand py-4 text-on-brand' : 'rounded-xl border border-line bg-card py-3 text-ink'} ${disabled ? 'opacity-40' : ''}`}>{children}</button>
)
export const Field = ({ label, value, hint, error }: { label: string; value?: string; hint?: string; error?: string }) => {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-muted">{label}</label>
      <input id={id} defaultValue={value} placeholder="Enter" aria-invalid={!!error} aria-describedby={error || hint ? `${id}-note` : undefined} className={`min-h-11 w-full rounded-xl border bg-card px-4 py-3 text-sm text-ink placeholder:text-muted ${error ? 'border-bad' : 'border-line'}`} />
      {(error || hint) && <div id={`${id}-note`} role={error ? 'alert' : undefined} className={`mt-1 text-sm ${error ? 'text-bad' : 'text-muted'}`}>{error || hint}</div>}
    </div>
  )
}
export const Banner = ({ tone, icon, children }: { tone: 'warn' | 'bad' | 'ok' | 'info'; icon: ReactNode; children: ReactNode }) => {
  const c = { warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad', ok: 'bg-ok-soft text-ok', info: 'bg-brand-soft text-brand' }[tone]
  return <div className={`flex gap-3 rounded-2xl p-4 text-sm ${c}`}><span className="mt-0.5 shrink-0">{icon}</span><div>{children}</div></div>
}
export const Row = ({ k, v, strong, tone }: { k: string; v: string; strong?: boolean; tone?: string }) => (
  <div className={`flex justify-between border-t border-line py-2 text-sm first:border-0 ${strong ? 'font-semibold' : ''}`}><span className={strong ? '' : 'text-muted'}>{k}</span><span className={tone}>{v}</span></div>
)
export const Empty = ({ icon, title, text, cta }: { icon: ReactNode; title: string; text: string; cta: string }) => (
  <div className="flex flex-col items-center gap-3 px-6 pt-16 text-center">
    <div className="flex size-16 items-center justify-center rounded-full bg-brand-soft text-brand">{icon}</div>
    <div className="text-lg font-semibold">{title}</div><div className="text-sm text-muted">{text}</div>
    <div className="mt-2 w-full"><Btn>{cta}</Btn></div>
  </div>
)
export const F = ({ tab, title, children, fab = false, nav = true }: { tab: Tab; title: string; children: ReactNode; fab?: boolean; nav?: boolean }) => (
  <Shell active={tab} title={title} fab={fab} nav={nav}>{children}</Shell>
)

/* ---------- MAKE ---------- */
export const MakeNoRecipes = () => <F tab="make" title="Make"><Empty icon={<Inbox />} title="No recipes yet" text="Create your candle recipe once: wax blend, fragrance share and wastage. Then log batches in two taps." cta="Create recipe" /></F>
export const MakeBlocked = () => (
  <F tab="make" title="Make">
    <Card><div className="font-medium">Standard candle, 150 g</div><Row k="Candles to make" v="40" strong /></Card>
    <Banner tone="bad" icon={<AlertTriangle size={18} />}><b>Not enough paraffin wax.</b> Need 1.62 kg, have 1.10 kg. Short by 0.52 kg.</Banner>
    <List><Row k="Soy wax" v="3.78 kg of 12.4 kg" /><Row k="Paraffin wax" v="1.62 kg of 1.10 kg" tone="text-bad" /><Row k="Fragrance oil" v="600 g of 420 g" tone="text-bad" /></List>
    <Btn disabled>Log batch</Btn><Btn kind="ghost">Make 27 instead (max possible)</Btn><Btn kind="ghost">Record a purchase</Btn>
  </F>
)
export const MakeDone = () => (
  <F tab="make" title="Batch logged">
    <Banner tone="ok" icon={<CheckCircle2 size={18} />}><b>Batch B-0001 saved.</b> Materials deducted. 10 candles are now curing.</Banner>
    <List><Row k="Cure ready on" v="Set cure days in Settings" /><Row k="Cost per candle" v="Add prices to see" /><Row k="Wastage" v="0 g" /></List>
    <Btn>Record wastage or QC note</Btn><Btn kind="ghost">Undo batch (within 24 h)</Btn>
  </F>
)
export const BatchDetail = () => (
  <F tab="make" title="Batch B-0001">
    <List><Row k="Recipe" v="Standard candle, 150 g" /><Row k="Made" v="10 candles" /><Row k="Status" v="Curing" /><Row k="By" v="Partner name" /></List>
    <Card><div className="mb-1 text-sm font-medium">Materials used (lot trail)</div><Row k="Soy wax, lot S-12" v="945 g" /><Row k="Paraffin, lot P-04" v="405 g" /><Row k="Fragrance, lot F-07" v="150 g" /></Card>
    <Btn kind="ghost">Mark cured and move to finished</Btn>
  </F>
)

/* ---------- RECEIVE STOCK ---------- */
export const ReceiveForm = () => (
  <F tab="stock" title="Receive stock" nav={false}>
    <Field label="Supplier" value="Choose supplier" /><Field label="Item" value="Paraffin wax" />
    <div className="grid grid-cols-2 gap-3"><Field label="Quantity" value="25" /><Field label="Unit" value="kg" /></div>
    <div className="grid grid-cols-2 gap-3"><Field label="Price per kg (excl. GST)" /><Field label="GST %" hint="From item default" /></div>
    <Field label="Supplier lot / batch no." hint="Optional but needed for recalls" /><Field label="Expiry or best-before" hint="Optional" />
    <Btn>Save receipt</Btn>
  </F>
)
export const ReceiveError = () => (
  <F tab="stock" title="Receive stock" nav={false}>
    <Field label="Item" value="Paraffin wax" /><Field label="Quantity" value="0" error="Quantity must be more than 0" /><Field label="Price per kg" error="Enter the price so cost stays accurate" />
    <Banner tone="warn" icon={<AlertTriangle size={18} />}>Price is 38% above the last purchase. Check it before saving.</Banner>
    <Btn disabled>Save receipt</Btn>
  </F>
)
export const ReceiveDone = () => (
  <F tab="stock" title="Received" nav={false}>
    <Banner tone="ok" icon={<CheckCircle2 size={18} />}><b>25 kg added.</b> Paraffin wax now 28.1 kg.</Banner>
    <List><Row k="Average cost per kg" v="Updated" /><Row k="Input GST credit" v="Recorded, claim within 180 days" /></List>
    <Btn>Receive another</Btn><Btn kind="ghost">Done</Btn>
  </F>
)
export const StockEmpty = () => <F tab="stock" title="Stock"><Empty icon={<Inbox />} title="Nothing in stock yet" text="Add your raw materials, packaging and finished products. Opening stock can be entered by hand." cta="Add first item" /></F>
export const StockCount = () => (
  <F tab="stock" title="Stock count" nav={false}>
    <Banner tone="info" icon={<ShieldCheck size={18} />}>Count what is physically on the shelf. Differences are saved as adjustments with a reason.</Banner>
    <List><Row k="Soy wax: system 12.4 kg" v="Counted 12.1" /><Row k="Variance" v="-0.3 kg" tone="text-bad" /></List>
    <Field label="Reason for variance" value="Spillage" /><Btn>Post adjustment</Btn>
  </F>
)
export const LotRecall = () => (
  <F tab="stock" title="Lot F-07" nav={false}>
    <Banner tone="bad" icon={<AlertTriangle size={18} />}><b>Lot flagged.</b> Used in 3 batches, 28 candles sold to 2 customers.</Banner>
    <List><Row k="Batch B-0001" v="10 candles" /><Row k="Batch B-0003" v="18 candles" /></List><Btn kind="ghost">Block lot from future use</Btn>
  </F>
)

/* ---------- INVOICE ---------- */
export const SellEmpty = () => <F tab="sell" title="Sell"><Empty icon={<ScrollText />} title="No invoices yet" text="Create your first tax invoice. Numbering starts from the series you set." cta="New invoice" /></F>
export const InvoiceFilled = () => (
  <F tab="sell" title="New invoice">
    <List><Row k="Customer" v="Store, Mumbai" /><Row k="Place of supply" v="Maharashtra, IGST" /></List>
    <List><Row k="Sandal incense × 24" v="₹0.00" /><Row k="Soy candle × 12" v="₹0.00" /></List>
    <Banner tone="warn" icon={<FileWarning size={18} />}>Prices not set, so totals show ₹0. Enter the MRP for these items.</Banner>
    <Btn disabled>Generate invoice</Btn>
  </F>
)
export const InvoiceMissingHsn = () => (
  <F tab="sell" title="New invoice">
    <Banner tone="bad" icon={<AlertTriangle size={18} />}><b>Cannot issue yet.</b> Table décor has no HSN code or GST rate. Add them on the item, ask your CA if unsure.</Banner>
    <List><Row k="Table décor × 2" v="Missing HSN" tone="text-bad" /></List><Btn kind="ghost">Open item</Btn><Btn disabled>Generate invoice</Btn>
  </F>
)
export const InvoicePreview = () => (
  <F tab="sell" title="Tax invoice" nav={false}>
    <Card>
      <div className="text-xs text-muted">Invoice no.</div><div className="font-semibold">Series / FY / 0001</div>
      <div className="mt-3"><Row k="Taxable value" v="₹ per item" /><Row k="IGST @ rate" v="auto" /><Row k="Total" v="auto" strong /></div>
      <div className="mt-2 text-sm text-muted">Logo, GSTIN, bank details and terms come from Settings.</div>
    </Card>
    <Btn>Issue and share PDF</Btn><Btn kind="ghost">Print</Btn>
  </F>
)
export const InvoiceIssued = () => (
  <F tab="sell" title="Invoice 0001" nav={false}>
    <Banner tone="info" icon={<Lock size={18} />}>Issued invoices are locked. To correct one, create a credit note.</Banner>
    <List><Row k="Status" v="Issued, unpaid" /><Row k="Due" v="Set payment terms" /></List>
    <Btn>Mark as paid</Btn><Btn kind="ghost">Create credit note</Btn>
  </F>
)
export const EwayBanner = () => (
  <F tab="sell" title="New invoice">
    <Card><Row k="Invoice value" v="₹62,000" strong /></Card>
    <Banner tone="warn" icon={<AlertTriangle size={18} />}><b>E-way bill needed.</b> Goods value is above ₹50,000 for a movement between states. We prepare the details; you generate it on the GST portal.</Banner>
    <Btn>Download e-way bill JSON</Btn><Btn kind="ghost">Continue without</Btn>
  </F>
)

/* ---------- GIVE-AWAYS ---------- */
export const GiveawayList = () => (
  <F tab="more" title="Samples and gifts" fab>
    <List><Row k="This month's budget" v="Set a limit" /><Row k="Spent so far" v="₹0" /></List>
    <Empty icon={<Gift />} title="No give-aways logged" text="Record samples, gifts and influencer packs. Their cost counts against profit." cta="Log a give-away" />
  </F>
)
export const GiveawayApproval = () => (
  <F tab="more" title="New give-away" nav={false}>
    <Field label="Item" value="Sandal incense × 50" /><Field label="Given to" value="Influencer" /><Field label="Reason" value="Launch review" />
    <Banner tone="warn" icon={<Clock size={18} />}><b>Needs a second partner to approve.</b> Cost is over your approval limit.</Banner>
    <Btn>Send for approval</Btn>
  </F>
)
export const GiveawayOverBudget = () => (
  <F tab="more" title="Approve give-away" nav={false}>
    <Banner tone="bad" icon={<AlertTriangle size={18} />}>This would take samples spend over the monthly budget.</Banner>
    <List><Row k="Requested by" v="Partner" /><Row k="Cost" v="From average cost" /></List><Btn>Approve anyway</Btn><Btn kind="ghost">Decline</Btn>
  </F>
)

/* ---------- SETTINGS / SETUP ---------- */
const MenuRow = ({ icon, t }: { icon: ReactNode; t: string }) => <button className="flex min-h-11 w-full items-center gap-3 border-t border-line py-3 text-left text-sm first:border-0">{icon}<span className="flex-1">{t}</span><ChevronRight size={16} className="text-muted" /></button>
export const MoreMenu = () => (
  <F tab="more" title="More">
    <List>
      <MenuRow icon={<Settings2 size={18} />} t="Prices, GST and fees" /><MenuRow icon={<Package size={18} />} t="Products and fields" /><MenuRow icon={<Clock size={18} />} t="GST credit" /><MenuRow icon={<ShieldCheck size={18} />} t="Costing method" /><MenuRow icon={<Gift size={18} />} t="Samples and gifts" /><MenuRow icon={<Users size={18} />} t="Suppliers and customers" />
      <MenuRow icon={<ScrollText size={18} />} t="Activity log" /><MenuRow icon={<DatabaseBackup size={18} />} t="Backup and security" />
    </List>
  </F>
)
export const SettingsGst = () => (
  <F tab="more" title="GST rates" nav={false}>
    <Banner tone="info" icon={<ShieldCheck size={18} />}>Rates have an effective-from date, so old invoices never change when a rate does.</Banner>
    <List><Row k="Candles, HSN 3406" v="Enter rate" /><Row k="Incense, HSN 3307" v="Enter rate" /><Row k="Table décor" v="Enter HSN + rate" /></List><Btn>Add rate</Btn>
  </F>
)
export const ItemEditor = () => (
  <F tab="stock" title="Edit item" nav={false}>
    <Field label="Name" value="Paraffin wax" /><Field label="Unit" value="kg" /><Field label="Reorder level" value="5" /><Field label="Shelf life (days)" />
    <Card><div className="mb-1 text-sm font-medium">Custom fields</div><Row k="Colour" v="Text" /><button className="mt-1 flex items-center gap-1 text-sm text-brand"><Plus size={14} /> Add field</button></Card>
    <Btn>Save</Btn><Btn kind="ghost">Archive item</Btn>
  </F>
)
export const RecipeEditor = () => (
  <F tab="make" title="Edit recipe" nav={false}>
    <Field label="Recipe name" value="Standard candle, 150 g" />
    <List><Row k="Candle weight" v="150 g" /><Row k="Fragrance (% of candle)" v="10% = 15 g" /><Row k="Wax" v="135 g: soy 70% / paraffin 30%" /><Row k="Wastage %" v="Set" /></List>
    <Banner tone="info" icon={<Clock size={18} />}>Saving creates a new version. Past batches keep the old one.</Banner>
    <Btn>Save new version</Btn>
  </F>
)
export const FirstRun = () => (
  <F tab="home" title="Set up">
    <Card><div className="mb-2 font-medium">Get ready to sell</div>
      {['Business details and GSTIN', 'Invoice series and logo', 'GST rates and HSN', 'Add materials and suppliers', 'Create your recipe', 'Enter prices'].map((t, i) => <Row key={t} k={`${i + 1}. ${t}`} v={i === 0 ? 'Next' : ''} tone="text-brand" />)}
    </Card>
  </F>
)
export const Login = () => (
  <F tab="home" title="Sign in" nav={false}>
    <Field label="Email" value="partner@brand" /><Field label="Password" value="••••••••" /><Field label="6-digit code" error="Code expired. Open your authenticator and try again." />
    <Btn>Sign in</Btn><div className="text-center text-sm text-muted">Invite-only. Ask a partner to add you.</div>
  </F>
)

/* ---------- SYSTEM ---------- */
export const Offline = () => (
  <F tab="home" title="Home">
    <Banner tone="warn" icon={<WifiOff size={18} />}><b>Offline.</b> Changes save on this phone and send when you are back. 3 waiting.</Banner>
    <List><Row k="Stock count" v="Waiting" /><Row k="Batch B-0004" v="Waiting" /></List>
  </F>
)
export const SyncConflict = () => (
  <F tab="stock" title="Sync problem" nav={false}>
    <Banner tone="bad" icon={<RefreshCw size={18} />}><b>Stock changed while you were offline.</b> Paraffin wax now has less than your batch needs.</Banner>
    <List><Row k="Your batch needs" v="1.62 kg" /><Row k="Available now" v="1.10 kg" tone="text-bad" /></List><Btn>Reduce batch to fit</Btn><Btn kind="ghost">Discard my batch</Btn>
  </F>
)
export const ErrorState = () => <F tab="home" title="Home"><Empty icon={<AlertTriangle />} title="Could not load" text="Check your connection. If this keeps happening the database may be paused. Open the Supabase dashboard and resume it." cta="Try again" /></F>
export const Loading = () => <F tab="home" title="Home"><div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-24 animate-pulse rounded-2xl bg-line" />)}</div></F>

/* ---------- HEADER DESTINATIONS ---------- */
const Note = ({ icon, tone, t, sub, when, unread }: { icon: ReactNode; tone: string; t: string; sub: string; when: string; unread?: boolean }) => (
  <button className="flex w-full items-start gap-3 border-t border-line py-3 text-left first:border-0">
    <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full ${tone}`}>{icon}</span>
    <span className="flex-1"><span className="block text-sm font-medium">{t}</span><span className="block text-sm text-muted">{sub}</span></span>
    <span className="flex items-center gap-2 text-xs text-muted">{when}{unread && <span className="size-2 rounded-full bg-brand" />}</span>
  </button>
)
export const Notifications = () => (
  <F tab="home" title="Notifications" nav={false}>
    <div className="flex gap-2 text-sm"><button className="min-h-11 rounded-full bg-ink px-4 text-canvas">All</button><button className="min-h-11 rounded-full border border-line px-4">Needs action</button><button className="min-h-11 rounded-full border border-line px-4">Unread</button></div>
    <List>
      <Note unread icon={<AlertTriangle size={16} />} tone="bg-warn-soft text-warn" t="Paraffin wax is low" sub="3.1 kg left, below your reorder level" when="2h" />
      <Note unread icon={<Clock size={16} />} tone="bg-bad-soft text-bad" t="GST credit expires in 12 days" sub="One supplier bill is still unpaid" when="5h" />
      <Note unread icon={<Gift size={16} />} tone="bg-brand-soft text-brand" t="Gift request needs approval" sub="Waiting for a second partner" when="1d" />
      <Note icon={<Hammer size={16} />} tone="bg-ok-soft text-ok" t="Batch is cured and ready" sub="Standard candle, move it to finished stock" when="2d" />
      <Note icon={<Receipt size={16} />} tone="bg-brand-soft text-brand" t="Invoice 0001 marked as paid" sub="Updated by a partner" when="3d" />
    </List>
    <Btn kind="ghost">Mark all as read</Btn>
  </F>
)
export const SearchScreen = () => (
  <F tab="home" title="Search" nav={false}>
    <div className="flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-3 text-sm text-muted"><SearchIcon size={16} />Items, products, invoices, suppliers</div>
    <div className="text-xs text-muted">Recent</div>
    <List><MenuRow icon={<Package size={18} />} t="Soy wax" /><MenuRow icon={<Receipt size={18} />} t="Invoice 0001" /><MenuRow icon={<Users size={18} />} t="Suppliers" /></List>
  </F>
)
