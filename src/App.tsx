import { useEffect, lazy, Suspense } from 'react'
import { useRoute } from './app/ui'
import { useStatus, refresh, remote } from './app/store'
import { Toaster, go } from './app/ui'
import { HomePage, StockPage, AddItemPage, EditItemPage, ItemPage, MovePage, PlacesPage, EditPlacePage, PartnersPage, AddPartnerPage, PartnerPage, AddMoneyPage, MorePage, MakePage, LogBatchPage, SellPage, NewInvoicePage, InvoicePage, OfflineSalePage, BusinessPage, CostsPage, MoneyPage, AddCostPage, OwedPage, PayPage, ReportPage } from './app/pages'
import { ReturnPage, GiftPage, BillsPage, PayBillPage, ChannelsPage, CustomersPage, EditCustomerPage, SplitPage, GstPage, SalesReportPage, CustomerPage, SuppliersPage, SupplierPage, OrdersPage, NewOrderPage } from './app/pages2'
import { ProductsPage, ProductPage, ProductFormPage } from './app/products'
const Prototype = lazy(() => import('./Prototype'))

export default function App() {
  const path = useRoute().split('?')[0]
  const st = useStatus()
  useEffect(() => { if (!remote) return; refresh(); const f = () => { if (document.visibilityState === 'visible') refresh() }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])
  if (remote && st.loading) return <div role="status" className="grid min-h-dvh place-items-center bg-canvas text-sm text-muted">Loading your data</div>
  if (remote && st.error) return <div role="alert" className="grid min-h-dvh place-items-center bg-canvas p-6 text-center"><div className="max-w-sm space-y-3"><p className="font-medium text-bad">Could not load your data</p><p className="text-sm text-muted">{st.error}</p><p className="text-sm text-muted">If this says a table does not exist, run the SQL file in Supabase first.</p><button onClick={() => refresh()} className="min-h-11 rounded-xl border border-line px-4">Try again</button></div></div>
  const seg = path.split('/').filter(Boolean)
  let page
  if (path === '/demo') page = <div><button onClick={() => go('/')} className="m-3 rounded-xl border border-line px-4 py-2 text-sm">Back to the app</button><Suspense fallback={<div className="p-6 text-sm text-muted">Loading</div>}><Prototype /></Suspense></div>
  else if (path === '/') page = <HomePage path={path} />
  else if (path === '/stock') page = <StockPage path={path} />
  else if (path === '/stock/add') page = <AddItemPage path={path} />
  else if (path === '/stock/adjust') page = <GiftPage path={path} />
  else if (path === '/stock/move') page = <MovePage path={path} />
  else if (seg[0] === 'item' && seg[1] && seg[2] === 'edit') page = <EditItemPage path={path} id={seg[1]} />
  else if (seg[0] === 'item' && seg[1]) page = <ItemPage path={path} id={seg[1]} />
  else if (path === '/places') page = <PlacesPage path={path} />
  else if (seg[0] === 'places' && seg[1] && seg[2] === 'edit') page = <EditPlacePage path={path} id={seg[1]} />
  else if (seg[0] === 'sell' && seg[1] === 'customers' && seg[2] && !seg[3]) page = <CustomerPage path={path} id={seg[2]} />
  else if (path === '/more/suppliers') page = <SuppliersPage path={path} />
  else if (seg[0] === 'more' && seg[1] === 'suppliers' && seg[2]) page = <SupplierPage path={path} id={seg[2]} />
  else if (seg[0] === 'sell' && seg[1] === 'customers' && seg[2] && seg[3] === 'edit') page = <EditCustomerPage path={path} id={seg[2]} />
  else if (path === '/partners') page = <PartnersPage path={path} />
  else if (path === '/partners/add') page = <AddPartnerPage path={path} />
  else if (path === '/partners/money') page = <AddMoneyPage path={path} />
  else if (seg[0] === 'partners' && seg[1]) page = <PartnerPage path={path} id={seg[1]} />
  else if (path === '/make') page = <MakePage path={path} />
  else if (path === '/make/batch') page = <LogBatchPage path={path} />
  else if (path === '/sell') page = <SellPage path={path} />
  else if (path === '/products') page = <ProductsPage path={path} />
  else if (path === '/products/add') page = <ProductFormPage path={path} />
  else if (seg[0] === 'products' && seg[1] && seg[2] === 'edit') page = <ProductFormPage path={path} id={seg[1]} />
  else if (seg[0] === 'products' && seg[1]) page = <ProductPage path={path} id={seg[1]} />
  else if (path === '/sell/invoice') page = <NewInvoicePage path={path} />
  else if (seg[0] === 'sell' && seg[1] === 'invoice' && seg[2]) page = <InvoicePage path={path} id={seg[2]} />
  else if (path === '/sell/offline') page = <OfflineSalePage path={path} />
  else if (path === '/more/business') page = <BusinessPage path={path} />
  else if (path === '/report') page = <ReportPage path={path} />
  else if (path === '/money') page = <MoneyPage path={path} />
  else if (path === '/costs') page = <CostsPage path={path} />
  else if (path === '/costs/add') page = <AddCostPage path={path} />
  else if (path === '/owed') page = <OwedPage path={path} />
  else if (seg[0] === 'owed' && seg[1] === 'pay' && seg[2]) page = <PayPage path={path} id={seg[2]} />
  else if (path === '/sell/return') page = <ReturnPage path={path} />
  else if (path === '/bills') page = <BillsPage path={path} />
  else if (seg[0] === 'bills' && seg[1] === 'pay' && seg[2]) page = <PayBillPage path={path} id={seg[2]} />
  else if (path === '/sell/channels') page = <ChannelsPage path={path} />
  else if (path === '/sell/orders') page = <OrdersPage path={path} />
  else if (path === '/sell/order') page = <NewOrderPage path={path} />
  else if (path === '/sell/customers') page = <CustomersPage path={path} />
  else if (path === '/report/split') page = <SplitPage path={path} />
  else if (path === '/report/sales') page = <SalesReportPage path={path} />
  else if (path === '/report/gst') page = <GstPage path={path} />
  else if (path === '/more') page = <MorePage path={path} />
  else page = <HomePage path="/" />
  return <>{page}<Toaster /></>
}
