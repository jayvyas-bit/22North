import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Shell from "./Shell";
import Loader from "../site/Loader";
import AuthModal from "../site/auth";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "../ui/tokens.css";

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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#F9F4E8" }}>
        <Loader />
        <Shell>{children}</Shell>
        <AuthModal />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
