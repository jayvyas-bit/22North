import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { preconnect } from "react-dom";
import Shell from "./Shell";
import Loader from "../site/Loader";
import AuthModal from "../site/auth";
import Consent from "../site/consent";
import EmailSource from "../site/EmailSource";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "../ui/tokens.css";
import { CatalogProvider, SettingsProvider } from "../site/catalog-context";
import { publicCatalog } from "../server/catalog";
import { getSettings } from "../server/settings";
import { getContent } from "../server/content";
import Announcement from "../site/Announcement";

// Pages are built once and rebuilt when the admin saves a product (see /api/admin/products), or after five minutes at the latest.
export const revalidate = 300;

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app";
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "22° North", locale: "en_IN", title: "22° North", description: "Hand-poured candles, incense, dhoop and decor, made in India.", images: ["/assets/incense-lit.jpg"] },
  twitter: { card: "summary_large_image" },
  title: { default: "22° North", template: "%s | 22° North" },
  description: "Hand-poured candles, incense, dhoop and decor, made in India.",
};
export const viewport: Viewport = { themeColor: "#F9F4E8", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  preconnect("https://use.typekit.net", { crossOrigin: "anonymous" }); // the stylesheets @import Typekit; open the connection early so the font CSS and files are not the last thing the page waits for
  preconnect("https://p.typekit.net");
  const [products, settings, content] = [await publicCatalog(), await getSettings(), await getContent()];
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#F9F4E8" }}>
        <a href="#main" className="skip-link">Skip to content</a>
        <Loader />
        <Announcement a={content.announcement} />
        <SettingsProvider value={settings}><CatalogProvider products={products}><Shell>{children}</Shell></CatalogProvider></SettingsProvider>
        <AuthModal />
        <Consent />
        <EmailSource />
        {process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1" && <Analytics />}
        {process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1" && <SpeedInsights />}
      </body>
    </html>
  );
}
