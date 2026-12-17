import { CheckoutLight, CheckoutMobile, CheckoutCod, CheckoutErrors, CheckoutFailed, CheckoutEmpty, CartOpen, CartEmpty, CartMobile, AboutLight, AboutDark, AboutMobile, AdminOrders, AdminSignIn, AdminDenied, WaitingLight, WaitingMobile, NotFoundMobile, NotFoundDark, GiftingLight, GiftingMobile, CareLight, PrivacyLight, ShippingMobile } from "./CommercePages";
import { Canvas, Storyboard } from "tempo-sdk/canvas";
import {
  NavbarLight, NavbarDark, NavbarSearchLight, NavbarSearchDark, NavbarMenuLight, NavbarMenuDark, NavbarMenuMobileLight, NavbarMobileLight, NavbarMobileDark,
  FooterLight, FooterDark, FooterTabletLight, FooterTabletDark,
  FooterMobileLight, FooterMobileDark,
  FiltersTilesLight, FiltersTilesDark, FiltersTilesMobileLight,
  CollectionsLight, CollectionsLightAdded, CollectionsDark, CollectionsMobileLight,
  ProductLight, ProductDark, ProductMobileLight, ProductSoldOutLight as SoldOutLight, ProductSoldOutMobile as SoldOutMobile, ProductLowStockLight as LowStockLight,
} from "./Themes";
import {
  ContactLight, ContactMobile, TrackLight, TrackMobile, SearchLight, FindLight, FindMobile, CraftLight,
  HomeLight, HomeDark, HomeMobile, PlacedLight, PlacedDark, NotFoundLight, InfoLight, SignInLight, AccountLight,
} from "./ContentPages";

