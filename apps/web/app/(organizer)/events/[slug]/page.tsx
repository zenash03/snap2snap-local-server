"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Copy, ExternalLink, Download, LayoutTemplate } from "lucide-react";
import { saveAs } from "file-saver";
import {
  API_URL,
  apiFetch,
  apiFetchBlobWithProgress,
  reportApiError,
  showErrorAlert,
  showSuccessToast,
} from "@/lib/api";
import { useBaseWebUrl } from "@/lib/use-base-web-url";
import { getCategoryIntro } from "@/lib/event-categories";
import {
  hasSeenWelcome,
  markWelcomeSeen,
  shouldShowWelcomeFromOnboarding,
} from "@/lib/auth-redirect";
import { EventWelcomeDialog } from "@/components/event-welcome-dialog";
import {
  QrDownloadDialog,
  type QrDownloadOptions,
} from "@/components/qr-download-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { renderQrCard } from "@/lib/qr-card-renderer";
import { CoverUploadField } from "@/components/cover-upload-field";
import {
  ORGANIZER_PLANS_UI_ENABLED,
  eventHasPaidPlan,
  type EventPlan,
  type PaymentStatus,
} from "@/lib/plans";
import { eventAnnouncement } from "@/lib/share-links";
import { ShareSheet } from "@/components/share-sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEventRoute } from "@/components/organizer/event-route-context";
import { invalidateOrganizerEventsCache } from "@/lib/organizer-events";
import { EventHomeSkeleton } from "@/components/organizer/organizer-loading-skeletons";
import {
  EventSlideshowOverlay,
  enterBrowserFullscreen,
} from "@/components/event-slideshow-overlay";

type EventRecord = {
  id: string;
  name: string;
  slug: string;
  category: string;
  plan: EventPlan;
  paymentStatus: PaymentStatus;
  eventDate: string | null;
  coverImageUrl: string | null;
  coverLayout?: "banner" | "card";
  coverOverlay: "none" | "gradient";
  photoWallCoverBackground?: boolean;
  mediaCount?: number;
  features?: { photoWall?: boolean };
  slideshowStyle?: "classic" | "deck" | "rain" | "mosaic";
};

