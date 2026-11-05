"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  EventSlideshowOverlay,
  type SlideshowStyle,
} from "@/components/event-slideshow-overlay";
import { apiFetch, showErrorAlert } from "@/lib/api";

export default function EventSlideshowPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;
  const [defaultStyle, setDefaultStyle] = useState<SlideshowStyle>("classic");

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
    void apiFetch<
      {
        slug: string;
        slideshowStyle?: SlideshowStyle;
        features?: { photoWall?: boolean };
        plan?: string;
        paymentStatus?: string;
      }[]
    >("/events")
      .then((events) => {
        const found = events.find((event) => event.slug === slug);
        const allowed = found?.features?.photoWall;
        if (allowed === false) {
          showErrorAlert("Live photo wall is not included on this plan.");
          router.replace(`/events/${slug}/settings?tab=plan`);
          return;
        }
        if (found?.slideshowStyle === "deck" || found?.slideshowStyle === "classic") {
          setDefaultStyle(found.slideshowStyle);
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
      defaultStyle={defaultStyle}
      persistKey={slug}
    />
  );
}