// Flows top to bottom: Chrome, Shop, Cart and checkout, Order, Account, Content, Info, 404, Admin. Columns x=0, 1540, 3080, 4620.
export default function NorthWebsiteCanvas() {
  return (
    <Canvas name="22 North Website" backgroundColor="#232323">
      <Storyboard id="home-light" name="Home · Light" component={HomeLight} layout={{ x: 0, y: -2200 }} />
      <Storyboard id="home-dark" name="Home · Dark" component={HomeDark} layout={{ x: 1540, y: -2200 }} />
      <Storyboard id="home-mobile" name="Home · Mobile" component={HomeMobile} layout={{ x: 3080, y: -2200 }} />
      <Storyboard id="navbar-light" name="Navbar · Light" component={NavbarLight} layout={{ x: 0, y: 0 }} />
      <Storyboard id="navbar-dark" name="Navbar · Dark" component={NavbarDark} layout={{ x: 1540, y: 0 }} />
      <Storyboard id="navbar-mobile-light" name="Navbar · Mobile · Light" component={NavbarMobileLight} layout={{ x: 3080, y: 0 }} />
      <Storyboard id="navbar-mobile-dark" name="Navbar · Mobile · Dark" component={NavbarMobileDark} layout={{ x: 4620, y: 0 }} />

      <Storyboard id="footer-light" name="Footer · Light" component={FooterLight} layout={{ x: 0, y: 1200 }} />
      <Storyboard id="footer-tablet-light" name="Footer · Tablet · Light" component={FooterTabletLight} layout={{ x: 1540, y: 1200 }} />
      <Storyboard id="footer-mobile-light" name="Footer · Mobile · Light" component={FooterMobileLight} layout={{ x: 3080, y: 1200 }} />

      <Storyboard id="footer-dark" name="Footer · Dark" component={FooterDark} layout={{ x: 0, y: 2500 }} />
      <Storyboard id="footer-tablet-dark" name="Footer · Tablet · Dark" component={FooterTabletDark} layout={{ x: 1540, y: 2500 }} />
      <Storyboard id="footer-mobile-dark" name="Footer · Mobile · Dark" component={FooterMobileDark} layout={{ x: 3080, y: 2500 }} />
      <Storyboard id="filters-tiles-light" name="Filters · Photo tiles · Light" component={FiltersTilesLight} layout={{ x: 0, y: 3900 }} />
      <Storyboard id="filters-tiles-dark" name="Filters · Photo tiles · Dark" component={FiltersTilesDark} layout={{ x: 1540, y: 3900 }} />
      <Storyboard id="filters-tiles-mobile-light" name="Filters · Photo tiles · Mobile" component={FiltersTilesMobileLight} layout={{ x: 3080, y: 3900 }} />
      <Storyboard id="navbar-search-light" name="Navbar · Search open · Light" component={NavbarSearchLight} layout={{ x: 0, y: 300 }} />
      <Storyboard id="navbar-search-dark" name="Navbar · Search open · Dark" component={NavbarSearchDark} layout={{ x: 1540, y: 300 }} />
      <Storyboard id="navbar-menu-light" name="Navbar · Menu open · Light" component={NavbarMenuLight} layout={{ x: 3080, y: 300 }} />
      <Storyboard id="navbar-menu-dark" name="Navbar · Menu open · Dark" component={NavbarMenuDark} layout={{ x: 4620, y: 300 }} />
      <Storyboard id="navbar-menu-mobile-light" name="Navbar · Menu open · Mobile" component={NavbarMenuMobileLight} layout={{ x: 0, y: 700 }} />
      <Storyboard id="collections-light" name="Collections · Light" component={CollectionsLight} layout={{ x: 0, y: 5400 }} />
      <Storyboard id="collections-added-light" name="Collections · Added to cart" component={CollectionsLightAdded} layout={{ x: 1540, y: 5400 }} />
      <Storyboard id="collections-dark" name="Collections · Dark" component={CollectionsDark} layout={{ x: 3080, y: 5400 }} />
      <Storyboard id="collections-mobile-light" name="Collections · Mobile" component={CollectionsMobileLight} layout={{ x: 4620, y: 5400 }} />
      <Storyboard id="product-light" name="Product · Light" component={ProductLight} layout={{ x: 0, y: 8600 }} />
      <Storyboard id="product-dark" name="Product · Dark" component={ProductDark} layout={{ x: 1540, y: 8600 }} />
      <Storyboard id="product-mobile-light" name="Product · Mobile" component={ProductMobileLight} layout={{ x: 3080, y: 8600 }} />
      <Storyboard id="contact-light" name="Contact · Light" component={ContactLight} layout={{ x: 0, y: 33100 }} />
      <Storyboard id="contact-mobile" name="Contact · Mobile" component={ContactMobile} layout={{ x: 1540, y: 33100 }} />
      <Storyboard id="track-light" name="Track order · Light" component={TrackLight} layout={{ x: 1540, y: 23400 }} />
      <Storyboard id="track-mobile" name="Track order · Mobile" component={TrackMobile} layout={{ x: 3080, y: 23400 }} />
      <Storyboard id="search-light" name="Search results" component={SearchLight} layout={{ x: 0, y: 14000 }} />
      <Storyboard id="find-light" name="Find your scent · Light" component={FindLight} layout={{ x: 1540, y: 14000 }} />
      <Storyboard id="find-mobile" name="Find your scent · Mobile" component={FindMobile} layout={{ x: 3080, y: 14000 }} />
      <Storyboard id="craft-light" name="The craft" component={CraftLight} layout={{ x: 0, y: 30000 }} />
      <Storyboard id="placed-light" name="Order placed · Light" component={PlacedLight} layout={{ x: 0, y: 21800 }} />
      <Storyboard id="placed-dark" name="Order placed · Dark" component={PlacedDark} layout={{ x: 1540, y: 21800 }} />
      <Storyboard id="notfound-light" name="404" component={NotFoundLight} layout={{ x: 0, y: 38200 }} />
      <Storyboard id="info-light" name="Info page · Shipping" component={InfoLight} layout={{ x: 0, y: 35200 }} />
      <Storyboard id="signin-light" name="Account · Sign in" component={SignInLight} layout={{ x: 0, y: 25400 }} />
      <Storyboard id="account-light" name="Account · Orders" component={AccountLight} layout={{ x: 1540, y: 25400 }} />
      <Storyboard id="checkoutlight" name="Checkout · Light" component={CheckoutLight} layout={{ x: 0, y: 18100 }} />
      <Storyboard id="checkoutmobile" name="Checkout · Mobile" component={CheckoutMobile} layout={{ x: 1540, y: 18100 }} />
      <Storyboard id="checkoutcod" name="Checkout · Cash on delivery" component={CheckoutCod} layout={{ x: 3080, y: 18100 }} />
      <Storyboard id="checkouterrors" name="Checkout · Field errors" component={CheckoutErrors} layout={{ x: 0, y: 20200 }} />
      <Storyboard id="checkoutfailed" name="Checkout · Payment failed" component={CheckoutFailed} layout={{ x: 1540, y: 20200 }} />
      <Storyboard id="checkoutempty" name="Checkout · Empty cart" component={CheckoutEmpty} layout={{ x: 3080, y: 20200 }} />
      <Storyboard id="cartopen" name="Cart drawer · Open" component={CartOpen} layout={{ x: 0, y: 16000 }} />
      <Storyboard id="cartempty" name="Cart drawer · Empty" component={CartEmpty} layout={{ x: 1540, y: 16000 }} />
      <Storyboard id="cartmobile" name="Cart drawer · Mobile" component={CartMobile} layout={{ x: 3080, y: 16000 }} />
      <Storyboard id="aboutlight" name="About · Light" component={AboutLight} layout={{ x: 0, y: 26900 }} />
      <Storyboard id="aboutdark" name="About · Dark" component={AboutDark} layout={{ x: 1540, y: 26900 }} />
      <Storyboard id="aboutmobile" name="About · Mobile" component={AboutMobile} layout={{ x: 3080, y: 26900 }} />
      <Storyboard id="soldoutlight" name="Product · Sold out · Notify me" component={SoldOutLight} layout={{ x: 0, y: 11800 }} />
      <Storyboard id="soldoutmobile" name="Product · Sold out · Mobile" component={SoldOutMobile} layout={{ x: 1540, y: 11800 }} />
      <Storyboard id="lowstocklight" name="Product · Low stock" component={LowStockLight} layout={{ x: 3080, y: 11800 }} />
      <Storyboard id="adminorders" name="Admin · Orders" component={AdminOrders} layout={{ x: 0, y: 39800 }} />
      <Storyboard id="adminsignin" name="Admin · Sign in" component={AdminSignIn} layout={{ x: 1540, y: 39800 }} />
      <Storyboard id="admindenied" name="Admin · Not allowed" component={AdminDenied} layout={{ x: 3080, y: 39800 }} />
      <Storyboard id="waitinglight" name="Order · Waiting for payment" component={WaitingLight} layout={{ x: 3080, y: 21800 }} />
      <Storyboard id="waitingmobile" name="Order · Waiting · Mobile" component={WaitingMobile} layout={{ x: 0, y: 23400 }} />
      <Storyboard id="notfoundmobile" name="404 · Mobile" component={NotFoundMobile} layout={{ x: 3080, y: 38200 }} />
      <Storyboard id="notfounddark" name="404 · Dark" component={NotFoundDark} layout={{ x: 1540, y: 38200 }} />
      <Storyboard id="giftinglight" name="Gifting · Light" component={GiftingLight} layout={{ x: 1540, y: 30000 }} />
      <Storyboard id="giftingmobile" name="Gifting · Mobile" component={GiftingMobile} layout={{ x: 3080, y: 30000 }} />
      <Storyboard id="carelight" name="Info · Care and safety" component={CareLight} layout={{ x: 1540, y: 35200 }} />
      <Storyboard id="privacylight" name="Info · Privacy" component={PrivacyLight} layout={{ x: 3080, y: 35200 }} />
      <Storyboard id="shippingmobile" name="Info · Shipping · Mobile" component={ShippingMobile} layout={{ x: 0, y: 36700 }} />
    </Canvas>
  );
}
