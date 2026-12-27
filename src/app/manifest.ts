import type { MetadataRoute } from "next";

/** Added to a home screen it opens like an app, without the browser's bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Umay'ın Dünyası",
    short_name: "Umay",
    description: "Çocuğunuzla birlikte oynayacağınız 3D oyunlar ve uyku masalları.",
    start_url: "/tr",
    display: "standalone",
    background_color: "#9ad7f5",
    theme_color: "#9ad7f5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
