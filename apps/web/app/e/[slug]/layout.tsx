import type { Metadata } from "next";
import { loadEventPreview } from "@/lib/event-preview";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await loadEventPreview(slug);
  const canonicalBase = (process.env.NEXT_PUBLIC_BASE_WEB_URL ?? "").replace(/\/$/, "");
  const canonical = canonicalBase ? `${canonicalBase}/e/${slug}` : undefined;
  if (!event?.name) {
    return { title: "Event — Snap2Snap" };
  }
  const description =
    event.description?.trim() ||
    `Join ${event.name} on Snap2Snap. Upload photos, view the gallery, and take part in the event.`;
  return {
    title: `${event.name} — Snap2Snap`,
    // "Add to Home Screen" opens this event's album.
    manifest: `/e/${encodeURIComponent(slug)}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: event.name, statusBarStyle: "default" },
    description,
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title: event.name,
      description,
      url: canonical,
      // The share image comes from opengraph-image.tsx (cover + event name).
    },
    twitter: { card: "summary_large_image", title: event.name, description },
  };
}

export default function GuestEventLayout({ children }: { children: React.ReactNode }) {
  return children;
}
