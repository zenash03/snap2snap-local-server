"use client";

import { StatusScreen, statusPrimaryButton, statusSecondaryButton } from "@/components/status-screen";
import Link from "next/link";
import { useLatestRef } from "@/lib/use-latest-ref";
import { AddToHomeScreen } from "@/components/add-to-home-screen";
import { useCallback, useEffect, useMemo, useRef, useState, FormEvent, ReactNode } from "react";
import { useParams } from "next/navigation";
import { API_URL, apiFetch, ApiError, reportApiError, showErrorAlert } from "@/lib/api";
import { formatEventDate } from "@/lib/format-date";
import {
  getGalleryUnlockToken,
  setGalleryUnlockToken,
  clearGalleryUnlockToken,
} from "@/lib/gallery-unlock";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  ArrowsClockwiseIcon,
  ArrowUpIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  DownloadSimpleIcon,
  FunnelSimpleIcon,
  HeartIcon,
  ImageIcon,
  LockKeyIcon,
  CameraIcon,
  UserCircleIcon,
  UploadSimpleIcon,
  ImagesIcon,
  PlusIcon,
  ShareNetworkIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";
import { LazyGalleryPhoto, GalleryViewPhoto, LazyVideo } from "@/components/lazy-media";
import { GuestUploadDialog } from "@/components/guest-upload-dialog";
import { GuestMyPhotos, GuestMyUploadsDialog, type GuestMediaItem } from "@/components/guest-my-uploads";
import { getGuestSession, saveGuestSession } from "@/lib/guest-session";
import { ShareSheet } from "@/components/share-sheet";
import { GuestRecoveryDialog } from "@/components/guest-recovery-dialog";
import { GuestCollageStudio } from "@/components/guest-collage-studio";
import { GuestQuickCamera } from "@/components/guest-quick-camera";
import { eventAnnouncement, eventPageUrl, mediaPageUrl, INSTAGRAM_SHARE_NOTE } from "@/lib/share-links";
import { useBaseWebUrl } from "@/lib/use-base-web-url";
import {
  MEDIA_PAGE_RETRIES,
  MEDIA_PAGE_SIZE,
  appendUniqueById,
  isRetryableMediaError,
  mediaPageRetryDelayMs,
  waitMs,
  type LoadMoreOptions,
} from "@/lib/media-list";
import { guestTheme, useGuestTemplateOnRoot } from "@/lib/guest-theme";
import {
  templatePageStyle,
  themeToTemplate,
  type EventTemplate,
  type GalleryGap,
  type ThemeDefinition,
} from "@/lib/event-templates";
import { cn } from "@/lib/utils";

type PublicEvent = {
  slug: string;
  name: string;
  eventDate: string | null;
  coverImageUrl: string | null;
  uploadsEnabled: boolean;
  guestDownloadsEnabled?: boolean;
  useFrame?: boolean;
  allowOriginalDownload?: boolean;
  uploadsDeadline?: string | null;
  uploadsClosedByDeadline?: boolean;
  uploadWindowMonths?: number;
  protected: boolean;

  primaryColor: string;
  backgroundVariant: "dark" | "light";
  template?: string;
  /** The resolved theme (plan rules already applied by the API). */
  theme?: ThemeDefinition;
  /** Loadable URLs for the theme's uploaded frame images. */
  themeImages?: Record<string, string>;
  povEnabled: boolean;
  povMaxPerGuest: number;
  povRevealAt: string | null;

  coverLayout: "banner" | "card";
  coverOverlay: "none" | "gradient";
  likesEnabled?: boolean;
  requireMediaApproval?: boolean;
  leaderboardEnabled?: boolean;
  votingEnabled?: boolean;
  votingDeadline?: string | null;
  showVoteCounts?: boolean;
  winner?: {
    kind: string;
    displayName: string;
    announcedAt: string;
    mediaId: string | null;
  } | null;
};

type MediaItem = {
  id: string;
  storageKey: string;
  type: "photo" | "video";
  mimeType: string;
  fileSize: number;
  guestName: string | null;
  caption: string | null;
  createdAt: string;
  url: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  likesCount: number | null;
  liked?: boolean;
};

type MediaResponse = {
  items: MediaItem[];
  nextCursor: string | null;
  totalCount: number;
  revealAt?: string | null;
};

type GalleryFilter = "all" | "photos" | "videos" | "liked";

/** How often an open album checks for other guests' new uploads. */
const NEW_MEDIA_CHECK_MS = 25_000;
const NEW_MEDIA_CHECK_SIZE = 24;

const GALLERY_FILTERS: { value: GalleryFilter; label: string }[] = [
  { value: "all", label: "All moments" },
  { value: "photos", label: "Photos" },
  { value: "videos", label: "Videos" },
  { value: "liked", label: "Most liked" },
];

const MASONRY_ASPECTS = [
  "aspect-[4/5]",
  "aspect-[5/4]",
  "aspect-[3/4]",
  "aspect-[16/10]",
  "aspect-[1/1]",
  "aspect-[3/5]",
  "aspect-[4/3]",
];

function isRetryableLikeError(error: unknown) {
  if (!(error instanceof ApiError)) return true;
  return error.status === 408 || error.status >= 500;
}

async function postLike(slug: string, mediaId: string, guestId: string) {
  let lastError: unknown;

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await apiFetch<{ likesCount: number; liked: boolean }>(
        `/e/${slug}/media/${mediaId}/like`,
        {
          method: "POST",
          body: JSON.stringify({ guestId }),
        }
      );
    } catch (error) {
      lastError = error;
      if (!isRetryableLikeError(error) || attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
    }
  }

  throw lastError;
}

