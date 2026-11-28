"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  EventSlideshowOverlay,
  type SlideshowStyle,
} from "@/components/event-slideshow-overlay";
import { apiFetch, showErrorAlert } from "@/lib/api";
import { ORGANIZER_PLANS_UI_ENABLED } from "@/lib/plans";

export default function EventSlideshowPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;
  const [readyStyle, setReadyStyle] = useState<SlideshowStyle | null>(null);
  const [eventName, setEventName] = useState("Event");
  const [coverBackgroundUrl, setCoverBackgroundUrl] = useState<string | null>(null);

  const handleClose = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else if (slug) {
      router.push(`/events/${slug}`);
    } else {
      router.push("/events");
    }
  };

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;

    type WallEvent = {
      slug: string;
      name: string;
      slideshowStyle?: SlideshowStyle;
      coverImageUrl?: string | null;
      photoWallCoverBackground?: boolean;
      features?: { photoWall?: boolean };
    };

    const applyWallEvent = (found: WallEvent | undefined) => {
      if (!found || cancelled) return;
      if (found.features?.photoWall === false) {
        showErrorAlert("Live photo wall is not included on this plan.");
        router.replace(
          ORGANIZER_PLANS_UI_ENABLED
            ? `/events/${slug}/settings?tab=plan`
            : `/events/${slug}/settings`
        );
        return;
      }
      if (found.name) setEventName(found.name);
      const style = found.slideshowStyle;
      setReadyStyle(
        style === "deck" || style === "rain" || style === "classic" || style === "mosaic"
          ? style
          : "rain"
      );
      setCoverBackgroundUrl(
        found.photoWallCoverBackground === true && found.coverImageUrl
          ? found.coverImageUrl
          : null
      );
    };

    void (async () => {
      try {
        const found = await apiFetch<WallEvent>(`/events/${slug}`);
        applyWallEvent(found);
      } catch {
        try {
          const events = await apiFetch<WallEvent[]>("/events");
          if (!cancelled) applyWallEvent(events.find((item) => item.slug === slug));
        } catch {
          if (!cancelled) {
            setReadyStyle("rain");
            setCoverBackgroundUrl(null);
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug, router]);

  if (!readyStyle) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#0b1220] text-sm text-white/70">
        Loading photo wall…
      </div>
    );
  }

  return (
    <EventSlideshowOverlay
      open
      onClose={handleClose}
      mediaPath={slug ? `/events/${slug}/media` : ""}
      eventName={eventName}
      variant="wall"
      defaultStyle={readyStyle}
      persistKey={slug ? `${slug}-wall` : undefined}
      coverBackgroundUrl={coverBackgroundUrl}
    />
  );
}
