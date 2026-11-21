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
import { LivePhotoWall } from "@/components/live-photo-wall";
import { apiFetch, reportApiError } from "@/lib/api";
import {
  MEDIA_PAGE_RETRIES,
  MEDIA_PAGE_SIZE,
  SLIDESHOW_PREFETCH_REMAINING,
  appendUniqueById,
  indexOfId,
  isRetryableMediaError,
  mediaPageRetryDelayMs,
  prependNewerById,
  waitMs,
} from "@/lib/media-list";
import { cn } from "@/lib/utils";

export type SlideshowStyle = "classic" | "deck" | "rain";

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
  mediaPath?: string;
  items?: SlideshowMedia[];
  hasMore?: boolean;
  totalCount?: number | null;
  onLoadMore?: (options?: { force?: boolean }) => Promise<boolean | void> | boolean | void;
  onRefreshNew?: () => Promise<void> | void;
  eventName?: string;
  initialIndex?: number;
  defaultStyle?: SlideshowStyle;
  persistKey?: string;
  /** Slideshow is the guest album. The live photo wall is a separate screen. */
  variant?: "slideshow" | "wall";
  /** Guests cannot change the slideshow style. */
  lockStyle?: boolean;
  /** Blurred cover image behind the live photo wall. */
  coverBackgroundUrl?: string | null;
};

const SLIDE_DURATION_MS = 4000;
const RAIN_REFRESH_INTERVAL_MS = 6000;
const CONTROLS_HIDE_MS = 2000;

function storageKey(persistKey?: string) {
  return persistKey ? `eventphoto_slideshow_style_${persistKey}` : null;
}

function readStoredStyle(persistKey?: string): SlideshowStyle | null {
  const key = storageKey(persistKey);
  if (!key || typeof window === "undefined") return null;
  const value = sessionStorage.getItem(key);
  return value === "classic" || value === "deck" || value === "rain" ? value : null;
}

function writeStoredStyle(persistKey: string | undefined, style: SlideshowStyle) {
  const key = storageKey(persistKey);
  if (!key || typeof window === "undefined") return;
  sessionStorage.setItem(key, style);
}

type MediaPage = {
  items: SlideshowMedia[];
  nextCursor: string | null;
  complete: boolean;
};

function withPageParams(mediaPath: string, cursor?: string | null) {
  const params = new URLSearchParams();
  params.set("limit", String(MEDIA_PAGE_SIZE));
  if (cursor) params.set("cursor", cursor);
  return mediaPath.includes("?")
    ? `${mediaPath}&${params.toString()}`
    : `${mediaPath}?${params.toString()}`;
}

async function fetchMediaPage(
  mediaPath: string,
  cursor?: string | null
): Promise<MediaPage> {
  const res = await apiFetch(withPageParams(mediaPath, cursor));

  if (Array.isArray(res)) {
    return { items: res as SlideshowMedia[], nextCursor: null, complete: true };
  }

  const page = res as { items?: SlideshowMedia[]; nextCursor?: string | null };
  return {
    items: page.items ?? [],
    nextCursor: page.nextCursor ?? null,
    complete: false,
  };
}

function isPhotoItem(item: SlideshowMedia | null) {
  return Boolean(item && (item.type === "photo" || item.mimeType.startsWith("image/")));
}