function MediaTile({
  item,
  likesEnabled,
  downloadsEnabled,
  canLike,
  showCounts,
  aspectClass,
  showNames = true,
  className,
  onOpen,
  onLike,
}: {
  item: MediaItem;
  likesEnabled: boolean;
  downloadsEnabled: boolean;
  canLike: boolean;
  showCounts: boolean;
  aspectClass?: string;
  /** Guest name and caption over the photo (off for polaroid prints, which show them below). */
  showNames?: boolean;
  className?: string;
  onOpen: () => void;
  onLike: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const isPhoto = item.type === "photo" || item.mimeType.startsWith("image/");
  const label = item.guestName ?? "Guest";

  return (
    <div
      className={cn(
        "group relative w-full overflow-hidden rounded-xl",
        aspectClass ?? "aspect-[4/5]",
        "bg-muted",
        className
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open media by ${label}`}
        className="absolute inset-0 block size-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {broken ? (
          <span
            className={cn(
              "flex size-full flex-col items-center justify-center gap-2 text-xs",
              "text-muted-foreground"
            )}
          >
            <ImageIcon className="size-7" />
            Preview unavailable
          </span>
        ) : isPhoto ? (
          <LazyGalleryPhoto
            thumbnailUrl={item.thumbnailUrl}
            previewUrl={item.previewUrl}
            fullUrl={item.url}
            alt={label}
            onExhausted={() => setBroken(true)}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <LazyVideo
            src={item.url}
            controlsList={downloadsEnabled ? undefined : "nodownload"}
            className="size-full object-cover"
            onError={() => setBroken(true)}
          />
        )}
      </button>

      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2.5",
          showNames ? "bg-gradient-to-t from-black/75 via-black/30 to-transparent pt-10" : "justify-end"
        )}
      >
        {showNames && (
          <div className="min-w-0 text-white">
            {item.guestName && (
              <p className="truncate text-xs font-semibold">{item.guestName}</p>
            )}
            {item.caption && (
              <p className="truncate text-[11px] text-white/75">{item.caption}</p>
            )}
          </div>
        )}

        {likesEnabled && (
          <button
            type="button"
            onClick={onLike}
            disabled={!canLike || item.liked}
            aria-label={item.liked ? "Liked" : "Like"}
            className="pointer-events-auto flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-black/45 px-2.5 text-white backdrop-blur transition hover:bg-black/60 disabled:opacity-100"
          >
            <HeartIcon
              weight={item.liked ? "fill" : "regular"}
              className={cn("size-4", item.liked ? "text-red-500" : "text-white/80")}
            />
            {showCounts && item.likesCount !== null && (
              <span className="text-xs font-medium">{item.likesCount}</span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

const GALLERY_GAP: Record<GalleryGap, string> = { tight: "gap-1", normal: "gap-2", airy: "gap-4" };
const GALLERY_ITEM_GAP: Record<GalleryGap, string> = { tight: "mb-1", normal: "mb-2", airy: "mb-4" };

/** Container classes for the theme's gallery layout. */
function galleryLayoutClass(gallery: EventTemplate["gallery"]) {
  const gap = GALLERY_GAP[gallery.gap];
  if (gallery.layout === "grid") return cn("grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5", gap);
  if (gallery.layout === "polaroid") {
    return cn("grid grid-cols-2 px-1 py-1 sm:grid-cols-3 lg:grid-cols-4", gallery.gap === "tight" ? "gap-3" : "gap-5");
  }
  return cn("columns-2 sm:columns-3 lg:columns-4", gap);
}

function StateMessage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("px-4 py-10 text-center text-sm", className)}>{children}</div>;
}

export default function GuestEventPage() {
  const params = useParams();
  const slug = params?.slug as string;

  const initialGuest =
    typeof window !== "undefined" && slug ? getGuestSession(slug) : null;

  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [eventError, setEventError] = useState<string | null>(null);

  // Guest name and welcome step
  const [guestName, setGuestName] = useState(initialGuest?.name ?? "");
  const [guestId, setGuestId] = useState(initialGuest?.guestId ?? "");
  const [welcomeDone, setWelcomeDone] = useState(Boolean(initialGuest));
  const [shareItem, setShareItem] = useState<MediaItem | null>(null);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const baseWebUrl = useBaseWebUrl();
  const [myUploadsRefreshKey, setMyUploadsRefreshKey] = useState(0);

  // Upload popup
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [collageOpen, setCollageOpen] = useState(false);
  const [collageStartId, setCollageStartId] = useState<string | null>(null);
  const [collageFiles, setCollageFiles] = useState<File[] | null>(null);
  const [cameraMode, setCameraMode] = useState<"photo" | "collage" | null>(null);
  // Phones: bottom bar switches between the album and the guest's own photos.
  const [mobileTab, setMobileTab] = useState<"album" | "mine">("album");

  // Gallery protection
  const [galleryUnlocked, setGalleryUnlocked] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);

  // Gallery state
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [mediaHasMore, setMediaHasMore] = useState(false);
  const [mediaTotalCount, setMediaTotalCount] = useState<number | null>(null);
  // Photos added by other guests since the album last loaded.
  const [newMediaCount, setNewMediaCount] = useState(0);
  const [revealAt, setRevealAt] = useState<string | null>(null);
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>("all");
  const pendingLikesRef = useRef(new Set<string>());
  const mediaCursorRef = useRef<string | null>(null);
  const mediaHasMoreRef = useRef(false);
  const moreInFlightRef = useRef<Promise<boolean> | null>(null);
  const morePausedRef = useRef(false);

  // Lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const loadEvent = async () => {
      setLoadingEvent(true);
      setEventError(null);
      try {
        const res = await apiFetch(`/e/${slug}`);
        const loaded = res as PublicEvent;
        setEvent(loaded);

        if (!loaded.protected) {
          setGalleryUnlocked(true);
        } else if (getGalleryUnlockToken(slug)) {
          setGalleryUnlocked(true);
        } else {
          setGalleryUnlocked(false);
        }
      } catch (err) {
        console.error(err);
        // A missing event gets its own full-page screen; no extra alert.
        if (!(err instanceof ApiError && err.status === 404)) {
          reportApiError(err, "Failed to load event.");
        }
      } finally {
        setLoadingEvent(false);
      }
    };

    if (slug) {
      loadEvent();
    }
  }, [slug]);

  // "Liked" makes no sense once the organizer turns likes off.
  if (event && !event.likesEnabled && galleryFilter === "liked") {
    setGalleryFilter("all");
  }

  const loadMedia = useCallback(
    async (initial = false, options: LoadMoreOptions = {}) => {
      if (!slug || !galleryUnlocked) return false;
      if (!initial && (!mediaHasMoreRef.current || !mediaCursorRef.current)) return false;
      if (!initial && morePausedRef.current && !options.force) return false;
      if (!initial && moreInFlightRef.current) return moreInFlightRef.current;

      const fetchPage = async () => {
        const query = new URLSearchParams();
        query.set("limit", String(MEDIA_PAGE_SIZE));
        if (!initial && mediaCursorRef.current) {
          query.set("cursor", mediaCursorRef.current);
        }
        if (guestId) {
          query.set("guestId", guestId);
        }
        if (galleryFilter !== "all") {
          query.set("filter", galleryFilter);
        }

        return apiFetch(`/e/${slug}/media?${query.toString()}`) as Promise<MediaResponse>;
      };

      const applyPage = (res: MediaResponse) => {
        if (initial) {
          setMedia(res.items);
          setMediaTotalCount(res.totalCount);
          setNewMediaCount(0);
        } else {
          setMedia((prev) => appendUniqueById(prev, res.items));
        }

        mediaCursorRef.current = res.nextCursor;
        mediaHasMoreRef.current = Boolean(res.nextCursor);
        morePausedRef.current = false;
        setMediaHasMore(Boolean(res.nextCursor));
        setRevealAt(res.revealAt ?? null);
      };

      const run = async () => {
        if (initial) {
          mediaCursorRef.current = null;
          mediaHasMoreRef.current = true;
          morePausedRef.current = false;
        }
        if (!initial && options.force) {
          morePausedRef.current = false;
        }

        setLoadingMedia(true);
        let lastError: unknown;

        try {
          for (let attempt = 0; attempt < MEDIA_PAGE_RETRIES; attempt++) {
            try {
              applyPage(await fetchPage());
              return true;
            } catch (err) {
              lastError = err;
              if (err instanceof ApiError && err.status === 403) {
                clearGalleryUnlockToken(slug);
                setGalleryUnlocked(false);
                setMedia([]);
                setMediaTotalCount(null);
                mediaCursorRef.current = null;
                mediaHasMoreRef.current = false;
                morePausedRef.current = true;
                setMediaHasMore(false);
                return false;
              }
              if (!isRetryableMediaError(err) || attempt === MEDIA_PAGE_RETRIES - 1) {
                break;
              }
              await waitMs(mediaPageRetryDelayMs(attempt));
            }
          }

          console.error(lastError);
          if (!initial) morePausedRef.current = true;
          reportApiError(
            lastError,
            initial ? "Failed to load moments." : "Failed to load more moments."
          );
          return false;
        } finally {
          setLoadingMedia(false);
        }
      };

      if (initial) {
        return run();
      }

      moreInFlightRef.current = run().finally(() => {
        moreInFlightRef.current = null;
      });
      return moreInFlightRef.current;
    },
    [slug, galleryUnlocked, guestId, galleryFilter]
  );

  useEffect(() => {
    if (!slug || !event || !galleryUnlocked) return;
    void loadMedia(true);
  }, [slug, event, galleryUnlocked, galleryFilter, loadMedia]);

  // Check for new uploads while the album is open and visible, and offer
  // them in a "new photos" pill rather than moving the grid under the guest.
  const knownMediaRef = useLatestRef(media);
  const knownTotalRef = useLatestRef(mediaTotalCount);
  useEffect(() => {
    if (!slug || !event || !galleryUnlocked || galleryFilter === "liked") return;
    let cancelled = false;
    let inFlight = false;

    const check = async () => {
      if (inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        const query = new URLSearchParams({ limit: String(NEW_MEDIA_CHECK_SIZE) });
        if (guestId) query.set("guestId", guestId);
        if (galleryFilter !== "all") query.set("filter", galleryFilter);
        const res = (await apiFetch(`/e/${slug}/media?${query.toString()}`)) as MediaResponse;
        if (cancelled) return;
        const known = new Set(knownMediaRef.current.map((item) => item.id));
        const unseen = res.items.filter((item) => !known.has(item.id)).length;
        const grown = res.totalCount - (knownTotalRef.current ?? res.totalCount);
        setNewMediaCount(Math.max(unseen, grown, 0));
      } catch {
        // A missed check is harmless; the next one tries again.
      } finally {
        inFlight = false;
      }
    };

    const timer = window.setInterval(() => void check(), NEW_MEDIA_CHECK_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [slug, event, galleryUnlocked, galleryFilter, guestId, knownMediaRef, knownTotalRef]);

  const showNewMedia = async () => {
    const section = document.getElementById("album-grid");
    if (section) {
      const top = section.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
    await loadMedia(true);
  };

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!slug || !unlockPassword.trim()) return;

    setUnlocking(true);

    try {
      const res = await apiFetch(`/e/${slug}/unlock`, {
        method: "POST",
        body: JSON.stringify({ password: unlockPassword }),
      });

      const { galleryToken } = res as { galleryToken?: string };
      if (!galleryToken) {
        showErrorAlert("Unlock failed. Please try again.");
        return;
      }
      setGalleryUnlockToken(slug, galleryToken);
      setGalleryUnlocked(true);
      setUnlockPassword("");
    } catch (err) {
      reportApiError(err, "Incorrect password. Please try again.", {
        showAuthFailureDetail: true,
      });
    } finally {
      setUnlocking(false);
    }
  };

  const handleWelcomeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !slug) return;
    const legacy = getGuestSession(slug);
    try {
      const created = await apiFetch<{ guestId: string; displayName: string }>(
        `/e/${slug}/guest/session`,
        {
          method: "POST",
          body: JSON.stringify({
            displayName: guestName.trim(),
            legacyGuestId: legacy?.guestId,
          }),
        }
      );
      const session = saveGuestSession(slug, created.displayName, created.guestId);
      setGuestName(session.name);
      setGuestId(session.guestId);
    } catch {
      const session = saveGuestSession(slug, guestName);
      setGuestName(session.name);
      setGuestId(session.guestId);
    }
    setWelcomeDone(true);
  };

  const handleLike = async (item: MediaItem) => {
    const competition = Boolean(
      event?.leaderboardEnabled || event?.votingEnabled || event?.votingDeadline
    );
    if (!event?.likesEnabled || !guestId) return;
    if (competition && event.votingEnabled === false) return;
    if (pendingLikesRef.current.has(item.id)) return;

    pendingLikesRef.current.add(item.id);
    const previousCount = item.likesCount;
    const removing = Boolean(item.liked);

    setMedia((prev) =>
      prev.map((m) =>
        m.id === item.id
          ? {
              ...m,
              likesCount:
                m.likesCount === null
                  ? null
                  : Math.max(0, m.likesCount + (removing ? -1 : 1)),
              liked: !removing,
            }
          : m
      )
    );

    try {
      const path = `/e/${slug}/media/${item.id}/like`;
      const { likesCount, liked } = removing
        ? await apiFetch<{ likesCount: number | null; liked: boolean }>(path, {
            method: "DELETE",
            body: JSON.stringify({ guestId }),
          })
        : await postLike(slug, item.id, guestId);
      setMedia((prev) =>
        prev.map((m) =>
          m.id === item.id ? { ...m, likesCount, liked: liked ?? !removing } : m
        )
      );
    } catch (err) {
      setMedia((prev) =>
        prev.map((m) =>
          m.id === item.id
            ? { ...m, likesCount: previousCount, liked: removing }
            : m
        )
      );
      reportApiError(err, removing ? "Failed to remove this vote." : "Failed to like this moment.");
    } finally {
      pendingLikesRef.current.delete(item.id);
    }
  };

  const handleDownload = async (item: MediaItem) => {
    if (!event?.guestDownloadsEnabled || downloading) return;
    setDownloading(true);
    try {
      const { url } = await apiFetch<{ url: string }>(
        `/e/${slug}/media/${item.id}/download`
      );
      const frame = document.createElement("iframe");
      frame.style.display = "none";
      frame.src = `${API_URL}${url}`;
      document.body.appendChild(frame);
      window.setTimeout(() => frame.remove(), 60_000);
    } catch (err) {
      reportApiError(err, "Download isn't available for this event.");
    } finally {
      setDownloading(false);
    }
  };

  const currentLightboxItem = media[lightboxIndex] ?? null;

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const template = useMemo(
    () => (event ? themeToTemplate(event.theme, event.backgroundVariant, event.themeImages) : null),
    [event]
  );
  useGuestTemplateOnRoot(template);

  if (loadingEvent) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center bg-background p-6">
        <div role="status" className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
          <span aria-hidden="true" className="size-8 animate-spin rounded-full border-2 border-muted-foreground/25 border-t-[var(--highlight)]" />
          Loading event…
        </div>
      </div>
    );
  }

  if (eventError || !event) {
    return (
      <StatusScreen
        code="404"
        title="We couldn't open this event."
        description="The link may be mistyped, or the organizer may have removed the event. Check the link or scan the event's QR code again. If your signal is weak, try again in a moment."
        actions={
          <>
            <button type="button" onClick={() => window.location.reload()} className={statusPrimaryButton}>
              Try again
            </button>
            <Link href="/" className={statusSecondaryButton}>
              Go to Snap2Snap
            </Link>
          </>
        }
      />
    );
  }

  const activeTemplate = template ?? themeToTemplate(null);
  const gallery = activeTemplate.gallery;
  const isLightAlbum = activeTemplate.mode === "light";
  const t = guestTheme(isLightAlbum);
  const pageStyle = templatePageStyle(activeTemplate);
  const hasCover = Boolean(event.coverImageUrl);
  const galleryLocked = event.protected && !galleryUnlocked;
  const povLimited = event.povEnabled && event.povMaxPerGuest > 0;
  const likesEnabled = Boolean(event.likesEnabled);
  const competition = Boolean(
    event.leaderboardEnabled || event.votingEnabled || event.votingDeadline
  );
  const votingOpen = !competition || event.votingEnabled !== false;
  const showCounts = event.showVoteCounts !== false;
  const downloadsEnabled = event.guestDownloadsEnabled !== false;
  const framesEnabled = Boolean(event.useFrame);
  const originalsEnabled = downloadsEnabled && (!framesEnabled || event.allowOriginalDownload !== false);
  // Album photos may be reused in a collage only when guests are allowed to download them.
  const collageAlbumPhotos =
    downloadsEnabled && !galleryLocked
      ? media.filter((item) => item.type === "photo" || item.mimeType.startsWith("image/"))
      : [];
  const shareOwnUpload = (item: GuestMediaItem) =>
    setShareItem({
      ...item,
      storageKey: "",
      fileSize: 0,
      createdAt: item.createdAt ?? "",
    });
  const openCollage = (startWithId: string | null = null) => {
    setCollageStartId(startWithId);
    setCollageFiles(null);
    setCollageOpen(true);
  };
  const galleryFilters = GALLERY_FILTERS.filter(
    (option) => option.value !== "liked" || likesEnabled
  );

  const coverShade =
    event.coverOverlay === "gradient"
      ? "from-black/65 via-black/15 to-transparent"
      : "from-black/20 via-transparent to-transparent";

  const stats = [
    {
      label: "Moments",
      value: galleryLocked
        ? "—"
        : mediaTotalCount !== null
          ? String(mediaTotalCount)
          : loadingMedia
            ? "…"
            : String(media.length),
    },
    { label: "Uploads", value: event.uploadsEnabled ? "Open" : "Closed" },
    ...(povLimited ? [{ label: "Shots each", value: String(event.povMaxPerGuest) }] : []),
  ];

  const inputClass = cn(
    "h-12 w-full rounded-xl border px-4 text-sm outline-none focus:ring-2",
    t.input
  );

  // ── Step 1: Welcome ────────────────────────────────────────────────
  if (!welcomeDone) {
    return (
      <div
        className={cn(
          "flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-8",
          t.page
        )}
        style={pageStyle}
      >
        <img
          src="/snap2snap-logo.svg"
          alt="Snap2Snap"
          className="guest-entrance-item h-9 w-auto"
        />

        <div
          className={cn(
            "guest-entrance-item w-full max-w-md overflow-hidden rounded-[calc(var(--radius)*3.2)] border shadow-[0_24px_80px_-24px_color-mix(in_oklch,var(--primary)_40%,transparent)]",
            t.surface
          )}
        >
          {hasCover && (
            <div className="relative h-52 w-full overflow-hidden sm:h-60">
              <img
                src={event.coverImageUrl!}
                alt={event.name}
                className="size-full object-cover"
              />
              <div className={`absolute inset-0 bg-gradient-to-t ${coverShade}`} />
            </div>
          )}

          <div className="space-y-5 px-6 pb-6 pt-6">
            <div className="guest-entrance-item guest-entrance-item-1 space-y-1.5 text-center">
              <h1 className="text-2xl font-extrabold leading-tight tracking-tight">
                {event.name}
              </h1>
              {event.eventDate && (
                <p className={cn("text-sm", t.muted)}>{formatEventDate(event.eventDate)}</p>
              )}
              <p className={cn("text-sm", t.muted)}>
                Share your photos and videos from this event.
              </p>
            </div>

            <form
              className="guest-entrance-item guest-entrance-item-2 space-y-3"
              onSubmit={handleWelcomeSubmit}
            >
              <div className="space-y-1.5">
                <label className={cn("text-xs font-medium", t.muted)} htmlFor="guest-name">
                  Your name
                </label>
                <input
                  id="guest-name"
                  className={inputClass}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Alex"
                  autoFocus
                />
              </div>
              <Button
                type="submit"
                disabled={!guestName.trim()}
                className={cn(
                  "guest-entrance-item guest-entrance-item-3 h-14 w-full rounded-2xl text-base font-bold",
                  t.cta
                )}
              >
                Let&apos;s go
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ── Step 2: Album ──────────────────────────────────────────────────
  return (
    <div className={cn("min-h-screen pb-28 sm:pb-12", t.page)} style={pageStyle}>
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-6">
        <img src="/snap2snap-logo.svg" alt="Snap2Snap" className="h-8 w-auto" />
        <div className="flex items-center gap-3">
          <button type="button" className={cn("text-xs underline", t.muted)} onClick={() => setRecoveryOpen(true)}>
            Protect my identity
          </button>
          {guestName && (
            <span className={cn("max-w-[40%] truncate text-xs", t.muted)}>Hi, {guestName}</span>
          )}
        </div>
      </header>

      {/* Cover only exists when there is one — no empty band otherwise. */}
      {hasCover && (
        <div className={cn("mx-auto max-w-3xl px-4 sm:px-6", mobileTab === "mine" && "max-sm:hidden")}>
          <div className="relative aspect-[16/10] max-h-80 w-full overflow-hidden rounded-3xl">
            <img
              src={event.coverImageUrl!}
              alt=""
              aria-hidden
              className="size-full object-cover"
            />
            <div className={`absolute inset-0 bg-gradient-to-t ${coverShade}`} />
          </div>
        </div>
      )}

      <div className={cn("mx-auto mt-6 max-w-3xl space-y-5 px-4 sm:px-6", mobileTab === "mine" && "max-sm:hidden")}>
        <div className="space-y-1.5 text-center">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            {event.name}
          </h1>
          {event.eventDate && (
            <p className={cn("text-sm", t.muted)}>{formatEventDate(event.eventDate)}</p>
          )}
        </div>

        {event.winner?.displayName && (
          <div className={cn("rounded-3xl border p-4 text-center", t.surface)}>
            <p className="text-xs font-semibold uppercase tracking-wide">Announced winner</p>
            <p className="mt-1 text-lg font-bold">{event.winner.displayName}</p>
            <p className={cn("mt-1 text-xs", t.muted)}>This announcement is public. Guests are not emailed automatically.</p>
            <p className="mt-2 text-[11px] text-muted-foreground">Powered by Snap2Snap</p>
          </div>
        )}

        {event.uploadsClosedByDeadline && event.uploadsDeadline && (
          <p className={cn("text-center text-sm", t.muted)}>
            Uploads closed on{" "}
            {new Date(event.uploadsDeadline).toLocaleDateString(undefined, {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
            . The upload window is {event.uploadWindowMonths ?? 1}{" "}
            {(event.uploadWindowMonths ?? 1) === 1 ? "month" : "months"} after the event date.
          </p>
        )}

        <div className={cn("flex divide-x rounded-3xl border py-4", t.surface, t.divide)}>
          {stats.map((stat) => (
            <div key={stat.label} className="flex-1 px-2 text-center">
              <p className="font-heading text-xl font-bold tracking-tight sm:text-2xl">{stat.value}</p>
              <p className={cn("mt-0.5 text-xs", t.muted)}>{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            className={cn("hidden h-14 flex-1 rounded-2xl text-base font-bold sm:inline-flex", t.cta)}
            onClick={() => setUploadPanelOpen(true)}
            disabled={!event.uploadsEnabled}
          >
            <PlusIcon weight="bold" className="size-5" />
            Add photos
          </Button>

          <Button
            type="button"
            variant="outline"
            className={cn("hidden h-14 flex-1 rounded-2xl border text-base font-bold sm:inline-flex", t.tileBtn)}
            onClick={() => setCameraMode("photo")}
            disabled={!event.uploadsEnabled}
          >
            <CameraIcon weight="bold" className="size-5" />
            Take photo
          </Button>

          <Button
            type="button"
            variant="outline"
            className={cn("hidden h-14 flex-1 rounded-2xl border text-base font-bold sm:inline-flex", t.tileBtn)}
            onClick={() => openCollage()}
          >
            <SquaresFourIcon weight="bold" className="size-5" />
            Create collage
          </Button>

          <Button
            type="button"
            variant="outline"
            aria-label="Upload from library"
            title="Upload from library"
            className={cn("size-12 shrink-0 rounded-2xl border p-0 sm:hidden", t.tileBtn)}
            onClick={() => setUploadPanelOpen(true)}
            disabled={!event.uploadsEnabled}
          >
            <UploadSimpleIcon weight="bold" className="size-5" />
          </Button>

          {guestId && (
            <GuestMyUploadsDialog
              slug={slug}
              guestId={guestId}
              guestName={guestName}
              refreshKey={myUploadsRefreshKey}
              light={isLightAlbum}
              triggerClassName="max-sm:hidden"
              onShare={shareOwnUpload}
              onDeleted={() => loadMedia(true)}
            />
          )}

          {galleryUnlocked && (
            <Button
              type="button"
              variant="outline"
              aria-label="Refresh"
              title="Refresh"
              className={cn("size-12 shrink-0 rounded-2xl border p-0 sm:size-14", t.tileBtn)}
              onClick={() => loadMedia(true)}
              disabled={loadingMedia}
            >
              <ArrowsClockwiseIcon
                weight="bold"
                className={cn("size-5 sm:size-6", loadingMedia && "animate-spin")}
              />
            </Button>
          )}

          {galleryUnlocked && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Filter"
                title="Filter"
                className={cn(
                  "inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border p-0 outline-none sm:size-14",
                  t.tileBtn
                )}
              >
                <FunnelSimpleIcon weight="bold" className="size-5 sm:size-6" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44 rounded-xl p-1">
                {galleryFilters.map((option) => (
                  <DropdownMenuItem
                    key={option.value}
                    onClick={() => setGalleryFilter(option.value)}
                  >
                    {option.label}
                    {galleryFilter === option.value ? (
                      <CheckIcon className="ml-auto size-4" />
                    ) : null}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {event.povEnabled && event.povRevealAt && revealAt && (
          <p className={cn("rounded-2xl border px-4 py-3 text-xs", t.soft, t.muted)}>
            The gallery unlocks on{" "}
            <span className="font-semibold text-inherit">
              {formatEventDate(event.povRevealAt)}
            </span>
            . You can still upload your shots now.
          </p>
        )}

        {povLimited && (
          <p className={cn("rounded-2xl border px-4 py-3 text-xs", t.soft, t.muted)}>
            POV mode: each guest can upload up to{" "}
            <span className="font-semibold text-inherit">
              {event.povMaxPerGuest} photo{event.povMaxPerGuest === 1 ? "" : "s"}
            </span>
            . Make them count.
          </p>
        )}
      </div>

      <section id="album-grid" className={cn("mx-auto mt-6 max-w-6xl scroll-mt-24 px-4 sm:px-6", mobileTab === "mine" && "max-sm:hidden")}>
        {galleryLocked ? (
          <div className={cn("mx-auto max-w-sm rounded-3xl border p-6", t.surface)}>
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                <LockKeyIcon weight="bold" className="size-6" />
              </span>
              <div>
                <h3 className="text-base font-bold">This gallery is protected</h3>
                <p className={cn("mt-1 text-xs", t.muted)}>
                  Enter the event password to view photos and videos.
                </p>
              </div>
            </div>
            <form className="mt-5 space-y-3" onSubmit={handleUnlock}>
              <input
                type="password"
                className={inputClass}
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                placeholder="Gallery password"
                autoComplete="current-password"
              />
              <Button
                type="submit"
                className={cn("h-12 w-full rounded-full text-sm font-bold", t.cta)}
                disabled={unlocking || !unlockPassword.trim()}
              >
                {unlocking ? "Unlocking…" : "Unlock gallery"}
              </Button>
            </form>
          </div>
        ) : loadingMedia && media.length === 0 ? (
          <StateMessage className={t.muted}>Loading moments…</StateMessage>
        ) : revealAt && media.length === 0 ? (
          <StateMessage className={t.muted}>
            The gallery is in POV reveal mode and unlocks on{" "}
            {formatEventDate(event.povRevealAt ?? revealAt)}.
          </StateMessage>
        ) : media.length === 0 ? (
          <StateMessage className={t.muted}>
            {galleryFilter === "all"
              ? "No moments yet. Be the first to add one."
              : "No moments match this filter."}
          </StateMessage>
        ) : (
          <>
            <div className={galleryLayoutClass(gallery)}>
              {media.map((item, idx) => {
                const tile = (
                  <MediaTile
                    item={item}
                    likesEnabled={likesEnabled && votingOpen}
                    downloadsEnabled={downloadsEnabled}
                    canLike={Boolean(guestId)}
                    showCounts={showCounts}
                    aspectClass={
                      gallery.layout === "masonry"
                        ? MASONRY_ASPECTS[idx % MASONRY_ASPECTS.length]
                        : "aspect-square"
                    }
                    showNames={gallery.showNames && gallery.layout !== "polaroid"}
                    className={gallery.layout === "polaroid" ? "rounded-none" : undefined}
                    onOpen={() => openLightbox(idx)}
                    onLike={() => handleLike(item)}
                  />
                );
                if (gallery.layout === "polaroid") {
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "bg-white p-2 pb-1 text-[#2A2A2A] shadow-md ring-1 ring-black/5",
                        idx % 3 === 0 ? "-rotate-1" : idx % 3 === 1 ? "rotate-1" : "rotate-0"
                      )}
                    >
                      {tile}
                      <p className="h-7 truncate px-0.5 pt-1.5 font-heading text-sm leading-tight">
                        {gallery.showNames ? (item.caption ?? item.guestName ?? "") : ""}
                      </p>
                    </div>
                  );
                }
                return (
                  <div
                    key={item.id}
                    className={gallery.layout === "masonry" ? cn(GALLERY_ITEM_GAP[gallery.gap], "break-inside-avoid") : undefined}
                  >
                    {tile}
                  </div>
                );
              })}
            </div>

            {mediaHasMore && (
              <div className="flex justify-center py-6">
                <Button
                  type="button"
                  variant="outline"
                  className={cn("h-12 rounded-full border px-8 text-sm font-semibold", t.tileBtn)}
                  disabled={loadingMedia}
                  onClick={() => void loadMedia(false, { force: true })}
                >
                  {loadingMedia ? "Loading…" : "Load more"}
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      {mobileTab === "mine" && guestId && (
        <section className="mx-auto mt-2 max-w-3xl px-4 sm:hidden">
          <GuestMyPhotos
            slug={slug}
            guestId={guestId}
            guestName={guestName}
            refreshKey={myUploadsRefreshKey}
            light={isLightAlbum}
            showProfile
            uploadsEnabled={event.uploadsEnabled}
            onOpenCamera={() => setCameraMode("photo")}
            onOpenUpload={() => setUploadPanelOpen(true)}
            onShare={shareOwnUpload}
            onDeleted={() => loadMedia(true)}
          />
          <AddToHomeScreen light={isLightAlbum} eventName={event.name} />
        </section>
      )}

      <nav
        aria-label="Album navigation"
        className={cn(
          "fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex w-[min(20rem,calc(100%-2.5rem))] items-center justify-between rounded-full border px-3 py-1.5 shadow-xl backdrop-blur-xl sm:hidden",
          t.line,
          isLightAlbum ? "bg-white/85 shadow-black/10" : "bg-black/60 shadow-black/40"
        )}
      >
        {(
          [
            { tab: "album", label: "Album", Icon: SquaresFourIcon },
            { tab: "mine", label: "Mine", Icon: UserCircleIcon },
          ] as const
        ).map(({ tab, label, Icon }, index) => {
          const active = mobileTab === tab;
          const button = (
            <button
              key={tab}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => {
                setMobileTab(tab);
                window.scrollTo({ top: 0 });
              }}
              className={cn(
                "flex h-12 w-20 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-bold transition-colors",
                active ? "text-primary" : t.muted
              )}
            >
              <Icon weight={active ? "fill" : "bold"} className="size-6" />
              {label}
            </button>
          );
          if (index === 0) return button;
          return [
            <button
              key="camera"
              type="button"
              aria-label="Take a photo"
              className={cn(
                "-my-5 flex size-16 shrink-0 items-center justify-center rounded-full shadow-lg ring-4 transition-transform active:scale-95 disabled:opacity-40",
                isLightAlbum ? "ring-white" : "ring-black/70",
                t.cta
              )}
              onClick={() => setCameraMode("photo")}
              disabled={!event.uploadsEnabled}
            >
              <CameraIcon weight="fill" className="size-7" />
            </button>,
            button,
          ];
        })}
      </nav>

      <GuestUploadDialog
        open={uploadPanelOpen}
        onOpenChange={setUploadPanelOpen}
        slug={slug}
        guestId={guestId}
        guestName={guestName}
        uploadsEnabled={event.uploadsEnabled}
        closedMessage={
          event.uploadsClosedByDeadline
            ? "The upload window for this event has ended."
            : undefined
        }
        povEnabled={event.povEnabled}
        povMaxPerGuest={event.povMaxPerGuest}
        requireMediaApproval={Boolean(event.requireMediaApproval)}
        light={isLightAlbum}
        framePreviewUrl={
          framesEnabled
            ? `${API_URL}/e/${slug}/frame-preview?name=${encodeURIComponent(guestName || "Guest")}`
            : null
        }
        onUploaded={() => {
          setMyUploadsRefreshKey((key) => key + 1);
          loadMedia(true);
        }}
        onOpenCamera={() => setCameraMode("photo")}
      />

      {cameraMode && (
        <GuestQuickCamera
          key={cameraMode}
          initialMode={cameraMode}
          uploadsEnabled={event.uploadsEnabled}
          onClose={() => setCameraMode(null)}
          slug={slug}
          guestId={guestId}
          guestName={guestName}
          requireMediaApproval={Boolean(event.requireMediaApproval)}
          framePreviewUrl={
            framesEnabled
              ? `${API_URL}/e/${slug}/frame-preview?name=${encodeURIComponent(guestName || "Guest")}`
              : null
          }
          onUploaded={() => {
            setMyUploadsRefreshKey((key) => key + 1);
            loadMedia(true);
          }}
          onCollage={(files) => {
            setCameraMode(null);
            setCollageStartId(null);
            setCollageFiles(files);
            setCollageOpen(true);
          }}
        />
      )}

      <GuestCollageStudio
        open={collageOpen}
        onOpenChange={(next) => {
          setCollageOpen(next);
          if (!next) setCollageFiles(null);
        }}
        initialFiles={collageFiles}
        slug={slug}
        eventName={event.name}
        eventSubtitle={
          event.eventDate
            ? formatEventDate(event.eventDate).replace(/^[A-Za-z]+,?\s+/, "")
            : undefined
        }
        eventUrl={eventPageUrl(baseWebUrl, slug)}
        albumPhotos={collageAlbumPhotos}
        template={activeTemplate}
        initialAlbumPhotoId={collageStartId}
        framePreviewUrl={
          framesEnabled
            ? `${API_URL}/e/${slug}/frame-preview?name=${encodeURIComponent(guestName || "Guest")}`
            : null
        }
        uploadsEnabled={event.uploadsEnabled}
        guestId={guestId}
        guestName={guestName}
        onUploaded={() => {
          setMyUploadsRefreshKey((key) => key + 1);
          loadMedia(true);
        }}
      />

      {newMediaCount > 0 && mobileTab === "album" && !lightboxOpen && !galleryLocked && (
        <div className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-40 flex justify-center px-4">
          <button
            type="button"
            onClick={() => void showNewMedia()}
            aria-live="polite"
            className="new-media-pill pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--highlight)] px-5 text-sm font-bold text-[var(--highlight-foreground)] shadow-[0_14px_36px_-12px_rgba(0,0,0,0.55)] transition-transform hover:scale-[1.03] active:scale-95"
          >
            <ArrowUpIcon weight="bold" className="size-4" />
            {newMediaCount === 1 ? "1 new photo" : `${newMediaCount > 99 ? "99+" : newMediaCount} new photos`}
          </button>
        </div>
      )}

      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent
          className={cn(
            "flex h-[min(88vh,820px)] w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-3xl",
            t.dialog
          )}
        >
          <DialogHeader className="px-5 pb-3 pt-5 text-left">
            <DialogTitle className="truncate pr-8 text-base font-bold">
              {currentLightboxItem?.guestName
                ? `By ${currentLightboxItem.guestName}`
                : "Moment"}
            </DialogTitle>
          </DialogHeader>

          <div className="mx-4 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-black">
            {currentLightboxItem ? (
              currentLightboxItem.type === "photo" ||
              currentLightboxItem.mimeType.startsWith("image/") ? (
                <GalleryViewPhoto
                  previewUrl={currentLightboxItem.previewUrl}
                  fullUrl={currentLightboxItem.url}
                  alt={currentLightboxItem.guestName ?? "Media"}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <video
                  src={currentLightboxItem.url}
                  controls
                  controlsList={downloadsEnabled ? undefined : "nodownload"}
                  className="max-h-full max-w-full object-contain"
                />
              )
            ) : (
              <p className="text-sm text-muted-foreground">No media available.</p>
            )}
          </div>

          {currentLightboxItem?.caption && (
            <p className={cn("truncate px-5 pt-3 text-sm", t.muted)}>
              {currentLightboxItem.caption}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <Button
              type="button"
              variant="outline"
              aria-label="Previous"
              className={cn("size-12 rounded-full border p-0", t.tileBtn)}
              disabled={lightboxIndex <= 0}
              onClick={() => setLightboxIndex((i) => i - 1)}
            >
              <CaretLeftIcon weight="bold" className="size-5" />
            </Button>

            <div className="flex items-center gap-3">
              {downloadsEnabled && currentLightboxItem && (
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Download"
                  className={cn("h-12 gap-2 rounded-full border px-3 sm:px-5", t.tileBtn)}
                  disabled={downloading}
                  onClick={() => handleDownload(currentLightboxItem)}
                >
                  <DownloadSimpleIcon weight="bold" className="size-5" />
                  <span className="hidden sm:inline">{downloading ? "Saving…" : "Download"}</span>
                </Button>
              )}
              {likesEnabled && votingOpen && (
                <Button
                  type="button"
                  variant="outline"
                  className={cn("h-12 gap-2 rounded-full border px-5", t.tileBtn)}
                  disabled={!currentLightboxItem || !guestId || currentLightboxItem.liked}
                  onClick={() => currentLightboxItem && handleLike(currentLightboxItem)}
                >
                  <HeartIcon
                    weight={currentLightboxItem?.liked ? "fill" : "regular"}
                    className={cn(
                      "size-5",
                      currentLightboxItem?.liked ? "text-red-500" : "opacity-70"
                    )}
                  />
                  {showCounts ? (currentLightboxItem?.likesCount ?? 0) : ""}
                </Button>
              )}
              <span className={cn("text-xs tabular-nums", t.muted)}>
                {media.length > 0 ? `${lightboxIndex + 1} / ${media.length}` : "0 / 0"}
              </span>
              {currentLightboxItem && collageAlbumPhotos.some((p) => p.id === currentLightboxItem.id) && (
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Make a collage with this photo"
                  title="Make a collage"
                  className={cn("h-12 gap-2 rounded-full border px-3 sm:px-5", t.tileBtn)}
                  onClick={() => {
                    setLightboxOpen(false);
                    openCollage(currentLightboxItem.id);
                  }}
                >
                  <SquaresFourIcon weight="bold" className="size-5" />
                  <span className="hidden sm:inline">Collage</span>
                </Button>
              )}
              {currentLightboxItem && (
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Share"
                  className={cn("h-12 gap-2 rounded-full border px-3 sm:px-5", t.tileBtn)}
                  onClick={() => setShareItem(currentLightboxItem)}
                >
                  <ShareNetworkIcon weight="bold" className="size-5" />
                  <span className="hidden sm:inline">Share</span>
                </Button>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              aria-label="Next"
              className={cn("size-12 rounded-full border p-0", t.tileBtn)}
              disabled={lightboxIndex >= media.length - 1}
              onClick={() => setLightboxIndex((i) => i + 1)}
            >
              <CaretRightIcon weight="bold" className="size-5" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(shareItem)} onOpenChange={(open) => !open && setShareItem(null)}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Share photo</DialogTitle>
          </DialogHeader>
          {shareItem && (
            <ShareSheet
              title={event.name}
              url={mediaPageUrl(baseWebUrl, slug, shareItem.id)}
              message={eventAnnouncement(event.name, mediaPageUrl(baseWebUrl, slug, shareItem.id))}
              extra={
                <div className="space-y-2">
                  {downloadsEnabled && framesEnabled && shareItem.type === "photo" && (
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-xl"
                      onClick={async () => {
                        try {
                          const framed = await apiFetch<{ status: string; url?: string | null }>(
                            `/e/${slug}/media/${shareItem.id}/framed`
                          );
                          if (framed.status !== "ready" || !framed.url) {
                            showErrorAlert("The framed photo is still being prepared. Try again in a moment.");
                            return;
                          }
                          window.open(framed.url, "_blank", "noopener,noreferrer");
                        } catch (error) {
                          reportApiError(error, "Could not prepare the framed photo");
                        }
                      }}
                    >
                      Download framed photo
                    </Button>
                  )}
                  {originalsEnabled && (
                    <Button type="button" variant="outline" className="rounded-xl" onClick={() => handleDownload(shareItem)}>
                      Download original
                    </Button>
                  )}
                  {shareItem.type === "photo" && (
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-xl"
                      onClick={async () => {
                        try {
                          const branded = await apiFetch<{ status: string; url?: string | null }>(
                            `/e/${slug}/media/${shareItem.id}/branded`
                          );
                          if (branded.status !== "ready" || !branded.url) {
                            showErrorAlert("The branded photo is still being prepared. Try again in a moment.");
                            return;
                          }
                          window.open(branded.url, "_blank", "noopener,noreferrer");
                        } catch (error) {
                          reportApiError(error, "Could not prepare the branded photo");
                        }
                      }}
                    >
                      Download branded photo
                    </Button>
                  )}
                  <p className="text-xs text-muted-foreground">{INSTAGRAM_SHARE_NOTE}</p>
                </div>
              }
            />
          )}
        </DialogContent>
      </Dialog>
      <GuestRecoveryDialog
        slug={slug}
        open={recoveryOpen}
        onOpenChange={setRecoveryOpen}
        onRestored={(guest) => {
          setGuestId(guest.guestId);
          setGuestName(guest.displayName);
        }}
      />
    </div>
  );
}