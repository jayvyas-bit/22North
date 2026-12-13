import { ChannelsList, ChannelEditor, AddFeeRule, PriceLists, DealTerms, PurchaseEntry, SupplierPrices } from "../../../../src/flows4";
import { PartnersCapital, AddContribution, PartnerLedger, ProfitSplit } from "../../../../src/flows5";
import { Places, AddPlace, MoveStock, InTransit, StockByPlace, OfflineSale, SalesByState } from "../../../../src/flows6";
import { ExpensesEmpty, ExpensesList, AddExpense, RepeatingCosts, CostPerProduct } from "../../../../src/flows7";
import { OwedEmpty, OwedOverview, BillsWeOwe, RecordPayment, PartPaid } from "../../../../src/flows8";
import { ReturnsEmpty, ReturnsList, RecordReturn, CodTracker, CourierPayout } from "../../../../src/flows9";
import { Canvas, Storyboard } from "tempo-sdk/canvas";
import Home2 from "./Home";
import Stock2 from "./Stock";
import Make2 from "./Make";
import Sell2 from "./Sell";

import "../../../../src/index.css";
import { DarkHome, DarkStock, DarkMake, DarkSell, DarkMakeBlocked, DarkInvoiceIssued, DarkCostExample, DarkNewProduct, DarkReceiveError, DarkOffline, DarkItcClock, DarkLogin } from "../../../../src/dark";
import { ProductsList, ProductsEmpty, NewProductType, NewProductBasics, NewProductVariants, CostBuilderEmpty, AddCostSheet, CostExampleCandle, MarginExample, ProductDetailFull, CostHistory, ProductSaveError, CustomFieldsSetup } from "../../../../src/flows3";
import { ProductDetail, ChannelPricing, MarginView, CostMethod, SuppliersEmpty, SupplierDetail, CustomerForm, PurchaseBill, ItcClock, RetailPO, ConsignmentStock, Settlement, CreditNote, Challan, IncenseReceive, IncensePack, ActivityLog, BackupStatus } from "../../../../src/flows2";
import { MakeNoRecipes, MakeBlocked, MakeDone, BatchDetail, RecipeEditor, StockEmpty, ReceiveForm, ReceiveError, ReceiveDone, StockCount, LotRecall, SellEmpty, InvoiceFilled, InvoiceMissingHsn, InvoicePreview, InvoiceIssued, EwayBanner, MoreMenu, SettingsGst, ItemEditor, GiveawayList, GiveawayApproval, GiveawayOverBudget, FirstRun, Login, Offline, SyncConflict, ErrorState, Loading, Notifications, SearchScreen } from "../../../../src/flows";
export default function CoreScreensCanvas() {
  return (
    <Canvas name="Core Screens" backgroundColor="#232323">
      <Storyboard
        id="Home"
        component={Home2}
        layout={{ x: 0, y: 0 }}
      />
      <Storyboard
        id="Stock"
        component={Stock2}
        layout={{ x: 440, y: 0 }}
      />
      <Storyboard
        id="Make"
        component={Make2}
        layout={{ x: 880, y: 0 }}
      />
      <Storyboard
        id="Sell"
        component={Sell2}
        layout={{ x: 1320, y: 0 }}
      />
      <Storyboard id="MakeNoRecipes" component={MakeNoRecipes} layout={{ x: 0, y: 860 }} />
      <Storyboard id="MakeBlocked" component={MakeBlocked} layout={{ x: 440, y: 860 }} />
      <Storyboard id="MakeDone" component={MakeDone} layout={{ x: 880, y: 860 }} />
      <Storyboard id="BatchDetail" component={BatchDetail} layout={{ x: 1320, y: 860 }} />
      <Storyboard id="RecipeEditor" component={RecipeEditor} layout={{ x: 1760, y: 860 }} />
      <Storyboard id="StockEmpty" component={StockEmpty} layout={{ x: 0, y: 1720 }} />
      <Storyboard id="ReceiveForm" component={ReceiveForm} layout={{ x: 440, y: 1720 }} />
      <Storyboard id="ReceiveError" component={ReceiveError} layout={{ x: 880, y: 1720 }} />
      <Storyboard id="ReceiveDone" component={ReceiveDone} layout={{ x: 1320, y: 1720 }} />
      <Storyboard id="StockCount" component={StockCount} layout={{ x: 1760, y: 1720 }} />
      <Storyboard id="LotRecall" component={LotRecall} layout={{ x: 2200, y: 1720 }} />
      <Storyboard id="SellEmpty" component={SellEmpty} layout={{ x: 0, y: 2580 }} />
      <Storyboard id="InvoiceFilled" component={InvoiceFilled} layout={{ x: 440, y: 2580 }} />
      <Storyboard id="InvoiceMissingHsn" component={InvoiceMissingHsn} layout={{ x: 880, y: 2580 }} />
      <Storyboard id="InvoicePreview" component={InvoicePreview} layout={{ x: 1320, y: 2580 }} />
      <Storyboard id="InvoiceIssued" component={InvoiceIssued} layout={{ x: 1760, y: 2580 }} />
      <Storyboard id="EwayBanner" component={EwayBanner} layout={{ x: 2200, y: 2580 }} />
      <Storyboard id="MoreMenu" component={MoreMenu} layout={{ x: 0, y: 3440 }} />
      <Storyboard id="SettingsGst" component={SettingsGst} layout={{ x: 440, y: 3440 }} />
      <Storyboard id="ItemEditor" component={ItemEditor} layout={{ x: 880, y: 3440 }} />
      <Storyboard id="GiveawayList" component={GiveawayList} layout={{ x: 1320, y: 3440 }} />
      <Storyboard id="GiveawayApproval" component={GiveawayApproval} layout={{ x: 1760, y: 3440 }} />
      <Storyboard id="GiveawayOverBudget" component={GiveawayOverBudget} layout={{ x: 2200, y: 3440 }} />
      <Storyboard id="FirstRun" component={FirstRun} layout={{ x: 0, y: 4300 }} />
      <Storyboard id="Login" component={Login} layout={{ x: 440, y: 4300 }} />
      <Storyboard id="Offline" component={Offline} layout={{ x: 880, y: 4300 }} />
      <Storyboard id="SyncConflict" component={SyncConflict} layout={{ x: 1320, y: 4300 }} />
      <Storyboard id="ErrorState" component={ErrorState} layout={{ x: 1760, y: 4300 }} />
      <Storyboard id="Loading" component={Loading} layout={{ x: 2200, y: 4300 }} />
      <Storyboard id="ProductDetail" component={ProductDetail} layout={{ x: 0, y: 5160 }} />
      <Storyboard id="ChannelPricing" component={ChannelPricing} layout={{ x: 440, y: 5160 }} />
      <Storyboard id="MarginView" component={MarginView} layout={{ x: 880, y: 5160 }} />
      <Storyboard id="CostMethod" component={CostMethod} layout={{ x: 1320, y: 5160 }} />
      <Storyboard id="SuppliersEmpty" component={SuppliersEmpty} layout={{ x: 1760, y: 5160 }} />
      <Storyboard id="SupplierDetail" component={SupplierDetail} layout={{ x: 2200, y: 5160 }} />
      <Storyboard id="CustomerForm" component={CustomerForm} layout={{ x: 0, y: 6020 }} />
      <Storyboard id="PurchaseBill" component={PurchaseBill} layout={{ x: 440, y: 6020 }} />
      <Storyboard id="ItcClock" component={ItcClock} layout={{ x: 880, y: 6020 }} />
      <Storyboard id="RetailPO" component={RetailPO} layout={{ x: 1320, y: 6020 }} />
      <Storyboard id="ConsignmentStock" component={ConsignmentStock} layout={{ x: 1760, y: 6020 }} />
      <Storyboard id="Settlement" component={Settlement} layout={{ x: 2200, y: 6020 }} />
      <Storyboard id="CreditNote" component={CreditNote} layout={{ x: 0, y: 6880 }} />
      <Storyboard id="Challan" component={Challan} layout={{ x: 440, y: 6880 }} />
      <Storyboard id="IncenseReceive" component={IncenseReceive} layout={{ x: 880, y: 6880 }} />
      <Storyboard id="IncensePack" component={IncensePack} layout={{ x: 1320, y: 6880 }} />
      <Storyboard id="ActivityLog" component={ActivityLog} layout={{ x: 1760, y: 6880 }} />
      <Storyboard id="BackupStatus" component={BackupStatus} layout={{ x: 2200, y: 6880 }} />
      <Storyboard id="ProductsList" component={ProductsList} layout={{ x: 0, y: 7740 }} />
      <Storyboard id="ProductsEmpty" component={ProductsEmpty} layout={{ x: 440, y: 7740 }} />
      <Storyboard id="NewProductType" component={NewProductType} layout={{ x: 880, y: 7740 }} />
      <Storyboard id="NewProductBasics" component={NewProductBasics} layout={{ x: 1320, y: 7740 }} />
      <Storyboard id="NewProductVariants" component={NewProductVariants} layout={{ x: 1760, y: 7740 }} />
      <Storyboard id="CostBuilderEmpty" component={CostBuilderEmpty} layout={{ x: 2200, y: 7740 }} />
      <Storyboard id="AddCostSheet" component={AddCostSheet} layout={{ x: 0, y: 8600 }} />
      <Storyboard id="CostExampleCandle" component={CostExampleCandle} layout={{ x: 440, y: 8600 }} />
      <Storyboard id="MarginExample" component={MarginExample} layout={{ x: 880, y: 8600 }} />
      <Storyboard id="ProductDetailFull" component={ProductDetailFull} layout={{ x: 1320, y: 8600 }} />
      <Storyboard id="CostHistory" component={CostHistory} layout={{ x: 1760, y: 8600 }} />
      <Storyboard id="ProductSaveError" component={ProductSaveError} layout={{ x: 2200, y: 8600 }} />
      <Storyboard id="CustomFieldsSetup" component={CustomFieldsSetup} layout={{ x: 0, y: 9460 }} />
      <Storyboard id="DarkHome" component={DarkHome} layout={{ x: 0, y: 9460 }} />
      <Storyboard id="DarkStock" component={DarkStock} layout={{ x: 440, y: 9460 }} />
      <Storyboard id="DarkMake" component={DarkMake} layout={{ x: 880, y: 9460 }} />
      <Storyboard id="DarkSell" component={DarkSell} layout={{ x: 1320, y: 9460 }} />
      <Storyboard id="DarkMakeBlocked" component={DarkMakeBlocked} layout={{ x: 1760, y: 9460 }} />
      <Storyboard id="DarkInvoiceIssued" component={DarkInvoiceIssued} layout={{ x: 2200, y: 9460 }} />
      <Storyboard id="DarkCostExample" component={DarkCostExample} layout={{ x: 0, y: 10320 }} />
      <Storyboard id="DarkNewProduct" component={DarkNewProduct} layout={{ x: 440, y: 10320 }} />
      <Storyboard id="DarkReceiveError" component={DarkReceiveError} layout={{ x: 880, y: 10320 }} />
      <Storyboard id="DarkOffline" component={DarkOffline} layout={{ x: 1320, y: 10320 }} />
      <Storyboard id="DarkItcClock" component={DarkItcClock} layout={{ x: 1760, y: 10320 }} />
      <Storyboard id="DarkLogin" component={DarkLogin} layout={{ x: 2200, y: 10320 }} />
      <Storyboard id="Notifications" component={Notifications} layout={{ x: 0, y: 11180 }} />
      <Storyboard id="SearchScreen" component={SearchScreen} layout={{ x: 440, y: 11180 }} />
      <Storyboard id="ChannelsList" component={ChannelsList} layout={{ x: 0, y: 12040 }} />
      <Storyboard id="ChannelEditor" component={ChannelEditor} layout={{ x: 440, y: 12040 }} />
      <Storyboard id="AddFeeRule" component={AddFeeRule} layout={{ x: 880, y: 12040 }} />
      <Storyboard id="PriceLists" component={PriceLists} layout={{ x: 1320, y: 12040 }} />
      <Storyboard id="DealTerms" component={DealTerms} layout={{ x: 1760, y: 12040 }} />
      <Storyboard id="PurchaseEntry" component={PurchaseEntry} layout={{ x: 2200, y: 12040 }} />
      <Storyboard id="SupplierPrices" component={SupplierPrices} layout={{ x: 2640, y: 12040 }} />
      <Storyboard id="PartnersCapital" component={PartnersCapital} layout={{ x: 0, y: 12900 }} />
      <Storyboard id="AddContribution" component={AddContribution} layout={{ x: 440, y: 12900 }} />
      <Storyboard id="PartnerLedger" component={PartnerLedger} layout={{ x: 880, y: 12900 }} />
      <Storyboard id="ProfitSplit" component={ProfitSplit} layout={{ x: 1320, y: 12900 }} />
      <Storyboard id="Places" component={Places} layout={{ x: 0, y: 13760 }} />
      <Storyboard id="AddPlace" component={AddPlace} layout={{ x: 440, y: 13760 }} />
      <Storyboard id="MoveStock" component={MoveStock} layout={{ x: 880, y: 13760 }} />
      <Storyboard id="InTransit" component={InTransit} layout={{ x: 1320, y: 13760 }} />
      <Storyboard id="StockByPlace" component={StockByPlace} layout={{ x: 1760, y: 13760 }} />
      <Storyboard id="OfflineSale" component={OfflineSale} layout={{ x: 2200, y: 13760 }} />
      <Storyboard id="ExpensesEmpty" component={ExpensesEmpty} layout={{ x: 0, y: 14620 }} />
      <Storyboard id="ExpensesList" component={ExpensesList} layout={{ x: 440, y: 14620 }} />
      <Storyboard id="AddExpense" component={AddExpense} layout={{ x: 880, y: 14620 }} />
      <Storyboard id="RepeatingCosts" component={RepeatingCosts} layout={{ x: 1320, y: 14620 }} />
      <Storyboard id="CostPerProduct" component={CostPerProduct} layout={{ x: 1760, y: 14620 }} />
      <Storyboard id="OwedEmpty" component={OwedEmpty} layout={{ x: 0, y: 15480 }} />
      <Storyboard id="OwedOverview" component={OwedOverview} layout={{ x: 440, y: 15480 }} />
      <Storyboard id="BillsWeOwe" component={BillsWeOwe} layout={{ x: 880, y: 15480 }} />
      <Storyboard id="RecordPayment" component={RecordPayment} layout={{ x: 1320, y: 15480 }} />
      <Storyboard id="PartPaid" component={PartPaid} layout={{ x: 1760, y: 15480 }} />
      <Storyboard id="ReturnsEmpty" component={ReturnsEmpty} layout={{ x: 0, y: 16340 }} />
      <Storyboard id="ReturnsList" component={ReturnsList} layout={{ x: 440, y: 16340 }} />
      <Storyboard id="RecordReturn" component={RecordReturn} layout={{ x: 880, y: 16340 }} />
      <Storyboard id="CodTracker" component={CodTracker} layout={{ x: 1320, y: 16340 }} />
      <Storyboard id="CourierPayout" component={CourierPayout} layout={{ x: 1760, y: 16340 }} />
      <Storyboard id="SalesByState" component={SalesByState} layout={{ x: 2640, y: 13760 }} />
    </Canvas>
  );
}