function wrapIndex(index: number, length: number) {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

function neighborIndex(
  current: number,
  offset: number,
  length: number,
  canWrap: boolean
) {
  const index = current + offset;
  if (index >= 0 && index < length) return index;
  if (!canWrap || length <= 0) return -1;
  return wrapIndex(index, length);
}

function visibleStyle(
  style: SlideshowStyle,
  variant: "slideshow" | "wall"
): SlideshowStyle {
  if (variant === "wall") return "rain";
  return style === "rain" ? "deck" : style;
}

function lowResUrl(item: SlideshowMedia | null) {
  if (!item) return "";
  return item.thumbnailUrl || item.previewUrl || "";
}

function newestFirst(items: SlideshowMedia[]) {
  return [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function EventSlideshowOverlay({
  open,
  onClose,
  mediaPath,
  items,
  hasMore: hasMoreProp,
  totalCount,
  onLoadMore,
  onRefreshNew,
  eventName,
  initialIndex = 0,
  defaultStyle = "classic",
  persistKey,
  variant = "slideshow",
  lockStyle = false,
  coverBackgroundUrl = null,
}: EventSlideshowOverlayProps) {
  const controlled = items !== undefined;
  const [internalMedia, setInternalMedia] = useState<SlideshowMedia[]>([]);
  const [internalHasMore, setInternalHasMore] = useState(false);
  const [loading, setLoading] = useState(!controlled);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [paused, setPaused] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [interactionAt, setInteractionAt] = useState(0);
  const [style, setStyle] = useState<SlideshowStyle>(defaultStyle);
  const videoRef = useRef<HTMLVideoElement>(null);
  const currentIdRef = useRef<string | null>(null);
  const pendingAdvanceRef = useRef(false);
  const cursorRef = useRef<string | null>(null);
  const hasMoreRef = useRef(false);
  const moreInFlightRef = useRef<Promise<boolean> | null>(null);
  const newerInFlightRef = useRef<Promise<void> | null>(null);
  const pausedMoreRef = useRef(false);

  const media = controlled ? items : internalMedia;
  const hasMore = controlled ? Boolean(hasMoreProp) : internalHasMore;

  const revealControls = () => {
    setControlsVisible(true);
    setInteractionAt(Date.now());
  };

  const loadInternalPage = useCallback(
    async (initial = false, force = false) => {
      if (controlled || !mediaPath) return false;
      if (!initial && (!hasMoreRef.current || (pausedMoreRef.current && !force))) {
        return false;
      }
      if (!initial && moreInFlightRef.current) return moreInFlightRef.current;

      const run = async () => {
        if (initial) {
          cursorRef.current = null;
          hasMoreRef.current = true;
          pausedMoreRef.current = false;
        }
        if (!initial && force) pausedMoreRef.current = false;

        let lastError: unknown;
        try {
          for (let attempt = 0; attempt < MEDIA_PAGE_RETRIES; attempt++) {
            try {
              const page = await fetchMediaPage(
                mediaPath,
                initial ? null : cursorRef.current
              );
              const items = variant === "wall" ? newestFirst(page.items) : page.items;
              setInternalMedia((prev) =>
                initial ? items : appendUniqueById(prev, items)
              );
              cursorRef.current = page.nextCursor;
              hasMoreRef.current = !page.complete && Boolean(page.nextCursor);
              pausedMoreRef.current = false;
              setInternalHasMore(hasMoreRef.current);
              return true;
            } catch (err) {
              lastError = err;
              if (!isRetryableMediaError(err) || attempt === MEDIA_PAGE_RETRIES - 1) {
                break;
              }
              await waitMs(mediaPageRetryDelayMs(attempt));
            }
          }

          console.error(lastError);
          if (!initial) pausedMoreRef.current = true;
          reportApiError(lastError, "Failed to load slideshow media.");
          return false;
        } finally {
          setLoading(false);
        }
      };

      if (initial) {
        setLoading(true);
        return run();
      }

      const promise = run();
      moreInFlightRef.current = promise;
      void promise.finally(() => {
        if (moreInFlightRef.current === promise) moreInFlightRef.current = null;
      });
      return promise;
    },
    [controlled, mediaPath, variant]
  );

  const refreshInternalNew = useCallback(async () => {
    if (controlled || !mediaPath || newerInFlightRef.current) {
      return newerInFlightRef.current ?? undefined;
    }

    newerInFlightRef.current = (async () => {
      try {
        const page = await fetchMediaPage(mediaPath, null);
        const items = variant === "wall" ? newestFirst(page.items) : page.items;
        setInternalMedia((prev) => prependNewerById(prev, items));
      } catch (err) {
        console.error(err);
      } finally {
        newerInFlightRef.current = null;
      }
    })();

    return newerInFlightRef.current;
  }, [controlled, mediaPath, variant]);

  const requestMore = useCallback(
    async (force = false) => {
      if (controlled) {
        const ok = await onLoadMore?.({ force });
        return ok !== false;
      }
      return loadInternalPage(false, force);
    },
    [controlled, onLoadMore, loadInternalPage]
  );

  useEffect(() => {
    if (!open) return;

    setCurrentIndex(initialIndex);
    setPaused(false);
    setControlsVisible(true);
    setInteractionAt(Date.now());
    setStyle(
      visibleStyle(
        variant === "wall" ? "rain" : lockStyle ? defaultStyle : (readStoredStyle(persistKey) ?? defaultStyle),
        variant
      )
    );
    pendingAdvanceRef.current = false;
    currentIdRef.current = null;

    if (!controlled) {
      void loadInternalPage(true);
    } else {
      setLoading(false);
    }
  }, [open, initialIndex, controlled, loadInternalPage]);

  useEffect(() => {
    if (!open) return;
    setStyle(
      visibleStyle(
        variant === "wall" ? "rain" : lockStyle ? defaultStyle : (readStoredStyle(persistKey) ?? defaultStyle),
        variant
      )
    );
  }, [open, defaultStyle, persistKey, lockStyle, variant]);

  useEffect(() => {
    if (!open || variant !== "wall" || style !== "rain") return;

    const refreshTimer = setInterval(() => {
      if (controlled) {
        void onRefreshNew?.();
        return;
      }
      void refreshInternalNew();
    }, RAIN_REFRESH_INTERVAL_MS);

    return () => clearInterval(refreshTimer);
  }, [open, variant, style, controlled, onRefreshNew, refreshInternalNew]);

  useEffect(() => {
    const current = media[currentIndex];
    if (current) currentIdRef.current = current.id;
  }, [media, currentIndex]);

  useEffect(() => {
    if (!open || media.length === 0) return;
    const kept = indexOfId(media, currentIdRef.current);
    if (kept >= 0) {
      setCurrentIndex((idx) => (idx === kept ? idx : kept));
      return;
    }
    setCurrentIndex((idx) => Math.min(idx, media.length - 1));
  }, [media, open]);

  useEffect(() => {
    if (!open || !hasMore || media.length === 0) return;
    if (currentIndex < media.length - SLIDESHOW_PREFETCH_REMAINING) return;
    void requestMore();
  }, [open, hasMore, currentIndex, media.length, requestMore]);

  useEffect(() => {
    if (!pendingAdvanceRef.current) return;
    if (currentIndex < media.length - 1) {
      pendingAdvanceRef.current = false;
      setCurrentIndex((idx) => idx + 1);
      return;
    }
    if (!hasMore) pendingAdvanceRef.current = false;
  }, [media.length, hasMore, currentIndex]);

  const goNext = useCallback(
    (fromUser = false) => {
      if (fromUser) revealControls();
      if (currentIndex < media.length - 1) {
        setCurrentIndex((idx) => idx + 1);
        return;
      }
      if (hasMore) {
        pendingAdvanceRef.current = true;
        void requestMore(fromUser).then((ok) => {
          if (!ok) pendingAdvanceRef.current = false;
        });
        return;
      }
      if (media.length > 0) setCurrentIndex(0);
    },
    [currentIndex, media.length, hasMore, requestMore]
  );

  const goPrevious = useCallback(
    (fromUser = false) => {
      if (fromUser) revealControls();
      if (currentIndex > 0) {
        setCurrentIndex((idx) => idx - 1);
        return;
      }
      if (!hasMore && media.length > 0) {
        setCurrentIndex(media.length - 1);
      }
    },
    [currentIndex, media.length, hasMore]
  );

  useEffect(() => {
    if (!open || paused || style === "rain" || media.length === 0) return;
    if (media.length <= 1 && !hasMore) return;

    const timer = setTimeout(() => {
      goNext(false);
    }, SLIDE_DURATION_MS);

    return () => clearTimeout(timer);
  }, [open, paused, style, media.length, currentIndex, goNext]);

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
      if (e.key === "ArrowRight") goNext(true);
      if (e.key === "ArrowLeft") goPrevious(true);
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
        revealControls();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, goNext, goPrevious]);

  if (!open) return null;

  const current = media[currentIndex] ?? null;
  const footerItem = style === "rain" ? (media[0] ?? null) : current;
  const isPhoto = isPhotoItem(current);
  const blurSrc = lowResUrl(current);

  const showPrevious = () => goPrevious(true);
  const showNext = () => goNext(true);

  const chooseStyle = (next: SlideshowStyle) => {
    if (lockStyle || variant === "wall") return;
    revealControls();
    const resolved = visibleStyle(next, variant);
    setStyle(resolved);
    writeStoredStyle(persistKey, resolved);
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
        variant === "wall" && coverBackgroundUrl
          ? "bg-black"
          : style === "classic"
            ? "bg-black"
            : "bg-[#0b1220]"
      )}
      onPointerDown={revealControls}
    >
      {variant === "wall" && coverBackgroundUrl ? (
        <>
          <img
            src={coverBackgroundUrl}
            alt=""
            aria-hidden
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 z-0 size-full scale-105 object-cover blur-lg brightness-[0.72] saturate-125"
          />
          <div className="pointer-events-none absolute inset-0 z-0 bg-black/25" />
        </>
      ) : null}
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
          {style === "rain"
            ? eventName
              ? `${eventName} photo wall`
              : "Live photo wall"
            : eventName
              ? `${eventName} slideshow`
              : "Slideshow"}
        </span>
        {media.length > 0 && (
          <span className="text-white/60">
            {style === "rain"
              ? `${totalCount ?? media.length}${hasMore && totalCount == null ? "+" : ""} live`
              : `${currentIndex + 1} / ${totalCount ?? media.length}${hasMore && totalCount == null ? "+" : ""}`}
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {style === "rain" && (
            <button
              type="button"
              aria-label={paused ? "Play" : "Pause"}
              onClick={togglePlayback}
              className="inline-flex size-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm hover:bg-black/60"
            >
              {paused ? (
                <PlayIcon weight="fill" className="size-5" />
              ) : (
                <PauseIcon weight="fill" className="size-5" />
              )}
            </button>
          )}
          {variant === "slideshow" && !lockStyle && (
          <div className="flex rounded-full bg-black/40 p-1 backdrop-blur-sm">
            {(
              [
                ["classic", "Classic"],
                ["deck", "Deck"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => chooseStyle(value)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-semibold",
                  style === value ? "bg-white text-black" : "text-white/80 hover:text-white"
                )}
              >
                {label}
              </button>
            ))}
          </div>
          )}
        </div>
      </header>

      <main className="relative z-20 flex flex-1 items-center justify-center overflow-hidden">
        {media.length > 0 && style !== "rain" && (
          <button
            type="button"
            aria-label="Previous"
            onClick={showPrevious}
            className="absolute top-1/2 left-2 z-30 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 sm:left-4 sm:size-12"
          >
            <CaretLeftIcon weight="bold" className="size-6" />
          </button>
        )}
        {media.length > 0 && style !== "rain" && (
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
        ) : style === "rain" && media.length === 0 ? (
          <div className="text-center text-sm text-gray-400">
            No media yet. New uploads will fall onto the photo wall.
          </div>
        ) : !current ? (
          <div className="text-center text-sm text-gray-400">
            No media yet. Upload photos to start the slideshow.
          </div>
        ) : style === "rain" ? (
          <LivePhotoWall media={media} paused={paused} />
        ) : style === "deck" ? (
          <div className="relative h-full w-full">
            {(() => {
              const seen = new Set<number>();
              return ([0, -1, 1, -2, 2] as const).map((offset) => {
              const neighbor = neighborIndex(
                currentIndex,
                offset,
                media.length,
                !hasMore
              );
              if (neighbor < 0 || seen.has(neighbor)) return null;
              seen.add(neighbor);
              const item = media[neighbor];
              if (!item) return null;
              const abs = Math.abs(offset);
              const isCenter = offset === 0;
              const photo = isPhotoItem(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={isCenter ? 0 : -1}
                  aria-label={isCenter ? "Current slide" : "Show this slide"}
                  onClick={() => {
                    if (isCenter) {
                      togglePlayback();
                      return;
                    }
                    revealControls();
                    if (neighbor >= 0) setCurrentIndex(neighbor);
                  }}
                  className="deck-card absolute top-1/2 left-1/2 overflow-hidden rounded-[1.75rem] bg-black/30 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
                  style={{
                    width: "min(72vw, 28rem)",
                    height: "min(68vh, 36rem)",
                    zIndex: 10 - abs,
                    transform: `translate(-50%, -50%) translateX(${offset * 68}%) scale(${
                      isCenter ? 1 : abs === 1 ? 0.84 : 0.7
                    }) rotate(${offset * -6}deg)`,
                    opacity: media.length === 1 && !isCenter ? 0 : abs === 2 ? 0.72 : 1,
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
            });
            })()}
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
          {footerItem?.guestName && (
            <span className="font-medium">
              {style === "rain" ? "Newest" : footerItem.type === "video" ? "Video" : "Photo"} by{" "}
              {footerItem.guestName}
            </span>
          )}
          {footerItem?.caption && (
            <span className="truncate text-gray-300">{footerItem.caption}</span>
          )}
        </div>
        {footerItem?.createdAt && (
          <span className="text-gray-400">
            {new Date(footerItem.createdAt).toLocaleString()}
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
