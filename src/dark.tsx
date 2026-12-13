import type { ReactNode } from 'react'
import { Shell, HomeBody, StockBody, MakeBody, SellBody } from './screens'
import * as f from './flows'
import * as f2 from './flows2'
import * as f3 from './flows3'

const D = ({ children }: { children: ReactNode }) => <div className="dark bg-canvas">{children}</div>

export const DarkHome = () => <D><Shell active="home" title="Home"><HomeBody /></Shell></D>
export const DarkStock = () => <D><Shell active="stock" title="Stock"><StockBody /></Shell></D>
export const DarkMake = () => <D><Shell active="make" title="Make"><MakeBody /></Shell></D>
export const DarkSell = () => <D><Shell active="sell" title="Sell"><SellBody /></Shell></D>
export const DarkMakeBlocked = () => <D><f.MakeBlocked /></D>
export const DarkInvoiceIssued = () => <D><f.InvoiceIssued /></D>
export const DarkCostExample = () => <D><f3.CostExampleCandle /></D>
export const DarkNewProduct = () => <D><f3.NewProductType /></D>
export const DarkReceiveError = () => <D><f.ReceiveError /></D>
export const DarkOffline = () => <D><f.Offline /></D>
export const DarkItcClock = () => <D><f2.ItcClock /></D>
export const DarkLogin = () => <D><f.Login /></D>
