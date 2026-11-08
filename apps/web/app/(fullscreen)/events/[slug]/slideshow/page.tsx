"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { EventSlideshowOverlay } from "@/components/event-slideshow-overlay";
import { apiFetch, showErrorAlert } from "@/lib/api";

export default function EventSlideshowPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;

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
    void apiFetch<{ slug: string; features?: { photoWall?: boolean } }[]>("/events")
      .then((events) => {
        const found = events.find((event) => event.slug === slug);
        const allowed = found?.features?.photoWall;
        if (allowed === false) {
          showErrorAlert("Live photo wall is not included on this plan.");
          router.replace(`/events/${slug}/settings?tab=plan`);
        }
      })
      .catch(() => undefined);
  }, [slug]);

  return (
    <EventSlideshowOverlay
      open
      onClose={handleClose}
      mediaPath={slug ? `/events/${slug}/media` : ""}
      eventName="Event"
      defaultStyle="rain"
      persistKey={slug ? `${slug}-wall` : undefined}
    />
  );
}