export default function EventDashboardPage() {
  const router = useRouter();
  const { slug, event, eventReady, setEvent } = useEventRoute();

  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [savingWallBg, setSavingWallBg] = useState(false);
  const [photoWallOpen, setPhotoWallOpen] = useState(false);

  const baseWebUrl = useBaseWebUrl();
  const albumUrl = event ? `${baseWebUrl}/e/${event.slug}` : "";
  const slideshowUrl = event ? `${baseWebUrl}/events/${event.slug}/slideshow` : "";
  const canPhotoWall =
    event?.features?.photoWall ??
    (event ? eventHasPaidPlan(event.plan ?? "free", event.paymentStatus ?? "free") : false);

  const setPhotoWallCoverBackground = async (next: boolean) => {
    if (!event || savingWallBg) return;
    if (next && !event.coverImageUrl) {
      showErrorAlert("Upload a cover photo first.");
      return;
    }
    setSavingWallBg(true);
    try {
      const updated = await apiFetch<EventRecord>(`/events/${event.slug}`, {
        method: "PATCH",
        body: JSON.stringify({ photoWallCoverBackground: next }),
      });
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      invalidateOrganizerEventsCache();
      showSuccessToast(
        "Photo wall updated",
        next ? "Cover shows behind the live photo wall." : "Photo wall uses a solid background."
      );
    } catch (err) {
      reportApiError(err, "Failed to update photo wall background");
    } finally {
      setSavingWallBg(false);
    }
  };
  const qrImageUrl = event
    ? `${API_URL}/qr/${event.slug}?origin=${encodeURIComponent(baseWebUrl)}`
    : "";

  useEffect(() => {
    if (!eventReady) return;
    if (!event) {
      router.replace("/events");
      return;
    }
    if (shouldShowWelcomeFromOnboarding(slug) || !hasSeenWelcome(slug)) {
      // Open once the dashboard has painted.
      const frame = requestAnimationFrame(() => setWelcomeOpen(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [event, eventReady, router, slug]);

  const handleCopy = async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQr = async () => {
    if (!event || downloadingQr) return;
    setDownloadingQr(true);
    try {
      const blob = await apiFetchBlobWithProgress(
        `/qr/${event.slug}?origin=${encodeURIComponent(baseWebUrl)}&download=1`
      );
      saveAs(blob, `${event.slug}-qr.png`);
    } catch (err) {
      reportApiError(err, "Failed to download QR code");
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleDownloadQrTemplate = async ({ layout, greeting }: QrDownloadOptions) => {
    if (!event) return;

    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = `${API_URL}/qr/${event.slug}?origin=${encodeURIComponent(baseWebUrl)}`;

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to load QR image"));
      });

      const dataUrl = await renderQrCard({
        layout,
        eventName: event.name,
        eventDate: event.eventDate,
        greeting,
        qrImage: img,
      });

      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${event.slug}-qr-${layout}.png`;
      link.click();
    } catch (err) {
      reportApiError(err, "Failed to download QR card");
    } finally {
      setQrDialogOpen(false);
    }
  };

  if (!eventReady) {
    return <EventHomeSkeleton />;
  }
  if (!event) {
    return null;
  }

  const coverIsFilled = event.coverLayout !== "card";
  const coverOverlayClass =
    event.coverOverlay === "gradient"
      ? "absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent"
      : "";
  const hasPaid = eventHasPaidPlan(event.plan ?? "free", event.paymentStatus ?? "free");
  const upgradeHref = `/events/${event.slug}/settings?tab=plan`;

  return (
    <div className="space-y-6">
      {ORGANIZER_PLANS_UI_ENABLED && !hasPaid && (
      <div className="rounded-2xl border border-[color-mix(in_srgb,var(--brand-champagne-gold)_35%,transparent)] bg-[color-mix(in_srgb,var(--brand-champagne-gold)_12%,var(--background))] px-4 py-3 text-sm text-foreground">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {event.paymentStatus === "pending"
              ? "Payment is still processing. Paid features unlock after Whop confirms it."
              : event.paymentStatus === "failed"
                ? "The last checkout did not go through. You can try again from the Plan tab."
                : event.paymentStatus === "refunded"
                  ? "This event is back on Free after a refund. Choose Premium or Pro again from the Plan tab."
                  : "You're currently using the limited free plan. Upgrade your event to unlock all features."}
          </p>
          <Link
            href={upgradeHref}
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-md border border-[color-mix(in_srgb,var(--brand-champagne-gold)_40%,transparent)] bg-card px-3 text-sm hover:bg-muted"
          >
            {event.paymentStatus === "pending" ? "View plan" : "Upgrade Plan"}
          </Link>
        </div>
      </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {event.name}
          </h2>
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium capitalize text-primary">
            Plan: {event.plan}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {getCategoryIntro(event.category)}
        </p>
      </div>

      <Card className="overflow-hidden rounded-2xl border-border/70 p-0">
        <CoverUploadField
          slug={event.slug}
          disabled={!hasPaid}
          hasCover={Boolean(event.coverImageUrl)}
          onUploaded={(updated) =>
            setEvent((prev) => (prev ? { ...prev, ...updated } : prev))
          }
        >
          <div className="relative w-full overflow-hidden bg-muted/40">
            {event.coverImageUrl ? (
              <div className="relative">
                <img
                  key={`${event.slug}-${event.coverLayout}-${event.coverImageUrl}`}
                  src={event.coverImageUrl}
                  alt={event.name}
                  className={cn(
                    "aspect-[21/9] max-h-56 w-full sm:max-h-64",
                    coverIsFilled ? "object-cover" : "object-contain bg-muted"
                  )}
                />
                {event.coverOverlay === "gradient" && (
                  <div className={coverOverlayClass} />
                )}
              </div>
            ) : (
              <div className="flex aspect-[21/9] max-h-56 items-center justify-center text-sm text-muted-foreground sm:max-h-64">
                No cover photo yet
              </div>
            )}
          </div>
        </CoverUploadField>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden rounded-2xl border-border/70 bg-gradient-to-br from-brand-purple/5 dark:from-brand-purple/15 via-background to-background">
          <CardHeader className="border-b border-border/50 pb-4">
            <CardTitle className="text-lg">Your Digital Album</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <p className="text-sm text-muted-foreground">
              Guests can upload or view photos and videos through this link. Share
              it with everyone at your event.
            </p>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={albumUrl.replace(/^https?:\/\//, "")}
                className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2 text-sm"
              />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 rounded-xl"
                  onClick={() => {
                    setAnnouncement(eventAnnouncement(event.name, albumUrl));
                    setShareOpen(true);
                  }}
                >
                  Share event
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="shrink-0 rounded-xl"
                  onClick={() => handleCopy(albumUrl)}
                  aria-label="Copy link"
                >
                  <Copy className="h-4 w-4" />
                </Button>
                <a
                  href={albumUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground"
                >
                  Open
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
            {copied && (
              <p className="text-xs text-primary">Link copied to clipboard.</p>
            )}

            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div className="rounded-2xl border-2 border-primary/30 bg-white p-3 shadow-sm">
                <img
                  src={qrImageUrl}
                  alt="Event QR code"
                  className="h-40 w-40 object-contain"
                />
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl"
                    onClick={handleDownloadQr}
                    disabled={downloadingQr}
                  >
                    <Download className="mr-1.5 h-4 w-4" />
                    {downloadingQr ? "Downloading…" : "Download QR"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl"
                    onClick={() => setQrDialogOpen(true)}
                  >
                    <LayoutTemplate className="mr-1.5 h-4 w-4" />
                    Choose template
                  </Button>
                </div>
                <p className="max-w-xs text-xs text-muted-foreground">
                  Download the QR code directly, or pick a printable card layout
                  for table cards and signs.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden rounded-2xl border-border/70 bg-gradient-to-br from-muted/40 via-background to-background">
          <CardHeader className="border-b border-border/50 pb-4">
            <CardTitle className="text-lg">Your Photo Wall</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            {!canPhotoWall ? (
              <p className="text-sm text-muted-foreground">
                Live photo wall is not on this plan.
                {ORGANIZER_PLANS_UI_ENABLED ? (
                  <>
                    {" "}
                    An admin can enable it for the plan, or{" "}
                    <Link href={`/events/${slug}/settings?tab=plan`} className="font-medium text-primary hover:underline">
                      upgrade this event
                    </Link>
                    .
                  </>
                ) : (
                  " An admin can enable it for this event."
                )}
              </p>
            ) : (
            <>
            <p className="text-sm text-muted-foreground">
              Display uploaded photos on projectors or TVs with the live slideshow
              link below.
            </p>

            <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-3">
              <p className="text-sm font-medium">Cover as background</p>
              <p className="text-xs text-muted-foreground">
                Show your event cover behind the live photo wall screen.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={savingWallBg || !event.coverImageUrl}
                  onClick={() => void setPhotoWallCoverBackground(true)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    event.photoWallCoverBackground
                      ? "border-primary bg-primary/10 text-foreground dark:bg-accent"
                      : "border-border bg-background text-muted-foreground hover:text-foreground",
                    !event.coverImageUrl && "cursor-not-allowed opacity-50"
                  )}
                >
                  On
                </button>
                <button
                  type="button"
                  disabled={savingWallBg}
                  onClick={() => void setPhotoWallCoverBackground(false)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    !event.photoWallCoverBackground
                      ? "border-primary bg-primary/10 text-foreground dark:bg-accent"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  Off
                </button>
              </div>
              {!event.coverImageUrl ? (
                <p className="text-xs text-muted-foreground">Upload a cover photo above to enable this.</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={slideshowUrl.replace(/^https?:\/\//, "")}
                className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  setPhotoWallOpen(true);
                  void enterBrowserFullscreen();
                }}
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium text-primary-foreground"
              >
                Open
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>

            <div
              className={cn(
                "relative overflow-hidden rounded-2xl border bg-zinc-900 p-6 text-center text-white",
                "min-h-[220px] flex flex-col items-center justify-center gap-3"
              )}
            >
              <p className="text-sm font-medium">Scan to view or add photos!</p>
              <div className="rounded-lg border-2 border-primary bg-white p-2">
                <img
                  src={qrImageUrl}
                  alt="Slideshow QR preview"
                  className="h-24 w-24 object-contain"
                />
              </div>
              <p className="text-xs text-white/70">
                Open this link on a TV, monitor, or projector for a live photo wall.
              </p>
            </div>

            <p className="text-xs text-muted-foreground">
              Display on: TV · Monitor · Laptop ·{" "}
              <Link
                href="/how-it-works"
                className="font-medium text-primary hover:underline"
              >
                How to do it?
              </Link>
            </p>
            </>
            )}
          </CardContent>
        </Card>
      </div>

      <EventWelcomeDialog
        open={welcomeOpen}
        onOpenChange={(open) => {
          setWelcomeOpen(open);
          if (!open) markWelcomeSeen(slug);
        }}
      />

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Share event</DialogTitle>
          </DialogHeader>
          <ShareSheet
            title={event.name}
            url={albumUrl}
            message={announcement}
            onMessageChange={setAnnouncement}
          />
          <p className="text-xs text-muted-foreground">
            WhatsApp, email, and Gmail open a draft. Nothing is sent until you send it yourself.
          </p>
        </DialogContent>
      </Dialog>

      <QrDownloadDialog
        open={qrDialogOpen}
        onOpenChange={setQrDialogOpen}
        eventName={event.name}
        eventDate={event.eventDate}
        qrImageUrl={qrImageUrl}
        onDownload={handleDownloadQrTemplate}
      />

      <EventSlideshowOverlay
        open={photoWallOpen}
        onClose={() => setPhotoWallOpen(false)}
        mediaPath={`/events/${event.slug}/media`}
        eventName={event.name}
        variant="wall"
        defaultStyle={event.slideshowStyle ?? "rain"}
        persistKey={`${event.slug}-wall`}
        coverBackgroundUrl={
          event.photoWallCoverBackground === true && event.coverImageUrl
            ? event.coverImageUrl
            : null
        }
      />
    </div>
  );
}
