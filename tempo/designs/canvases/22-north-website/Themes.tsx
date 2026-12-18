import Footer from "./Storyboard1";
import Navbar from "./Navbar";
import FiltersTiles from "./Filters";
import CollectionsPage from "./CollectionsPage";
import ProductPage from "./ProductPage";
import FooterLit from "./FooterLit";

// One component per mode and breakpoint, so each can sit on its own artboard.
const light = { "--cream": "#F9F4E8", "--navy": "#241C17", "--ember": "#E0A010" } as React.CSSProperties;
const dark = { "--cream": "#241C17", "--navy": "#F3E9D6", "--ember": "#FCB414" } as React.CSSProperties;
const navLight = {} as React.CSSProperties;
const navDark = { "--navy": "#F3E9D6", "--bg": "#241C17", "--on": "#241C17", "--pill": "#40332B", "--page": "#150F0C" } as React.CSSProperties;

const css = `
.fm .nf-info a { text-decoration-color: color-mix(in srgb, var(--navy) 40%, transparent); }
.fm .nf-art path[fill="#ffffff"] { fill: var(--cream); }
.fm linearGradient stop, .fm radialGradient stop { stop-color: #f5b020; }
`;

const F = (mode: React.CSSProperties, width: number) => () => (
  <div className="fm" style={{ width }}>
    <style>{css}</style>
    <Footer style={{ ...mode, width }} />
  </div>
);
const gut = (w: number) => ({ "--gutter": `${Math.max(16, Math.min(48, w * 0.03))}px` } as React.CSSProperties);
const N = (mode: React.CSSProperties, width: number) => () => <Navbar style={{ ...mode, ...gut(width), width }} />;

export const FooterLight = F(light, 1440);
export const FooterDark = F(dark, 1440);
export const FooterTabletLight = F(light, 768);
export const FooterTabletDark = F(dark, 768);
export const FooterMobileLight = F(light, 390);
export const FooterMobileDark = F(dark, 390);
export const NavbarLight = N(navLight, 1440);
export const NavbarDark = N(navDark, 1440);
export const NavbarMobileLight = N(navLight, 390);
export const NavbarMobileDark = N(navDark, 390);

const fLight = { "--navy": "#241C17", "--bg": "#F9F4E8" } as React.CSSProperties;
const fDark = { "--navy": "#F3E9D6", "--bg": "#241C17" } as React.CSSProperties;

// The panel floats over page content, so each board shows it over a stand-in page.
const FT = (mode: React.CSSProperties, width: number, pill: string) => () => (
  <div style={{ ...mode, width, background: "color-mix(in srgb, var(--navy) 8%, var(--bg))" }}>
    <FiltersTiles defaultOpen className={width < 600 ? "ft-narrow" : ""} style={{ ...mode, "--pill": pill, width } as React.CSSProperties} />
  </div>
);
export const FiltersTilesLight = FT(fLight, 1440, "#FFFFFF");
export const FiltersTilesDark = FT(fDark, 1440, "#2D231D");
export const FiltersTilesMobileLight = FT(fLight, 390, "#FFFFFF");

// The open search floats over page content, so the board shows it over a stand-in page.
const NS = (mode: React.CSSProperties) => () => (
  <div style={{ ...mode, width: 1440, background: "var(--page, color-mix(in srgb, #241C17 8%, #F9F4E8))" }}>
    <Navbar style={{ ...mode, ...gut(1440), width: 1440 }} defaultSearching />
  </div>
);
// Menu open: the hamburger becomes dark link pills and a round close button.
const NM = (mode: React.CSSProperties, width: number) => () => <Navbar style={{ ...mode, ...gut(width), width }} defaultMenuOpen />;
export const NavbarMenuLight = NM(navLight, 1440);
export const NavbarMenuDark = NM(navDark, 1440);
export const NavbarMenuMobileLight = NM(navLight, 390);
export const NavbarSearchLight = NS(navLight);
export const NavbarSearchDark = NS(navDark);

// Collections page: navbar, split header, quick-buy tiles, filter dock and footer in one board.
const CP = (mode: React.CSSProperties, footerMode: React.CSSProperties, width: number, added = 0) => () => (
  <CollectionsPage
    style={mode}
    width={width}
    defaultAdded={added}
    footer={
      <div className="fm" style={{ width }}>
        <style>{css}</style>
        <FooterLit mode={footerMode} width={width} />
      </div>
    }
  />
);
export const CollectionsLight = CP(navLight, light, 1440);
export const CollectionsLightAdded = CP(navLight, light, 1440, 2);
export const CollectionsDark = CP({ ...navDark, "--bg": "#241C17" } as React.CSSProperties, dark, 1440);
export const CollectionsMobileLight = CP(navLight, light, 390);
export const CollectionsW1280 = CP(navLight, light, 1280);
export const CollectionsW1366 = CP(navLight, light, 1366);
export const CollectionsW1440 = CP(navLight, light, 1440);
export const CollectionsW1528 = CP(navLight, light, 1528);
export const CollectionsW1728 = CP(navLight, light, 1728);
export const CollectionsW1920 = CP(navLight, light, 1920);
export const CollectionsW2560 = CP(navLight, light, 2560);


// Product details page: same navbar, cart and footer as Collections.
const PP = (mode: React.CSSProperties, footerMode: React.CSSProperties, width: number, added = 0) => () => (
  <ProductPage
    style={mode}
    width={width}
    defaultAdded={added}
    footer={
      <div className="fm" style={{ width }}>
        <style>{css}</style>
        <FooterLit mode={footerMode} width={width} />
      </div>
    }
  />
);
export const ProductLight = PP(navLight, light, 1440);
export const ProductDark = PP({ ...navDark, "--bg": "#241C17", "--shade": "38%" } as React.CSSProperties, dark, 1440);
export const ProductMobileLight = PP(navLight, light, 390);

// Stock states of the real product page.
export const ProductSoldOutLight = () => <ProductPage style={navLight} width={1440} stockLeft={0} footer={<div className="fm" style={{ width: 1440 }}><style>{css}</style><Footer style={{ ...light, width: 1440 }} /></div>} />;
export const ProductSoldOutMobile = () => <ProductPage style={navLight} width={390} stockLeft={0} footer={<div className="fm" style={{ width: 390 }}><style>{css}</style><Footer style={{ ...light, width: 390 }} /></div>} />;
export const ProductLowStockLight = () => <ProductPage style={navLight} width={1440} stockLeft={3} footer={<div className="fm" style={{ width: 1440 }}><style>{css}</style><Footer style={{ ...light, width: 1440 }} /></div>} />;
