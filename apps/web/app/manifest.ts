import type { MetadataRoute } from "next";

export const APP_ICONS: MetadataRoute.Manifest["icons"] = [
  { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Snap2Snap",
    short_name: "Snap2Snap",
    description: "Collect photos and videos from every guest in one album.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0913",
    theme_color: "#642AEE",
    icons: APP_ICONS,
  };
}
