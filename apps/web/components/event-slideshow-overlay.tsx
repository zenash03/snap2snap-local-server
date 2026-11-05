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
import { GalleryViewPhoto, LazyGalleryPhoto } from "@/components/lazy-media";
import { apiFetch, reportApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export type SlideshowStyle = "classic" | "deck";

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
  defaultStyle?: SlideshowStyle;
  persistKey?: string;
};

const SLIDE_DURATION_MS = 4000;
const REFRESH_INTERVAL_MS = 15000;
const CONTROLS_HIDE_MS = 2000;
const DECK_OFFSETS = [-2, -1, 0, 1, 2] as const;

function storageKey(persistKey?: string) {
  return persistKey ? `eventphoto_slideshow_style_${persistKey}` : null;
}

function readStoredStyle(persistKey?: string): SlideshowStyle | null {
  const key = storageKey(persistKey);
  if (!key || typeof window === "undefined") return null;
  const value = sessionStorage.getItem(key);
  return value === "classic" || value === "deck" ? value : null;
}

function writeStoredStyle(persistKey: string | undefined, style: SlideshowStyle) {
  const key = storageKey(persistKey);
  if (!key || typeof window === "undefined") return;
  sessionStorage.setItem(key, style);
}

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

function isPhotoItem(item: SlideshowMedia | null) {
  return Boolean(item && (item.type === "photo" || item.mimeType.startsWith("image/")));
}

