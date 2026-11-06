import type { Metadata } from "next";

type PublicPreview = {
  name?: string;
  description?: string | null;
  coverImageUrl?: string | null;
};

async function loadPreview(slug: string): Promise<PublicPreview | null> {
  const base = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000";
  try {
    const response = await fetch(`${base}/e/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    return (await response.json()) as PublicPreview;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await loadPreview(slug);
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
    description,
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title: event.name,
      description,
      url: canonical,
      images: event.coverImageUrl ? [{ url: event.coverImageUrl }] : undefined,
    },
  };
}

export default function GuestEventLayout({ children }: { children: React.ReactNode }) {
  return children;
}
