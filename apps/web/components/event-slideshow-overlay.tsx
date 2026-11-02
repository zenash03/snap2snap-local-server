"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CaretLeftIcon,
  CaretRightIcon,
  PauseIcon,
  PlayIcon,
  XIcon,
} from "@phosphor-icons/react";
import { GalleryViewPhoto } from "@/components/lazy-media";
import { apiFetch, reportApiError } from "@/lib/api";

export type SlideshowMedia = {
  id: string;
  storageKey: string;
  type: "photo" | "video";
  mimeType: string;
  fileSize: number;
  guestName: string | null;
  caption: string | null;
  createdAt: string;
  url: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  likesCount?: number;
};

type EventSlideshowOverlayProps = {
  open: boolean;
  onClose: () => void;
  mediaPath: string;
  eventName?: string;
  initialIndex?: number;
};

const SLIDE_DURATION_MS = 4000;
const REFRESH_INTERVAL_MS = 15000;

async function fetchSlideshowMedia(mediaPath: string): Promise<SlideshowMedia[]> {
  const res = await apiFetch(mediaPath);

  if (Array.isArray(res)) {
    return res as SlideshowMedia[];
  }

  const paginated = res as { items: SlideshowMedia[]; nextCursor: string | null };
  let items = [...paginated.items];
  let cursor = paginated.nextCursor;

  while (cursor) {
    const separator = mediaPath.includes("?") ? "&" : "?";
    const next = await apiFetch(
      `${mediaPath}${separator}cursor=${encodeURIComponent(cursor)}&limit=50`
    );
    const page = next as { items: SlideshowMedia[]; nextCursor: string | null };
    items = [...items, ...page.items];
    cursor = page.nextCursor;
  }

  return items;
}

function sortNewestFirst(items: SlideshowMedia[]) {
  return [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function EventSlideshowOverlay({
  open,
  onClose,
  mediaPath,
  eventName,
  initialIndex = 0,
}: EventSlideshowOverlayProps) {
  const [media, setMedia] = useState<SlideshowMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [paused, setPaused] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const loadMedia = useCallback(async () => {
    if (!mediaPath) return;
    try {
      const items = sortNewestFirst(await fetchSlideshowMedia(mediaPath));
      setMedia(items);
      setCurrentIndex((idx) => (items.length === 0 ? 0 : Math.min(idx, items.length - 1)));
    } catch (err) {
      console.error(err);
      reportApiError(err, "Failed to load slideshow media.");
    } finally {
      setLoading(false);
    }
  }, [mediaPath]);

  useEffect(() => {
    if (!open) return;

    setLoading(true);
    setCurrentIndex(initialIndex);
    setPaused(false);
    loadMedia();

    const refreshTimer = setInterval(loadMedia, REFRESH_INTERVAL_MS);
    return () => clearInterval(refreshTimer);
  }, [open, initialIndex, loadMedia]);

  useEffect(() => {
    if (!open || paused || media.length <= 1) return;

    const timer = setTimeout(() => {
      setCurrentIndex((i) => (i + 1) % media.length);
    }, SLIDE_DURATION_MS);

    return () => clearTimeout(timer);
  }, [open, paused, media, currentIndex]);

  useEffect(() => {
    const video = videoRef.current;
    if (!open || !video) return;
    if (paused) video.pause();
    else void video.play().catch(() => undefined);
  }, [open, paused, currentIndex]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setCurrentIndex((i) => (media.length ? (i + 1) % media.length : 0));
      if (e.key === "ArrowLeft") setCurrentIndex((i) => (media.length ? (i - 1 + media.length) % media.length : 0));
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, media.length, onClose]);

  if (!open) return null;

  const current = media[currentIndex] ?? null;
  const isPhoto =
    current &&
    (current.type === "photo" || current.mimeType.startsWith("image/"));

  const showPrevious = () =>
    setCurrentIndex((i) => (media.length ? (i - 1 + media.length) % media.length : 0));
  const showNext = () =>
    setCurrentIndex((i) => (media.length ? (i + 1) % media.length : 0));

  const overlay = (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black text-white">
      <header className="flex items-center gap-3 px-3 py-3 text-sm">
        <button
          type="button"
          aria-label="Close slideshow"
          onClick={onClose}
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15 sm:size-14"
        >
          <XIcon weight="bold" className="size-7 sm:size-8" />
        </button>
        <span className="truncate font-semibold">
          {eventName ? `${eventName} slideshow` : "Slideshow"}
        </span>
        {media.length > 0 && (
          <span className="text-gray-400">
            {currentIndex + 1} / {media.length}
          </span>
        )}
      </header>

      <main className="relative flex flex-1 items-center justify-center overflow-hidden">
        {media.length > 0 && (
          <button
            type="button"
            aria-label="Previous"
            onClick={showPrevious}
            className="absolute top-1/2 left-2 z-20 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 sm:left-4 sm:size-12"
          >
            <CaretLeftIcon weight="bold" className="size-6" />
          </button>
        )}
        {media.length > 0 && (
          <button
            type="button"
            aria-label="Next"
            onClick={showNext}
            className="absolute top-1/2 right-2 z-20 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 sm:right-4 sm:size-12"
          >
            <CaretRightIcon weight="bold" className="size-6" />
          </button>
        )}

        <div className="flex h-full w-full items-center justify-center px-14 sm:px-20">
          {loading ? (
            <div className="text-sm text-gray-400">Loading slideshow…</div>
          ) : !current ? (
            <div className="text-center text-sm text-gray-400">
              No media yet. Upload photos to start the slideshow.
            </div>
          ) : (
            <div className="relative flex max-h-full max-w-full items-center justify-center">
              {isPhoto ? (
                <GalleryViewPhoto
                  previewUrl={current.previewUrl}
                  fullUrl={current.url}
                  alt={current.guestName ?? current.caption ?? "Slideshow image"}
                  className="max-h-[calc(100vh-9rem)] max-w-full object-contain"
                />
              ) : (
                <video
                  key={current.id}
                  ref={videoRef}
                  src={current.url}
                  className="max-h-[calc(100vh-9rem)] max-w-full object-contain"
                  muted
                  loop
                  playsInline
                />
              )}
              <button
                type="button"
                aria-label={paused ? "Play" : "Pause"}
                onClick={() => setPaused((value) => !value)}
                className="absolute top-1/2 left-1/2 z-20 inline-flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70"
              >
                {paused ? (
                  <PlayIcon weight="fill" className="size-7" />
                ) : (
                  <PauseIcon weight="fill" className="size-7" />
                )}
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-2 bg-black/60 px-3 py-2 text-xs sm:text-sm">
        <div className="flex max-w-[70vw] flex-col sm:flex-row sm:items-center sm:gap-2">
          {current?.guestName && (
            <span className="font-medium">
              {current.type === "video" ? "Video" : "Photo"} by {current.guestName}
            </span>
          )}
          {current?.caption && (
            <span className="truncate text-gray-300">{current.caption}</span>
          )}
        </div>
        {current?.createdAt && (
          <span className="text-gray-400">
            {new Date(current.createdAt).toLocaleString()}
          </span>
        )}
      </footer>
    </div>
  );

  if (typeof document === "undefined") {
    return overlay;
  }

  return createPortal(overlay, document.body);
}
