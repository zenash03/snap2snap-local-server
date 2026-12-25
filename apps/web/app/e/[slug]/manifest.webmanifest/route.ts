import { APP_ICONS } from "@/app/manifest";
import { loadEventPreview } from "@/lib/event-preview";

/*
 * Per-event web app manifest, so a guest who adds the album to their home
 * screen gets an icon that opens this event (not the Snap2Snap home page).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const event = await loadEventPreview(slug);
  const name = event?.name?.trim() || "Event album";
  const path = `/e/${encodeURIComponent(slug)}`;

  return Response.json(
    {
      id: path,
      name,
      short_name: name.length > 18 ? `${name.slice(0, 17).trimEnd()}…` : name,
      description: `Photos and videos from ${name}, shared by every guest.`,
      start_url: path,
      scope: path,
      display: "standalone",
      background_color: "#0b0913",
      theme_color: "#642AEE",
      icons: APP_ICONS,
    },
    {
      headers: {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "public, max-age=300",
      },
    }
  );
}
