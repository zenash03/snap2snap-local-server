import { OG_SIZE, renderOgCard } from "@/lib/og-card";

export const alt = "Snap2Snap: every guest's photos in one album";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOgCard({
    eyebrow: "Event photo sharing",
    title: "Every guest's photos, in one album.",
    subtitle: "Guests scan a QR code to share photos and videos. No app needed.",
    badge: "Free to start",
  });
}
