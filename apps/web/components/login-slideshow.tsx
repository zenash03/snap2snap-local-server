"use client";

import { useEffect, useState } from "react";
import { Images, MonitorPlay, QrCode, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Slide =
  | { kind: "gallery"; src: string; caption: string }
  | { kind: "feature"; icon: LucideIcon; title: string; text: string };

const slides: Slide[] = [
  {
    kind: "gallery",
    src: "/images/Create your event.webp",
    caption: "Every guest's photos, in one album.",
  },
  {
    kind: "feature",
    icon: QrCode,
    title: "Scan, upload, done",
    text: "Guests scan your QR code and upload from their phone. No app, no sign-up.",
  },
  {
    kind: "gallery",
    src: "/images/Display it all on a live slideshow.webp",
    caption: "Annual gathering, 860 moments shared.",
  },
  {
    kind: "feature",
    icon: MonitorPlay,
    title: "Live slideshow",
    text: "Show every upload on a screen the moment it arrives.",
  },
  {
    kind: "gallery",
    src: "/images/share with your guest.webp",
    caption: "A birthday told by everyone who was there.",
  },
  {
    kind: "feature",
    icon: Images,
    title: "Original quality",
    text: "Download the whole album exactly as it was shot.",
  },
];

const SLIDE_MS = 5000;

/** Shown on feature slides 2, 4, and 6 (1-based). */
function SnapShareRememberTag() {
  return (
    <div
      className="font-heading leading-none"
      aria-label="snap, share, remember"
    >
      <span className="block origin-left -rotate-6 text-lg font-bold text-[var(--brand-purple)] xl:text-xl">
        snap,
      </span>
      <span className="block text-2xl font-bold tracking-[-0.05em] text-[var(--brand-black-2)] xl:text-3xl">
        share,
      </span>
      <span className="mt-0.5 block origin-right rotate-3 text-lg font-bold text-[var(--brand-purple)] xl:text-xl">
        remember
      </span>
    </div>
  );
}

function SlideView({ slide }: { slide: Slide }) {
  if (slide.kind === "gallery") {
    return (
      <>
        <img
          src={slide.src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-6 pb-8 pt-24 text-center">
          <p className="text-xl font-semibold leading-snug tracking-[-0.03em] text-white sm:text-2xl">
            {slide.caption}
          </p>
        </div>
      </>
    );
  }

  const Icon = slide.icon;
  return (
    <div className="absolute inset-0 flex flex-col justify-between bg-[var(--highlight)] p-8 text-[var(--highlight-foreground)]">
      <div className="flex items-start justify-between gap-4">
        <SnapShareRememberTag />
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--highlight-foreground)]/10">
          <Icon aria-hidden="true" className="size-6" />
        </span>
      </div>
      <div>
        <h3 className="text-3xl font-semibold leading-tight tracking-[-0.05em]">
          {slide.title}
        </h3>
        <p className="mt-3 max-w-xs text-sm leading-6 opacity-80">{slide.text}</p>
      </div>
    </div>
  );
}

export function LoginSlideshow({ className }: { className?: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % slides.length),
      SLIDE_MS
    );
    return () => window.clearInterval(timer);
  }, [paused, index]);

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col", className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative min-h-[360px] flex-1 overflow-hidden rounded-2xl bg-muted">
        {slides.map((slide, i) => (
          <div
            key={i}
            aria-hidden={i !== index}
            className={cn(
              "absolute inset-0 transition-opacity duration-700 ease-out",
              i === index ? "opacity-100" : "pointer-events-none opacity-0"
            )}
          >
            <SlideView slide={slide} />
          </div>
        ))}
      </div>

      <div
        className="mt-5 flex items-center justify-center gap-2"
        role="tablist"
        aria-label="Slides"
      >
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Show slide ${i + 1}`}
            onClick={() => setIndex(i)}
            className={cn(
              "h-1 rounded-full transition-all duration-300",
              i === index
                ? "w-10 bg-foreground"
                : "w-5 bg-foreground/20 hover:bg-foreground/40"
            )}
          />
        ))}
      </div>
    </div>
  );
}