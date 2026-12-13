import { useRoute } from './app/ui'
import { Toaster, go } from './app/ui'
import { HomePage, StockPage, AddItemPage, ItemPage, ReceivePage, AdjustPage, MovePage, PlacesPage, AddPlacePage, PartnersPage, AddPartnerPage, PartnerPage, AddMoneyPage, SoonPage, MorePage } from './app/pages'
import Prototype from './Prototype'

export default function App() {
  const path = useRoute().split('?')[0]
  const seg = path.split('/').filter(Boolean)
  let page
  if (path === '/demo') page = <div><button onClick={() => go('/')} className="m-3 rounded-xl border border-line px-4 py-2 text-sm">Back to the app</button><Prototype /></div>
  else if (path === '/') page = <HomePage path={path} />
  else if (path === '/stock') page = <StockPage path={path} />
  else if (path === '/stock/add') page = <AddItemPage path={path} />
  else if (path === '/stock/receive') page = <ReceivePage path={path} />
  else if (path === '/stock/adjust') page = <AdjustPage path={path} />
  else if (path === '/stock/move') page = <MovePage path={path} />
  else if (seg[0] === 'item' && seg[1]) page = <ItemPage path={path} id={seg[1]} />
  else if (path === '/places') page = <PlacesPage path={path} />
  else if (path === '/places/add') page = <AddPlacePage path={path} />
  else if (path === '/partners') page = <PartnersPage path={path} />
  else if (path === '/partners/add') page = <AddPartnerPage path={path} />
  else if (path === '/partners/money') page = <AddMoneyPage path={path} />
  else if (seg[0] === 'partners' && seg[1]) page = <PartnerPage path={path} id={seg[1]} />
  else if (path === '/make') page = <SoonPage path={path} title="Make" text="Recipes and batches come next. They will use your stock and work out the cost of each candle." />
  else if (path === '/sell') page = <SoonPage path={path} title="Sell" text="Invoices with GST and offline sales come next." />
  else if (path === '/more') page = <MorePage path={path} />
  else page = <HomePage path="/" />
  return <>{page}<Toaster /></>
}