function wrapIndex(index: number, length: number) {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

function lowResUrl(item: SlideshowMedia | null) {
  if (!item) return "";
  return item.thumbnailUrl || item.previewUrl || "";
}

export function EventSlideshowOverlay({
  open,
  onClose,
  mediaPath,
  eventName,
  initialIndex = 0,
  defaultStyle = "classic",
  persistKey,
}: EventSlideshowOverlayProps) {
  const [media, setMedia] = useState<SlideshowMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [paused, setPaused] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [interactionAt, setInteractionAt] = useState(0);
  const [style, setStyle] = useState<SlideshowStyle>(defaultStyle);
  const videoRef = useRef<HTMLVideoElement>(null);

  const revealControls = () => {
    setControlsVisible(true);
    setInteractionAt(Date.now());
  };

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
    setControlsVisible(true);
    setInteractionAt(Date.now());
    setStyle(readStoredStyle(persistKey) ?? defaultStyle);
    loadMedia();

    const refreshTimer = setInterval(loadMedia, REFRESH_INTERVAL_MS);
    return () => clearInterval(refreshTimer);
  }, [open, initialIndex, loadMedia, defaultStyle, persistKey]);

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
  }, [open, paused, currentIndex, style]);

  useEffect(() => {
    if (!open) return;
    if (paused) {
      setControlsVisible(true);
      return;
    }

    const timer = window.setTimeout(() => {
      setControlsVisible(false);
    }, CONTROLS_HIDE_MS);

    return () => window.clearTimeout(timer);
  }, [open, paused, interactionAt]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") {
        revealControls();
        setCurrentIndex((i) => (media.length ? (i + 1) % media.length : 0));
      }
      if (e.key === "ArrowLeft") {
        revealControls();
        setCurrentIndex((i) => (media.length ? (i - 1 + media.length) % media.length : 0));
      }
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
        revealControls();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, media.length, onClose]);

  if (!open) return null;

  const current = media[currentIndex] ?? null;
  const isPhoto = isPhotoItem(current);
  const blurSrc = lowResUrl(current);

  const showPrevious = () => {
    revealControls();
    setCurrentIndex((i) => (media.length ? (i - 1 + media.length) % media.length : 0));
  };
  const showNext = () => {
    revealControls();
    setCurrentIndex((i) => (media.length ? (i + 1) % media.length : 0));
  };

  const chooseStyle = (next: SlideshowStyle) => {
    revealControls();
    setStyle(next);
    writeStoredStyle(persistKey, next);
  };

  const togglePlayback = () => {
    setPaused((value) => !value);
    revealControls();
  };

  const showPlayPause = paused || controlsVisible;

  const overlay = (
    <div
      className={cn(
        "fixed inset-0 z-[100] flex flex-col text-white",
        style === "deck" ? "bg-[#0b1220]" : "bg-black"
      )}
      onPointerDown={revealControls}
    >
      {style === "deck" && blurSrc && (
        <img
          key={current?.id}
          src={blurSrc}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full scale-125 object-cover blur-3xl brightness-[0.55] saturate-125"
        />
      )}
      {style === "deck" && (
        <div className="pointer-events-none absolute inset-0 bg-black/35" />
      )}

      <header className="relative z-30 flex items-center gap-3 px-3 py-3 text-sm">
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
          <span className="text-white/60">
            {currentIndex + 1} / {media.length}
          </span>
        )}
        <div className="ml-auto flex shrink-0 rounded-full bg-black/40 p-1 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => chooseStyle("classic")}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold",
              style === "classic" ? "bg-white text-black" : "text-white/80 hover:text-white"
            )}
          >
            Classic
          </button>
          <button
            type="button"
            onClick={() => chooseStyle("deck")}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold",
              style === "deck" ? "bg-white text-black" : "text-white/80 hover:text-white"
            )}
          >
            Deck
          </button>
        </div>
      </header>

      <main className="relative z-20 flex flex-1 items-center justify-center overflow-hidden">
        {media.length > 0 && (
          <button
            type="button"
            aria-label="Previous"
            onClick={showPrevious}
            className="absolute top-1/2 left-2 z-30 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 sm:left-4 sm:size-12"
          >
            <CaretLeftIcon weight="bold" className="size-6" />
          </button>
        )}
        {media.length > 0 && (
          <button
            type="button"
            aria-label="Next"
            onClick={showNext}
            className="absolute top-1/2 right-2 z-30 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 sm:right-4 sm:size-12"
          >
            <CaretRightIcon weight="bold" className="size-6" />
          </button>
        )}

        {loading ? (
          <div className="text-sm text-gray-400">Loading slideshow…</div>
        ) : !current ? (
          <div className="text-center text-sm text-gray-400">
            No media yet. Upload photos to start the slideshow.
          </div>
        ) : style === "deck" ? (
          <div className="relative h-full w-full">
            {DECK_OFFSETS.map((offset) => {
              const item = media[wrapIndex(currentIndex + offset, media.length)];
              if (!item) return null;
              const abs = Math.abs(offset);
              const isCenter = offset === 0;
              const photo = isPhotoItem(item);
              return (
                <button
                  key={`${item.id}-${offset}`}
                  type="button"
                  tabIndex={isCenter ? 0 : -1}
                  aria-label={isCenter ? "Current slide" : "Show this slide"}
                  onClick={() => {
                    if (isCenter) {
                      togglePlayback();
                      return;
                    }
                    revealControls();
                    setCurrentIndex(wrapIndex(currentIndex + offset, media.length));
                  }}
                  className="absolute top-1/2 left-1/2 overflow-hidden rounded-[1.75rem] bg-black/30 shadow-[0_24px_60px_rgba(0,0,0,0.45)] transition-transform duration-500 ease-out"
                  style={{
                    width: "min(72vw, 28rem)",
                    height: "min(68vh, 36rem)",
                    zIndex: 10 - abs,
                    transform: `translate(-50%, -50%) translateX(${offset * 62}%) scale(${
                      isCenter ? 1 : abs === 1 ? 0.82 : 0.68
                    })`,
                    opacity: media.length === 1 && !isCenter ? 0 : abs === 2 ? 0.7 : 1,
                  }}
                >
                  {photo ? (
                    isCenter ? (
                      <GalleryViewPhoto
                        previewUrl={item.previewUrl}
                        fullUrl={item.url}
                        alt={item.guestName ?? item.caption ?? "Slideshow image"}
                        className="size-full object-cover"
                      />
                    ) : (
                      <LazyGalleryPhoto
                        thumbnailUrl={item.thumbnailUrl}
                        previewUrl={item.previewUrl}
                        fullUrl={item.previewUrl || item.thumbnailUrl || item.url}
                        alt=""
                        className="size-full object-cover"
                      />
                    )
                  ) : isCenter ? (
                    <video
                      key={item.id}
                      ref={videoRef}
                      src={item.url}
                      className="size-full object-cover"
                      muted
                      loop
                      playsInline
                    />
                  ) : (
                    <LazyGalleryPhoto
                      thumbnailUrl={item.thumbnailUrl}
                      previewUrl={item.previewUrl}
                      fullUrl={item.thumbnailUrl || item.previewUrl || item.url}
                      alt=""
                      className="size-full object-cover"
                    />
                  )}
                  {!photo && !isCenter && (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span className="inline-flex size-14 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
                        <PlayIcon weight="fill" className="size-7" />
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              aria-label={paused ? "Play" : "Pause"}
              onClick={(event) => {
                event.stopPropagation();
                togglePlayback();
              }}
              className={cn(
                "absolute top-1/2 left-1/2 z-30 inline-flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-opacity hover:bg-black/70",
                showPlayPause ? "opacity-100" : "pointer-events-none opacity-0"
              )}
            >
              {paused ? (
                <PlayIcon weight="fill" className="size-7" />
              ) : (
                <PauseIcon weight="fill" className="size-7" />
              )}
            </button>
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center px-14 sm:px-20">
            <div
              className="relative flex max-h-full max-w-full cursor-pointer items-center justify-center"
              onClick={togglePlayback}
            >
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
                onClick={(event) => {
                  event.stopPropagation();
                  togglePlayback();
                }}
                className={cn(
                  "absolute top-1/2 left-1/2 z-20 inline-flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-opacity hover:bg-black/70",
                  showPlayPause ? "opacity-100" : "pointer-events-none opacity-0"
                )}
              >
                {paused ? (
                  <PlayIcon weight="fill" className="size-7" />
                ) : (
                  <PauseIcon weight="fill" className="size-7" />
                )}
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-30 flex flex-wrap items-center justify-between gap-2 bg-black/60 px-3 py-2 text-xs sm:text-sm">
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
