import { CheckoutLight, CheckoutMobile, CheckoutCod, CheckoutErrors, CheckoutFailed, CheckoutEmpty, CartOpen, CartEmpty, CartMobile, AboutLight, AboutDark, AboutMobile, AdminOrders, AdminSignIn, AdminDenied, WaitingLight, WaitingMobile, NotFoundMobile, NotFoundDark, CareLight, PrivacyLight, ShippingMobile } from "./CommercePages";
import { Canvas, Storyboard } from "tempo-sdk/canvas";
import Loader from "../../../../website/src/site/Loader";
import loaderImg from "./assets/candle-22n.webp";
import loaderImg2 from "./assets/incense-lit.jpg";
import loaderImg3 from "./assets/terracotta.jpg";
const srcOf = (m: unknown) => (typeof m === "string" ? m : (m as { src: string }).src);
const LoaderPreview = () => <div style={{ position: "relative", width: 1000, height: 640, overflow: "hidden" }}><Loader preview images={[srcOf(loaderImg), srcOf(loaderImg2), srcOf(loaderImg3)]} /></div>;
import {
  NavbarLight, NavbarDark, NavbarSearchLight, NavbarSearchDark, NavbarMenuLight, NavbarMenuDark, NavbarMenuMobileLight, NavbarMobileLight, NavbarMobileDark,
  FooterLight, FooterDark, FooterTabletLight, FooterTabletDark,
  FooterMobileLight, FooterMobileDark,
  FiltersTilesLight, FiltersTilesDark, FiltersTilesMobileLight,
  CollectionsLight, CollectionsLightAdded, CollectionsDark, CollectionsMobileLight,
  ProductLight, ProductDark, ProductMobileLight, ProductSoldOutLight as SoldOutLight, ProductSoldOutMobile as SoldOutMobile, ProductLowStockLight as LowStockLight, CollectionsW1280, CollectionsW1366, CollectionsW1440, CollectionsW1528, CollectionsW1728, CollectionsW1920, CollectionsW2560 } from "./Themes";
import {
  ContactLight, ContactMobile, TrackLight, TrackMobile, SearchLight, FindLight, FindMobile, CraftLight,
  HomeLight, HomeDark, HomeMobile, PlacedLight, PlacedDark, NotFoundLight, InfoLight, SignInLight, AccountLight,
} from "./ContentPages";
import Labelhome_light from "./Labelhome_light";
import Labelnavbar_light from "./Labelnavbar_light";
import Labelfooter_light from "./Labelfooter_light";
import Labelfilters_tiles_light from "./Labelfilters_tiles_light";
import Labelproduct_light from "./Labelproduct_light";
import Labelcartopen from "./Labelcartopen";
import Labelplaced_light from "./Labelplaced_light";
import Labelsignin_light from "./Labelsignin_light";
import Labelsearch_light from "./Labelsearch_light";
import Labelaboutlight from "./Labelaboutlight";
import Labelinfo_light from "./Labelinfo_light";
import Labelnotfound_light from "./Labelnotfound_light";
import Labeladminorders from "./Labeladminorders";

