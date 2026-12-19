import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "22° North", short_name: "22° North", description: "Candles and incense, made slowly in India.", start_url: "/", display: "standalone", background_color: "#F9F4E8", theme_color: "#F9F4E8", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }] };
}
