import type { NextConfig } from "next";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const prod = process.env.NODE_ENV === "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://connect.facebook.net https://www.googletagmanager.com https://checkout.razorpay.com${prod ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline' https://use.typekit.net https://p.typekit.net",
  `img-src 'self' data: blob: ${process.env.NEXT_PUBLIC_SUPABASE_URL ? process.env.NEXT_PUBLIC_SUPABASE_URL + " " : ""}https://p.typekit.net https://www.facebook.com https://www.google-analytics.com https://www.googletagmanager.com`,
  "font-src 'self' data: https://use.typekit.net",
  `media-src 'self' blob: data:${process.env.NEXT_PUBLIC_SUPABASE_URL ? " " + process.env.NEXT_PUBLIC_SUPABASE_URL : ""}`,
  `connect-src 'self' blob: https://www.facebook.com https://connect.facebook.net https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://api.razorpay.com https://lumberjack.razorpay.com${process.env.NEXT_PUBLIC_SUPABASE_URL ? " " + process.env.NEXT_PUBLIC_SUPABASE_URL : ""}${prod ? "" : " ws: http:"}`,
  "frame-src https://api.razorpay.com https://checkout.razorpay.com", // Razorpay's payment popup
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join("; ");

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: { root: dirname(fileURLToPath(import.meta.url)) },
  async redirects() {
    const to = (a: string, b: string) => ({ source: a, destination: b, permanent: true });
    return [to("/care", "/care-and-safety"), to("/shipping", "/shipping-and-returns"), to("/privacy", "/privacy-policy"), to("/gifting", "/contact"), to("/signin", "/account"), to("/sign-in", "/account"), to("/cart", "/collections"), to("/wishlist", "/collections"), to("/gifts", "/contact"), to("/gift", "/contact"), to("/index", "/"), to("/shop", "/collections"), to("/products", "/collections"), to("/store", "/collections"), to("/login", "/account"), to("/log-in", "/account"), to("/bag", "/collections"), to("/home", "/"), ...[["candles", "Candles"], ["incense", "Incense"], ["dhoop", "Dhoop"], ["cones", "Dhoop cones"], ["dhoop-cones", "Dhoop cones"], ["decor", "Home decor"], ["home-decor", "Home decor"]].map(([a, b]) => to(`/collections/${a}`, `/collections?type=${encodeURIComponent(b)}`))];
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: csp },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    ] }, ...["/assets/:path*", "/email/:path*"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] })), ...["/hero/:path*", "/apple-icon.png", "/favicon.ico"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] }))];
  },
};
export default config;
