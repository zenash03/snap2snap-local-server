import { loadEventPreview } from "@/lib/event-preview";
import { OG_SIZE, renderOgCard } from "@/lib/og-card";

export const alt = "Add your photos to this event on Snap2Snap";
export const size = OG_SIZE;
export const contentType = "image/png";

/** The cover as a data URL, or null if it can't be fetched in time. */
async function coverDataUrl(url: string | null | undefined) {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") ?? "image/jpeg";
    if (!/^image\/(jpeg|png|webp|gif)/.test(type)) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await loadEventPreview(slug);
  const date = event?.eventDate
    ? new Date(event.eventDate).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : null;

  return renderOgCard({
    eyebrow: date ? `You're invited · ${date}` : "You're invited",
    title: event?.name?.trim() || "Join the event album",
    subtitle: "Tap to add your photos and videos to the shared album. No app needed.",
    photo: await coverDataUrl(event?.coverImageUrl),
    badge: "Add your photos",
  });
}
