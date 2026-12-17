import { Canvas, Storyboard } from "tempo-sdk/canvas";
import {
  NavbarLight, NavbarDark, NavbarSearchLight, NavbarSearchDark, NavbarMenuLight, NavbarMenuDark, NavbarMenuMobileLight, NavbarMobileLight, NavbarMobileDark,
  FooterLight, FooterDark, FooterTabletLight, FooterTabletDark,
  FooterMobileLight, FooterMobileDark,
  FiltersTilesLight, FiltersTilesDark, FiltersTilesMobileLight,
  CollectionsLight, CollectionsLightAdded, CollectionsDark, CollectionsMobileLight,
  ProductLight, ProductDark, ProductMobileLight,
} from "./Themes";

// Columns: desktop x=0, tablet x=1540, mobile x=2400. Rows: light on top, dark below.
export default function NorthWebsiteCanvas() {
  return (
    <Canvas name="22 North Website" backgroundColor="#232323">
      <Storyboard id="navbar-light" name="Navbar · Light" component={NavbarLight} layout={{ x: 0, y: 318 }} />
      <Storyboard id="navbar-dark" name="Navbar · Dark" component={NavbarDark} layout={{ x: 0, y: 451 }} />
      <Storyboard id="navbar-mobile-light" name="Navbar · Mobile · Light" component={NavbarMobileLight} layout={{ x: 2400, y: 566 }} />
      <Storyboard id="navbar-mobile-dark" name="Navbar · Mobile · Dark" component={NavbarMobileDark} layout={{ x: 2400, y: 716 }} />

      <Storyboard id="footer-light" name="Footer · Light" component={FooterLight} layout={{ x: 0, y: 1000 }} />
      <Storyboard id="footer-tablet-light" name="Footer · Tablet · Light" component={FooterTabletLight} layout={{ x: 1540, y: 1000 }} />
      <Storyboard id="footer-mobile-light" name="Footer · Mobile · Light" component={FooterMobileLight} layout={{ x: 2400, y: 1000 }} />

      <Storyboard id="footer-dark" name="Footer · Dark" component={FooterDark} layout={{ x: 0, y: 2200 }} />
      <Storyboard id="footer-tablet-dark" name="Footer · Tablet · Dark" component={FooterTabletDark} layout={{ x: 1540, y: 2200 }} />
      <Storyboard id="footer-mobile-dark" name="Footer · Mobile · Dark" component={FooterMobileDark} layout={{ x: 2400, y: 2200 }} />
      <Storyboard id="filters-tiles-light" name="Filters · Photo tiles · Light" component={FiltersTilesLight} layout={{ x: 0, y: -940 }} />
      <Storyboard id="filters-tiles-dark" name="Filters · Photo tiles · Dark" component={FiltersTilesDark} layout={{ x: 1540, y: -940 }} />
      <Storyboard id="filters-tiles-mobile-light" name="Filters · Photo tiles · Mobile" component={FiltersTilesMobileLight} layout={{ x: 3165, y: -911 }} />
      <Storyboard id="navbar-search-light" name="Navbar · Search open · Light" component={NavbarSearchLight} layout={{ x: 0, y: 676 }} />
      <Storyboard id="navbar-search-dark" name="Navbar · Search open · Dark" component={NavbarSearchDark} layout={{ x: 0, y: 838 }} />
      <Storyboard id="navbar-menu-light" name="Navbar · Menu open · Light" component={NavbarMenuLight} layout={{ x: 1540, y: 318 }} />
      <Storyboard id="navbar-menu-dark" name="Navbar · Menu open · Dark" component={NavbarMenuDark} layout={{ x: 1540, y: 451 }} />
      <Storyboard id="navbar-menu-mobile-light" name="Navbar · Menu open · Mobile" component={NavbarMenuMobileLight} layout={{ x: 2400, y: 880 }} />
      <Storyboard id="collections-light" name="Collections · Light" component={CollectionsLight} layout={{ x: 0, y: 3500 }} />
      <Storyboard id="collections-added-light" name="Collections · Added to cart" component={CollectionsLightAdded} layout={{ x: 1540, y: 3500 }} />
      <Storyboard id="collections-dark" name="Collections · Dark" component={CollectionsDark} layout={{ x: -1540, y: 3500 }} />
      <Storyboard id="collections-mobile-light" name="Collections · Mobile" component={CollectionsMobileLight} layout={{ x: 3200, y: 3500 }} />
      <Storyboard id="product-light" name="Product · Light" component={ProductLight} layout={{ x: 0, y: 6500 }} />
      <Storyboard id="product-dark" name="Product · Dark" component={ProductDark} layout={{ x: -1540, y: 6500 }} />
      <Storyboard id="product-mobile-light" name="Product · Mobile" component={ProductMobileLight} layout={{ x: 1540, y: 6500 }} />
    </Canvas>
  );
}
