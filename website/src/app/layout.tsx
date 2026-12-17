import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Shell from "./Shell";
import Intro from "../site/Intro";
import "../ui/tokens.css";

export const metadata: Metadata = {
  title: { default: "22° North", template: "%s | 22° North" },
  description: "Hand-poured candles, incense, dhoop and decor, made in India.",
};
export const viewport: Viewport = { themeColor: "#F9F4E8", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#F9F4E8" }}>
        <Intro />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