// Flows top to bottom: Chrome, Shop, Cart and checkout, Order, Account, Content, Info, 404, Admin. Columns x=0, 1540, 3080, 4620.
export default function NorthWebsiteCanvas() {
  return (
    <Canvas name="22 North Website" backgroundColor="#232323">
      <Storyboard id="loader" name="Loading screen" component={LoaderPreview} layout={{ x: -1160, y: 300 }} />
      <Storyboard id="home-light" name="Home · Light" component={HomeLight} layout={{ x: 0, y: 300 }} />
      <Storyboard id="home-dark" name="Home · Dark" component={HomeDark} layout={{ x: 1560, y: 300 }} />
      <Storyboard id="home-mobile" name="Home · Mobile" component={HomeMobile} layout={{ x: 3120, y: 300 }} />
      <Storyboard id="navbar-light" name="Navbar · Light" component={NavbarLight} layout={{ x: 0, y: 6400 }} />
      <Storyboard id="navbar-dark" name="Navbar · Dark" component={NavbarDark} layout={{ x: 1560, y: 6400 }} />
      <Storyboard id="navbar-mobile-light" name="Navbar · Mobile · Light" component={NavbarMobileLight} layout={{ x: 3120, y: 6400 }} />
      <Storyboard id="navbar-mobile-dark" name="Navbar · Mobile · Dark" component={NavbarMobileDark} layout={{ x: 4680, y: 6400 }} />

      <Storyboard id="footer-light" name="Footer · Light" component={FooterLight} layout={{ x: 0, y: 9200 }} />
      <Storyboard id="footer-tablet-light" name="Footer · Tablet · Light" component={FooterTabletLight} layout={{ x: 1560, y: 9200 }} />
      <Storyboard id="footer-mobile-light" name="Footer · Mobile · Light" component={FooterMobileLight} layout={{ x: 3120, y: 9200 }} />

      <Storyboard id="footer-dark" name="Footer · Dark" component={FooterDark} layout={{ x: 0, y: 10700 }} />
      <Storyboard id="footer-tablet-dark" name="Footer · Tablet · Dark" component={FooterTabletDark} layout={{ x: 1560, y: 10700 }} />
      <Storyboard id="footer-mobile-dark" name="Footer · Mobile · Dark" component={FooterMobileDark} layout={{ x: 3120, y: 10700 }} />
      <Storyboard id="filters-tiles-light" name="Filters · Photo tiles · Light" component={FiltersTilesLight} layout={{ x: 0, y: 12500 }} />
      <Storyboard id="filters-tiles-dark" name="Filters · Photo tiles · Dark" component={FiltersTilesDark} layout={{ x: 1560, y: 12500 }} />
      <Storyboard id="filters-tiles-mobile-light" name="Filters · Photo tiles · Mobile" component={FiltersTilesMobileLight} layout={{ x: 3120, y: 12500 }} />
      <Storyboard id="navbar-search-light" name="Navbar · Search open · Light" component={NavbarSearchLight} layout={{ x: 0, y: 6900 }} />
      <Storyboard id="navbar-search-dark" name="Navbar · Search open · Dark" component={NavbarSearchDark} layout={{ x: 1560, y: 6900 }} />
      <Storyboard id="navbar-menu-light" name="Navbar · Menu open · Light" component={NavbarMenuLight} layout={{ x: 3120, y: 6900 }} />
      <Storyboard id="navbar-menu-dark" name="Navbar · Menu open · Dark" component={NavbarMenuDark} layout={{ x: 4680, y: 6900 }} />
      <Storyboard id="navbar-menu-mobile-light" name="Navbar · Menu open · Mobile" component={NavbarMenuMobileLight} layout={{ x: 0, y: 7800 }} />
      <Storyboard id="collections-light" name="Collections · Light" component={CollectionsLight} layout={{ x: 0, y: 14000 }} />
      <Storyboard id="collections-added-light" name="Collections · Added to cart" component={CollectionsLightAdded} layout={{ x: 1560, y: 14000 }} />
      <Storyboard id="collections-dark" name="Collections · Dark" component={CollectionsDark} layout={{ x: 3120, y: 14000 }} />
      <Storyboard id="collections-mobile-light" name="Collections · Mobile" component={CollectionsMobileLight} layout={{ x: 4680, y: 14000 }} />
      <Storyboard id="collections-1280" name="Collections · 1280" component={CollectionsW1280} layout={{ x: 0, y: 17000 }} />
      <Storyboard id="collections-1366" name="Collections · 1366" component={CollectionsW1366} layout={{ x: 1440, y: 17000 }} />
      <Storyboard id="collections-1440" name="Collections · 1440" component={CollectionsW1440} layout={{ x: 2966, y: 17000 }} />
      <Storyboard id="collections-1528" name="Collections · 1528" component={CollectionsW1528} layout={{ x: 4566, y: 17000 }} />
      <Storyboard id="collections-1728" name="Collections · 1728" component={CollectionsW1728} layout={{ x: 6254, y: 17000 }} />
      <Storyboard id="collections-1920" name="Collections · 1920" component={CollectionsW1920} layout={{ x: 8142, y: 17000 }} />
      <Storyboard id="collections-2560" name="Collections · 2560" component={CollectionsW2560} layout={{ x: 10222, y: 17000 }} />
      <Storyboard id="product-light" name="Product · Light" component={ProductLight} layout={{ x: 0, y: 17900 }} />
      <Storyboard id="product-dark" name="Product · Dark" component={ProductDark} layout={{ x: 1560, y: 17900 }} />
      <Storyboard id="product-mobile-light" name="Product · Mobile" component={ProductMobileLight} layout={{ x: 3120, y: 17900 }} />
      <Storyboard id="contact-light" name="Contact · Light" component={ContactLight} layout={{ x: 0, y: 52700 }} />
      <Storyboard id="contact-mobile" name="Contact · Mobile" component={ContactMobile} layout={{ x: 1560, y: 52700 }} />
      <Storyboard id="track-light" name="Track order · Light" component={TrackLight} layout={{ x: 1560, y: 35985 }} />
      <Storyboard id="track-mobile" name="Track order · Mobile" component={TrackMobile} layout={{ x: 3120, y: 35500 }} />
      <Storyboard id="search-light" name="Search results" component={SearchLight} layout={{ x: 0, y: 40300 }} />
      <Storyboard id="find-light" name="Find your scent · Light" component={FindLight} layout={{ x: 1560, y: 40300 }} />
      <Storyboard id="find-mobile" name="Find your scent · Mobile" component={FindMobile} layout={{ x: 3120, y: 40300 }} />
      <Storyboard id="craft-light" name="The craft" component={CraftLight} layout={{ x: 0, y: 48400 }} />
      <Storyboard id="placed-light" name="Order placed · Light" component={PlacedLight} layout={{ x: 0, y: 33700 }} />
      <Storyboard id="placed-dark" name="Order placed · Dark" component={PlacedDark} layout={{ x: 1560, y: 33700 }} />
      <Storyboard id="notfound-light" name="404" component={NotFoundLight} layout={{ x: 0, y: 62900 }} />
      <Storyboard id="info-light" name="Info page · Shipping" component={InfoLight} layout={{ x: 0, y: 56400 }} />
      <Storyboard id="signin-light" name="Account · Sign in" component={SignInLight} layout={{ x: 0, y: 38200 }} />
      <Storyboard id="account-light" name="Account · Orders" component={AccountLight} layout={{ x: 1560, y: 38200 }} />
      <Storyboard id="checkoutlight" name="Checkout · Light" component={CheckoutLight} layout={{ x: 0, y: 27600 }} />
      <Storyboard id="checkoutmobile" name="Checkout · Mobile" component={CheckoutMobile} layout={{ x: 1560, y: 27600 }} />
      <Storyboard id="checkoutcod" name="Checkout · Cash on delivery" component={CheckoutCod} layout={{ x: 3120, y: 27600 }} />
      <Storyboard id="checkouterrors" name="Checkout · Field errors" component={CheckoutErrors} layout={{ x: 0, y: 30800 }} />
      <Storyboard id="checkoutfailed" name="Checkout · Payment failed" component={CheckoutFailed} layout={{ x: 1560, y: 30800 }} />
      <Storyboard id="checkoutempty" name="Checkout · Empty cart" component={CheckoutEmpty} layout={{ x: 3120, y: 30800 }} />
      <Storyboard id="cartopen" name="Cart drawer · Open" component={CartOpen} layout={{ x: 0, y: 25800 }} />
      <Storyboard id="cartempty" name="Cart drawer · Empty" component={CartEmpty} layout={{ x: 1560, y: 25800 }} />
      <Storyboard id="cartmobile" name="Cart drawer · Mobile" component={CartMobile} layout={{ x: 3120, y: 25800 }} />
      <Storyboard id="aboutlight" name="About · Light" component={AboutLight} layout={{ x: 0, y: 43200 }} />
      <Storyboard id="aboutdark" name="About · Dark" component={AboutDark} layout={{ x: 1560, y: 43200 }} />
      <Storyboard id="aboutmobile" name="About · Mobile" component={AboutMobile} layout={{ x: 3120, y: 43200 }} />
      <Storyboard id="soldoutlight" name="Product · Sold out · Notify me" component={SoldOutLight} layout={{ x: 0, y: 21700 }} />
      <Storyboard id="soldoutmobile" name="Product · Sold out · Mobile" component={SoldOutMobile} layout={{ x: 1560, y: 21700 }} />
      <Storyboard id="lowstocklight" name="Product · Low stock" component={LowStockLight} layout={{ x: 3120, y: 21700 }} />
      <Storyboard id="adminorders" name="Admin · Orders" component={AdminOrders} layout={{ x: 0, y: 65000 }} />
      <Storyboard id="adminsignin" name="Admin · Sign in" component={AdminSignIn} layout={{ x: 1560, y: 65000 }} />
      <Storyboard id="admindenied" name="Admin · Not allowed" component={AdminDenied} layout={{ x: 3120, y: 65000 }} />
      <Storyboard id="waitinglight" name="Order · Waiting for payment" component={WaitingLight} layout={{ x: 3120, y: 33700 }} />
      <Storyboard id="waitingmobile" name="Order · Waiting · Mobile" component={WaitingMobile} layout={{ x: 0, y: 35500 }} />
      <Storyboard id="notfoundmobile" name="404 · Mobile" component={NotFoundMobile} layout={{ x: 3120, y: 62900 }} />
      <Storyboard id="notfounddark" name="404 · Dark" component={NotFoundDark} layout={{ x: 1560, y: 62900 }} />

      <Storyboard id="carelight" name="Info · Care and safety" component={CareLight} layout={{ x: 1560, y: 56400 }} />
      <Storyboard id="privacylight" name="Info · Privacy" component={PrivacyLight} layout={{ x: 3120, y: 56400 }} />
      <Storyboard id="shippingmobile" name="Info · Shipping · Mobile" component={ShippingMobile} layout={{ x: 0, y: 59200 }} />
      <Storyboard
        id="Labelhome_light"
        component={Labelhome_light}
        layout={{ x: -736, y: 300 }}
      />
      <Storyboard
        id="Labelnavbar_light"
        component={Labelnavbar_light}
        layout={{ x: -736, y: 6400 }}
      />
      <Storyboard
        id="Labelfooter_light"
        component={Labelfooter_light}
        layout={{ x: -736, y: 9200 }}
      />
      <Storyboard
        id="Labelfilters_tiles_light"
        component={Labelfilters_tiles_light}
        layout={{ x: -736, y: 12500 }}
      />
      <Storyboard
        id="Labelproduct_light"
        component={Labelproduct_light}
        layout={{ x: -736, y: 17900 }}
      />
      <Storyboard
        id="Labelcartopen"
        component={Labelcartopen}
        layout={{ x: -736, y: 25800 }}
      />
      <Storyboard
        id="Labelplaced_light"
        component={Labelplaced_light}
        layout={{ x: -736, y: 33700 }}
      />
      <Storyboard
        id="Labelsignin_light"
        component={Labelsignin_light}
        layout={{ x: -736, y: 38200 }}
      />
      <Storyboard
        id="Labelsearch_light"
        component={Labelsearch_light}
        layout={{ x: -736, y: 40300 }}
      />
      <Storyboard
        id="Labelaboutlight"
        component={Labelaboutlight}
        layout={{ x: -736, y: 43200 }}
      />
      <Storyboard
        id="Labelinfo_light"
        component={Labelinfo_light}
        layout={{ x: -736, y: 56400 }}
      />
      <Storyboard
        id="Labelnotfound_light"
        component={Labelnotfound_light}
        layout={{ x: -736, y: 62900 }}
      />
      <Storyboard
        id="Labeladminorders"
        component={Labeladminorders}
        layout={{ x: -736, y: 65000 }}
      />
    </Canvas>
  );
}
