/** Public event details for link previews, fetched on the server. */
export type PublicEventPreview = {
  name?: string;
  description?: string | null;
  coverImageUrl?: string | null;
  eventDate?: string | null;
};

export async function loadEventPreview(slug: string): Promise<PublicEventPreview | null> {
  const base = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000";
  try {
    const response = await fetch(`${base}/e/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    return (await response.json()) as PublicEventPreview;
  } catch {
    return null;
  }
}
