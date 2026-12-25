"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  apiFetch,
  reportApiError,
  showErrorAlert,
  showSuccessToast,
} from "@/lib/api";
import { EVENT_CATEGORIES, type EventCategory } from "@/lib/event-categories";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CoverUploadField } from "@/components/cover-upload-field";
import { EventPlanPicker } from "@/components/event-plan-picker";
import {
  ORGANIZER_PLANS_UI_ENABLED,
  eventHasPaidPlan,
  eventHasProPlan,
  type EventPlan,
  type PaymentStatus,
} from "@/lib/plans";
import {
  ImageIcon,
  Monitor,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from "lucide-react";
import { eventPageUrl, winnerAnnouncement } from "@/lib/share-links";
import { ShareSheet } from "@/components/share-sheet";
import { useBaseWebUrl } from "@/lib/use-base-web-url";
import { useEventRoute } from "@/components/organizer/event-route-context";
import { EventTemplatePicker } from "@/components/event-template-picker";
import { useEventThemes } from "@/lib/use-event-themes";
import {
  EventSettingsFormSkeleton,
  EventSettingsSkeleton,
} from "@/components/organizer/organizer-loading-skeletons";
import {
  fetchOrganizerEvents,
  invalidateOrganizerEventsCache,
} from "@/lib/organizer-events";

type EventFeatures = {
  moderation: boolean;
  passwordProtection: boolean;
  customization: boolean;
  zipDownload: boolean;
  guestLikes: boolean;
  pov: boolean;
  revealDate: boolean;
  photoWall: boolean;
  deleteAll?: boolean;
  maxMediaCount: number;
  uploadWindowMonths?: number;
};

type EventRecord = {
  id: string;
  name: string;
  slug: string;
  category: EventCategory;
  eventDate: string | null;
  createdAt?: string;
  uploadsDeadline?: string | null;
  protected: boolean;
  hasPassword: boolean;
  primaryColor: string;
  backgroundVariant: "dark" | "light";
  template?: string;
  povEnabled: boolean;
  povMaxPerGuest: number;
  povRevealAt: string | null;
  coverLayout: "banner" | "card";
  coverOverlay: "none" | "gradient";
  slideshowStyle?: "classic" | "deck" | "rain" | "mosaic";
  photoWallCoverBackground?: boolean;
  coverImageUrl: string | null;
  uploadsEnabled: boolean;
  guestDownloadsEnabled: boolean;
  requireMediaApproval?: boolean;
  description?: string | null;
  hashtag?: string | null;
  leaderboardEnabled?: boolean;
  votingEnabled?: boolean;
  votingDeadline?: string | null;
  showVoteCounts?: boolean;
  allowSelfVoting?: boolean;
  hideAttribution?: boolean;
  useFrame?: boolean;
  frameKind?: "none" | "snap2snap" | "custom";
  frameKey?: string | null;
  frameImageUrl?: string | null;
  allowOriginalDownload?: boolean;
  winnerDisplayName?: string | null;
  winnerAnnouncedAt?: string | null;
  plan: EventPlan;
  paymentStatus: PaymentStatus;
  features?: EventFeatures;
};

function dateInputValue(iso: string) {
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function addMonths(from: Date, months: number) {
  const next = new Date(from.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

const TABS = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "plan", label: "Plan", icon: Sparkles },
  { id: "appearance", label: "Appearance", icon: ImageIcon },
  { id: "photo-wall", label: "Photo Wall", icon: Monitor },
  { id: "moderation", label: "Moderation", icon: Shield },
  { id: "competition", label: "Competition", icon: Trophy },
] as const;

type TabId = (typeof TABS)[number]["id"];

const VISIBLE_TABS = ORGANIZER_PLANS_UI_ENABLED
  ? TABS
  : TABS.filter((item) => item.id !== "plan");

function settingsTabFromQuery(tab: string | null): TabId {
  if (tab === "plan" && !ORGANIZER_PLANS_UI_ENABLED) return "general";
  if (tab && TABS.some((item) => item.id === tab)) return tab as TabId;
  return "general";
}

export default function EventSettingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { slug, event: routeEvent, eventReady, setEvent } = useEventRoute();
  const event = routeEvent as EventRecord | null;

  const [tab, setTab] = useState<TabId>(() =>
    settingsTabFromQuery(searchParams.get("tab"))
  );
  // Follow ?tab= when it changes (e.g. back/forward or a link).
  const queryTab = searchParams.get("tab");
  const [syncedQueryTab, setSyncedQueryTab] = useState(queryTab);
  if (queryTab !== syncedQueryTab) {
    setSyncedQueryTab(queryTab);
    setTab(settingsTabFromQuery(queryTab));
  }
  const [formsHydrated, setFormsHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formDescription, setFormDescription] = useState("");
  const [formHashtag, setFormHashtag] = useState("");
  const [formVoting, setFormVoting] = useState(false);
  const [formVotingDeadline, setFormVotingDeadline] = useState("");
  const [formShowVotes, setFormShowVotes] = useState(true);
  const [formSelfVote, setFormSelfVote] = useState(false);
  const [formHideAttribution, setFormHideAttribution] = useState(false);
  const [formUseFrame, setFormUseFrame] = useState(false);
  const [formFrameKind, setFormFrameKind] = useState<"snap2snap" | "custom">("snap2snap");
  const [formAllowOriginal, setFormAllowOriginal] = useState(true);
  const [uploadingFrame, setUploadingFrame] = useState(false);
  const [winnerNote, setWinnerNote] = useState<string | null>(null);
  const baseWebUrl = useBaseWebUrl();

  const [formName, setFormName] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formCategory, setFormCategory] = useState<EventCategory>("other");
  const [formProtected, setFormProtected] = useState(false);
  const [formPassword, setFormPassword] = useState("");
  const [formPrimaryColor, setFormPrimaryColor] = useState("#ffffff");
  const [formBackgroundVariant, setFormBackgroundVariant] =
    useState<"dark" | "light">("dark");
  const [formTemplate, setFormTemplate] = useState("classic");
  const themes = useEventThemes();
  const [formPOVEnabled, setFormPOVEnabled] = useState(false);
  const [formPovMaxPerGuest, setFormPovMaxPerGuest] = useState(0);
  const [formPovRevealAt, setFormPovRevealAt] = useState("");
  const [formCoverLayout, setFormCoverLayout] =
    useState<"banner" | "card">("banner");
  const [formCoverOverlay, setFormCoverOverlay] =
    useState<"none" | "gradient">("none");
  const [formSlideshowStyle, setFormSlideshowStyle] =
    useState<"classic" | "deck" | "rain" | "mosaic">("classic");
  const [formPhotoWallCoverBackground, setFormPhotoWallCoverBackground] =
    useState(false);
  const [formUploadsEnabled, setFormUploadsEnabled] = useState(true);
  const [formRequireMediaApproval, setFormRequireMediaApproval] = useState(false);
  const [formGuestDownloadsEnabled, setFormGuestDownloadsEnabled] = useState(true);
  const [formUploadsDeadline, setFormUploadsDeadline] = useState("");
  const [planMessage, setPlanMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void fetchOrganizerEvents<EventRecord[]>({ force: true }).then((events) => {
      if (cancelled) return;
      const found = events.find((item) => item.slug === slug) ?? null;
      if (found) setEvent(found);
    });

    return () => {
      cancelled = true;
    };
  }, [slug, setEvent]);

  useEffect(() => {
    const rawTab = searchParams.get("tab");
    if (
      rawTab === "plan" &&
      !ORGANIZER_PLANS_UI_ENABLED &&
      slug
    ) {
      router.replace(`/events/${slug}/settings?tab=general`, { scroll: false });
    }

  }, [searchParams, router, slug]);

  // Message for ?payment=success|cancelled|failed after returning from Whop.
  const paymentParam = searchParams.get("payment");
  const [shownPaymentParam, setShownPaymentParam] = useState<string | null>(null);
  if (ORGANIZER_PLANS_UI_ENABLED && paymentParam !== shownPaymentParam) {
    setShownPaymentParam(paymentParam);
    if (paymentParam === "success") {
      setPlanMessage("Payment received. Unlocking paid features…");
    } else if (paymentParam === "cancelled") {
      setPlanMessage("Checkout was cancelled. No charge was made.");
    } else if (paymentParam === "failed") {
      setPlanMessage("Payment failed. You can try checkout again.");
    }
  }

  useEffect(() => {
    if (searchParams.get("payment") !== "success" || !slug) return;

    let cancelled = false;

    const receiptId =
      searchParams.get("receipt_id") ?? searchParams.get("receiptId");
    const statusPath = receiptId
      ? `/billing/events/${slug}/status?receiptId=${encodeURIComponent(receiptId)}`
      : `/billing/events/${slug}/status`;

    const poll = async () => {
      for (let attempt = 0; attempt < 15 && !cancelled; attempt += 1) {
        try {
          const status = (await apiFetch(statusPath)) as {
            plan: EventPlan;
            paymentStatus: PaymentStatus;
          };
          if (status.paymentStatus === "paid") {
            const events = await fetchOrganizerEvents<EventRecord[]>({
              force: true,
            });
            const found = events.find((e) => e.slug === slug) ?? null;
            if (!cancelled && found) {
              invalidateOrganizerEventsCache();
              setEvent(found);
              setFormProtected(found.protected);
              setFormPrimaryColor(found.primaryColor ?? "#ffffff");
              setFormBackgroundVariant(found.backgroundVariant ?? "dark");
              setFormTemplate(found.template || "classic");
              setFormPOVEnabled(found.povEnabled ?? false);
              setFormPovMaxPerGuest(found.povMaxPerGuest ?? 0);
              setFormPovRevealAt(
                found.povRevealAt ? found.povRevealAt.slice(0, 10) : ""
              );
              setPlanMessage("Payment confirmed. Paid features are now active.");
            }
            return;
          }
          if (status.paymentStatus === "failed") {
            if (!cancelled) {
              setPlanMessage("Payment failed. You can try checkout again.");
            }
            return;
          }
        } catch {
          // Keep polling until the payment is marked paid.
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    };

    void poll();
    return () => {
      cancelled = true;
    };
  }, [searchParams, slug]);

  useEffect(() => {
    if (!event || !slug) return;
    const payment = searchParams.get("payment");
    if (payment === "success") return;
    if (event.paymentStatus !== "pending") return;

    let cancelled = false;

    const closeAbandonedCheckout = async () => {
      try {
        const updated = (await apiFetch(
          `/billing/events/${slug}/checkout/abandon`,
          { method: "POST" }
        )) as { paymentStatus: PaymentStatus; plan: EventPlan };

        if (cancelled) return;

        setEvent((prev) =>
          prev
            ? {
                ...prev,
                plan: updated.plan,
                paymentStatus: updated.paymentStatus,
              }
            : prev
        );
        setPlanMessage(
          payment === "cancelled"
            ? "Checkout was cancelled. No charge was made."
            : "Checkout was closed. You can choose a plan again."
        );
      } catch {
        // Plan picker still works if Whop close fails.
      }
    };

    void closeAbandonedCheckout();
    return () => {
      cancelled = true;
    };
  }, [event?.id, event?.paymentStatus, slug, searchParams]);

  // Fill the forms from the event when it loads, and again whenever its
  // saved basics change (adjusting state during render, not in an effect).
  const formKey =
    eventReady && event
      ? [slug, event.id, event.eventDate, event.uploadsDeadline, event.name, event.category].join("|")
      : null;
  const [loadedFormKey, setLoadedFormKey] = useState<string | null>(null);
  if (formKey !== loadedFormKey) {
    setLoadedFormKey(formKey);
    if (!event || formKey === null) {
      setFormsHydrated(false);
    } else {
      setFormName(event.name);
      setFormDate(event.eventDate ? dateInputValue(event.eventDate) : "");
      setFormCategory(event.category ?? "other");
      setFormProtected(event.protected);
      setFormPrimaryColor(event.primaryColor ?? "#ffffff");
      setFormBackgroundVariant(event.backgroundVariant ?? "dark");
      setFormTemplate(event.template || "classic");
      setFormPOVEnabled(event.povEnabled ?? false);
      setFormPovMaxPerGuest(event.povMaxPerGuest ?? 0);
      setFormPovRevealAt(event.povRevealAt ? event.povRevealAt.slice(0, 10) : "");
      setFormCoverLayout(event.coverLayout ?? "banner");
      setFormCoverOverlay(event.coverOverlay ?? "none");
      setFormSlideshowStyle(event.slideshowStyle ?? "classic");
      setFormPhotoWallCoverBackground(event.photoWallCoverBackground ?? false);
      setFormUploadsEnabled(event.uploadsEnabled ?? true);
      setFormGuestDownloadsEnabled(event.guestDownloadsEnabled ?? true);
      setFormRequireMediaApproval(event.requireMediaApproval ?? false);
      setFormDescription(event.description ?? "");
      setFormHashtag(event.hashtag ?? "");
      setFormVoting(event.votingEnabled ?? false);
      setFormVotingDeadline(
        event.votingDeadline ? event.votingDeadline.slice(0, 16) : ""
      );
      setFormShowVotes(event.showVoteCounts ?? true);
      setFormSelfVote(event.allowSelfVoting ?? false);
      setFormHideAttribution(event.hideAttribution ?? false);
      setFormUseFrame(event.useFrame ?? false);
      setFormFrameKind(event.frameKind === "custom" ? "custom" : "snap2snap");
      setFormAllowOriginal(event.allowOriginalDownload ?? true);
      setWinnerNote(event.winnerDisplayName ?? null);
      setFormUploadsDeadline(
        event.uploadsDeadline ? dateInputValue(event.uploadsDeadline) : ""
      );
      setFormsHydrated(true);
    }
  }

  useEffect(() => {
    if (eventReady && !event) {
      router.replace("/events");
    }
  }, [event, eventReady, router]);

  const handleSaveGeneral = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;

    if (
      (event.features?.passwordProtection ??
        eventHasPaidPlan(event.plan, event.paymentStatus)) &&
      formProtected &&
      !event.hasPassword &&
      formPassword.length < 4
    ) {
      showErrorAlert("Gallery password must be at least 4 characters");
      return;
    }

    const body: Record<string, unknown> = {
      name: formName.trim(),
      category: formCategory,
    };
    if (formDate) body.eventDate = new Date(formDate).toISOString();
    if (formUploadsDeadline) {
      const [year, month, day] = formUploadsDeadline.split("-").map(Number);
      body.uploadsDeadline = new Date(year, month - 1, day, 23, 59, 59, 999).toISOString();
    }
    body.uploadsEnabled = formUploadsEnabled;
    body.guestDownloadsEnabled = formGuestDownloadsEnabled;
    if (event.features?.passwordProtection ?? eventHasPaidPlan(event.plan, event.paymentStatus)) {
      if (formProtected !== event.protected) body.protected = formProtected;
      if (formPassword) body.password = formPassword;
    }

    setSaving(true);
    try {
      const updated = await apiFetch<EventRecord>(`/events/${slug}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      invalidateOrganizerEventsCache();
      setFormDate(
        updated.eventDate ? dateInputValue(updated.eventDate) : ""
      );
      setFormUploadsDeadline(
        updated.uploadsDeadline
          ? dateInputValue(updated.uploadsDeadline)
          : ""
      );
      setFormPassword("");
      showSuccessToast("Settings saved", "Your general event settings were updated.");
    } catch (err) {
      reportApiError(err, "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  // Any design can be saved; a paid one reaches guests once the event is on Premium or Pro.
  const handleSaveTemplate = async () => {
    if (!event) return;
    setSaving(true);
    try {
      const updated = await apiFetch<EventRecord>(`/events/${slug}`, {
        method: "PATCH",
        body: JSON.stringify({ template: formTemplate }),
      });
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      const live = event.features?.customization ?? eventHasPaidPlan(event.plan, event.paymentStatus);
      const waits = !live && themes?.find((theme) => theme.id === formTemplate)?.tier === "paid";
      showSuccessToast(
        "Design saved",
        waits
          ? "Guests see it once this event is on Premium or Pro."
          : "Guests now see the new design on the event page and collage frames."
      );
    } catch (err) {
      reportApiError(err, "Failed to save design");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAppearance = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    if (!(event.features?.customization ?? eventHasPaidPlan(event.plan, event.paymentStatus))) {
      showErrorAlert("Custom cover and colors are not included on this plan.");
      return;
    }

    setSaving(true);
    try {
      const updated = await apiFetch<EventRecord>(`/events/${slug}`, {
        method: "PATCH",
        body: JSON.stringify({
          primaryColor: formPrimaryColor,
          backgroundVariant: formBackgroundVariant,
          coverLayout: formCoverLayout,
          coverOverlay: formCoverOverlay,
        }),
      });
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      showSuccessToast("Appearance saved", "Your gallery look and feel was updated.");
    } catch (err) {
      reportApiError(err, "Failed to save appearance");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFrame = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setSaving(true);
    try {
      const updated = await apiFetch<EventRecord>(`/events/${slug}`, {
        method: "PATCH",
        body: JSON.stringify({
          useFrame: formUseFrame,
          frameKind: formUseFrame ? formFrameKind : "none",
          allowOriginalDownload: formAllowOriginal,
          frameKey: formFrameKind === "custom" ? event.frameKey ?? null : null,
        }),
      });
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      showSuccessToast("Photo frame saved", "New photos use this frame. Existing photos update when a guest opens them.");
    } catch (err) {
      reportApiError(err, "Failed to save the photo frame");
    } finally {
      setSaving(false);
    }
  };

  const handleFrameFile = async (file: File | undefined) => {
    if (!file || !event) return;
    if (file.type !== "image/png") {
      showErrorAlert("Upload a PNG frame with a transparent center.");
      return;
    }
    setUploadingFrame(true);
    try {
      const presign = await apiFetch<{ uploadUrl: string; key: string }>(`/events/${slug}/frame-url`, {
        method: "POST",
        body: JSON.stringify({ contentType: "image/png", fileSize: file.size }),
      });
      const put = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        body: file,
      });
      if (!put.ok) {
        showErrorAlert("The frame could not be uploaded.");
        return;
      }
      const updated = await apiFetch<EventRecord>(`/events/${slug}`, {
        method: "PATCH",
        body: JSON.stringify({
          useFrame: true,
          frameKind: "custom",
          frameKey: presign.key,
          allowOriginalDownload: formAllowOriginal,
        }),
      });
      setFormUseFrame(true);
      setFormFrameKind("custom");
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      showSuccessToast("Frame uploaded", "Guest photos will use this frame.");
    } catch (err) {
      reportApiError(err, "Failed to upload the frame");
    } finally {
      setUploadingFrame(false);
    }
  };

  const handleSavePhotoWall = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    const canSavePhotoWall =
      event.features?.photoWall ?? eventHasPaidPlan(event.plan, event.paymentStatus);
    const canSavePov = event.features?.pov ?? eventHasProPlan(event.plan, event.paymentStatus);
    if (formPOVEnabled && !canSavePov) {
      showErrorAlert("POV mode is not included on this plan.");
      return;
    }
    if (
      formPovRevealAt &&
      !(event.features?.revealDate ?? eventHasProPlan(event.plan, event.paymentStatus))
    ) {
      showErrorAlert("A gallery reveal date is not included on this plan.");
      return;
    }

    setSaving(true);
    try {
      const body: Record<string, unknown> = {};
      if (canSavePhotoWall) {
        body.slideshowStyle = formSlideshowStyle;
        body.photoWallCoverBackground = formPhotoWallCoverBackground;
      }
      if (canSavePov) {
        body.povEnabled = formPOVEnabled;
        body.povMaxPerGuest = formPovMaxPerGuest;
        if (formPovRevealAt) {
          body.povRevealAt = new Date(formPovRevealAt).toISOString();
        }
      }
      const updated = await apiFetch<EventRecord>(`/events/${slug}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      showSuccessToast("Photo wall saved", "Your photo wall settings were updated.");
    } catch (err) {
      reportApiError(err, "Failed to save photo wall settings");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveModeration = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    if (!(event.features?.moderation ?? eventHasPaidPlan(event.plan, event.paymentStatus))) {
      showErrorAlert("Media approval is included on Premium and Pro.");
      return;
    }

    setSaving(true);
    try {
      const updated = await apiFetch<EventRecord>(`/events/${slug}`, {
        method: "PATCH",
        body: JSON.stringify({ requireMediaApproval: formRequireMediaApproval }),
      });
      setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
      showSuccessToast(
        "Moderation saved",
        formRequireMediaApproval
          ? "New guest uploads will wait for your approval."
          : "New guest uploads will appear in the gallery immediately."
      );
    } catch (err) {
      reportApiError(err, "Failed to save moderation settings");
    } finally {
      setSaving(false);
    }
  };

  if (!eventReady) {
    return <EventSettingsSkeleton />;
  }

  if (!event) return null;

  const hasPaid = eventHasPaidPlan(event.plan, event.paymentStatus);
  const canPassword = event.features?.passwordProtection ?? hasPaid;
  const canCustomize = event.features?.customization ?? hasPaid;
  // A paid design can be saved on any plan; guests see it once the event is on Premium or Pro.
  const formTheme = themes?.find((theme) => theme.id === formTemplate);
  const designWaitsForPlan = !canCustomize && formTheme?.tier === "paid";
  const canPov = event.features?.pov ?? eventHasProPlan(event.plan, event.paymentStatus);
  const canReveal = event.features?.revealDate ?? eventHasProPlan(event.plan, event.paymentStatus);
  const canPhotoWall = event.features?.photoWall ?? hasPaid;
  const canModerate = event.features?.moderation ?? hasPaid;
  const uploadMonths = event.features?.uploadWindowMonths ?? 1;
  const uploadAnchor = formDate
    ? new Date(formDate)
    : event.eventDate
      ? new Date(event.eventDate)
      : event.createdAt
        ? new Date(event.createdAt)
        : null;
  const uploadCap = uploadAnchor
    ? dateInputValue(addMonths(uploadAnchor, uploadMonths).toISOString())
    : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-heading text-2xl font-semibold tracking-tight">
          Event Settings
        </h2>
        <p className="text-sm text-muted-foreground">
          Manage settings for <span className="font-medium text-foreground">{event.name}</span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border/60 pb-1">
        {VISIBLE_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              router.replace(`/events/${slug}/settings?tab=${id}`, { scroll: false });
            }}
            className={cn(
              "inline-flex items-center gap-2 rounded-t-lg px-3 py-2 text-sm font-medium transition-colors",
              tab === id
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {!formsHydrated ? (
        <EventSettingsFormSkeleton />
      ) : null}

      {formsHydrated && tab === "general" && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">General</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={handleSaveGeneral}>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Event Name</label>
                <input
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  It&apos;ll be used through the app and will be shown to your guests.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Event Date</label>
                <input
                  type="date"
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Upload due date</label>
                <input
                  type="date"
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                  value={formUploadsDeadline}
                  max={uploadCap}
                  onChange={(e) => setFormUploadsDeadline(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Guests can upload until this date. The latest date is {uploadMonths}{" "}
                  {uploadMonths === 1 ? "month" : "months"} after the event date.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Event Type</label>
                <div className="flex flex-wrap gap-2">
                  {EVENT_CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setFormCategory(cat.value)}
                      className={cn(
                        "rounded-xl border px-3 py-2 text-sm transition-colors",
                        formCategory === cat.value
                          ? "border-primary bg-primary/5 text-primary dark:bg-accent"
                          : "hover:border-primary/40"
                      )}
                    >
                      {cat.emoji} {cat.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  We&apos;ll adjust the experience according to your event type.
                </p>
              </div>

              <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={formUploadsEnabled}
                    onChange={(e) => setFormUploadsEnabled(e.target.checked)}
                  />
                  <span>
                    <span className="block text-sm font-medium">
                      Allow participants to upload
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Guests can add photos and videos while this is checked and the upload due date has not passed.
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={formGuestDownloadsEnabled}
                    onChange={(e) => setFormGuestDownloadsEnabled(e.target.checked)}
                  />
                  <span>
                    <span className="block text-sm font-medium">
                      Allow guests to download
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Guests can save photos and videos from the album. Uncheck to keep the gallery view-only.
                    </span>
                  </span>
                </label>
              </div>

              <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={formProtected}
                    disabled={!canPassword}
                    onChange={(e) => setFormProtected(e.target.checked)}
                  />
                  <span>
                    <span className="block text-sm font-medium">
                      Protect gallery with password
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Available when your plan includes password protection.
                    </span>
                  </span>
                </label>
                {formProtected && (
                  <input
                    type="password"
                    placeholder="Gallery password"
                    className="w-full rounded-xl border px-3 py-2 text-sm disabled:opacity-60"
                    value={formPassword}
                    disabled={!canPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                  />
                )}
                {!canPassword && (
                  <p className="text-xs text-muted-foreground">
                    {ORGANIZER_PLANS_UI_ENABLED ? (
                      <>
                        <Link href={`/events/${slug}/settings?tab=plan`} className="text-primary hover:underline">
                          Change plan
                        </Link>{" "}
                        to enable a gallery password.
                      </>
                    ) : (
                      "Gallery password is not included on this plan."
                    )}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Event Custom Link</label>
                <div className="flex gap-2">
                  <span className="flex items-center rounded-l-xl border border-r-0 bg-muted px-3 text-xs text-muted-foreground">
                    /e/
                  </span>
                  <input
                    readOnly
                    value={event.slug}
                    className="min-w-0 flex-1 rounded-r-xl border px-3 py-2 text-sm"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Each event gets a unique private link. Custom slugs are not available yet.
                </p>
              </div>

              <Button type="submit" disabled={saving} className="rounded-xl">
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {ORGANIZER_PLANS_UI_ENABLED && formsHydrated && tab === "plan" && (
        <div className="space-y-4">
          {planMessage && (
            <div className="rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-200">
              {planMessage}
            </div>
          )}
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base">Choose a plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>
                Plans are per event. Choose Premium ($30) or Pro ($50) once.
                After payment that plan stays — there is no in-app upgrade,
                because Whop would charge the new plan in full.
              </p>
              <p>
                To switch plans, request a refund (chat or the fair refund
                policy). When Whop refunds, this event returns to Free and you
                can choose again.
              </p>
              <p>
                If you leave Whop without paying, that checkout is closed so
                the old payment link cannot be used. You can choose a plan
                again from this page.
              </p>
              <p className="capitalize">
                Current plan: {event.plan} · {event.paymentStatus}
              </p>
            </CardContent>
          </Card>
          <EventPlanPicker
            event={{
              slug: event.slug,
              name: event.name,
              plan: event.plan,
              paymentStatus: event.paymentStatus,
            }}
          />
        </div>
      )}

      {formsHydrated && tab === "appearance" && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Design template</CardTitle>
            <p className="text-sm text-muted-foreground">
              Sets the colours and fonts of the guest page, and the themed frames guests get in the collage maker.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {!canCustomize && (
              <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                {designWaitsForPlan
                  ? `${formTheme.name} is a Premium design. Guests see it once this event is on Premium or Pro; until then they see Snap2Snap.`
                  : "Designs marked Premium can be chosen now and go live for guests once this event is on Premium or Pro."}
                {ORGANIZER_PLANS_UI_ENABLED ? (
                  <>
                    {" "}
                    <Link href={`/events/${slug}/settings?tab=plan`} className="text-primary hover:underline">
                      Change plan
                    </Link>
                    .
                  </>
                ) : null}
              </p>
            )}
            <EventTemplatePicker
              value={formTemplate}
              onChange={setFormTemplate}
              eventName={event.name}
              paidActive={canCustomize}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                className="rounded-xl"
                disabled={saving || formTemplate === (event.template ?? "classic")}
                onClick={() => void handleSaveTemplate()}
              >
                {saving ? "Saving…" : "Save design"}
              </Button>
              <a
                href={`/e/${event.slug}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-primary hover:underline"
              >
                Preview guest page
              </a>
            </div>
          </CardContent>
        </Card>
      )}

      {formsHydrated && tab === "appearance" && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Appearance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-3 rounded-2xl border border-border/70 p-4">
              <div className="space-y-1">
                <div className="text-sm font-medium">Cover photo</div>
                <p className="text-xs text-muted-foreground">
                  Shown on the guest welcome screen and album header.
                  {!canCustomize && (
                    <>
                      {" "}
                      Cover photos are not included on this plan.
                      {ORGANIZER_PLANS_UI_ENABLED ? (
                        <>
                          {" "}
                          <Link href={`/events/${slug}/settings?tab=plan`} className="text-primary hover:underline">
                            Change plan
                          </Link>
                          .
                        </>
                      ) : null}
                    </>
                  )}
                </p>
              </div>
              <CoverUploadField
                slug={event.slug}
                disabled={!canCustomize}
                hasCover={Boolean(event.coverImageUrl)}
                className="overflow-hidden rounded-xl"
                onUploaded={(updated) => {
                  setEvent((prev) => (prev ? { ...prev, ...updated } : prev));
                  if (!updated.coverImageUrl) {
                    setFormPhotoWallCoverBackground(false);
                  }
                }}
              >
                {event.coverImageUrl ? (
                  <img
                    key={`${event.slug}-${formCoverLayout}-${event.coverImageUrl}`}
                    src={event.coverImageUrl}
                    alt={event.name}
                    className={cn(
                      "aspect-[21/9] max-h-48 w-full",
                      formCoverLayout === "card"
                        ? "object-contain bg-muted"
                        : "object-cover"
                    )}
                  />
                ) : (
                  <div className="flex aspect-[21/9] max-h-48 items-center justify-center bg-muted text-sm text-muted-foreground">
                    No cover photo yet
                  </div>
                )}
              </CoverUploadField>
            </div>

            <form className="space-y-5" onSubmit={handleSaveAppearance}>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Primary color</label>
                <input
                  type="color"
                  value={formPrimaryColor}
                  disabled={!canCustomize}
                  onChange={(e) => setFormPrimaryColor(e.target.value)}
                  className="h-10 w-full rounded-xl border disabled:opacity-60"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Background</label>
                <p className="text-xs text-muted-foreground">Used by the Snap2Snap design only.</p>
                <select
                  className="w-full rounded-xl border px-3 py-2 text-sm disabled:opacity-60"
                  value={formBackgroundVariant}
                  disabled={!canCustomize}
                  onChange={(e) =>
                    setFormBackgroundVariant(e.target.value as "dark" | "light")
                  }
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Cover layout</label>
                    <select
                    className="w-full rounded-xl border px-3 py-2 text-sm disabled:opacity-60"
                    value={formCoverLayout}
                    disabled={!canCustomize}
                    onChange={(e) =>
                      setFormCoverLayout(e.target.value as "banner" | "card")
                    }
                  >
                    <option value="banner">Banner</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Cover overlay</label>
                    <select
                    className="w-full rounded-xl border px-3 py-2 text-sm disabled:opacity-60"
                    value={formCoverOverlay}
                    disabled={!canCustomize}
                    onChange={(e) =>
                      setFormCoverOverlay(e.target.value as "none" | "gradient")
                    }
                  >
                    <option value="none">None</option>
                    <option value="gradient">Gradient</option>
                  </select>
                </div>
              </div>
              <Button type="submit" disabled={saving || !canCustomize} className="rounded-xl">
                {saving ? "Saving…" : "Save appearance"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {formsHydrated && tab === "appearance" && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Photo frame</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSaveFrame}>
              <p className="text-sm text-muted-foreground">
                A frame sits on top of the original photo, like a Twibbon. The original file is kept. Guests see and share the framed photo.
              </p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={formUseFrame} onChange={(e) => setFormUseFrame(e.target.checked)} />
                Use a photo frame
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex items-start gap-2 rounded-xl border p-3 text-sm">
                  <input
                    type="radio"
                    name="frame-kind"
                    checked={formFrameKind === "snap2snap"}
                    onChange={() => setFormFrameKind("snap2snap")}
                  />
                  <span>
                    <span className="block font-medium">Snap2Snap template</span>
                    <span className="block text-xs text-muted-foreground">
                      Logo and Snap2Snap at the top right. The uploader&apos;s name sits on the bottom.
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-2 rounded-xl border p-3 text-sm">
                  <input
                    type="radio"
                    name="frame-kind"
                    checked={formFrameKind === "custom"}
                    onChange={() => setFormFrameKind("custom")}
                  />
                  <span>
                    <span className="block font-medium">Upload a PNG frame</span>
                    <span className="block text-xs text-muted-foreground">
                      Use a transparent center so the photo shows through.
                    </span>
                  </span>
                </label>
              </div>
              {formFrameKind === "custom" && (
                <div className="space-y-2">
                  {event.frameImageUrl ? (
                    <img src={event.frameImageUrl} alt="Uploaded frame" className="h-36 rounded-xl border bg-[repeating-conic-gradient(#ddd_0_12px,#fff_0_24px)] object-contain" />
                  ) : (
                    <p className="text-xs text-muted-foreground">No frame uploaded yet.</p>
                  )}
                  <label className="inline-flex cursor-pointer items-center rounded-xl border px-3 py-2 text-sm">
                    {uploadingFrame ? "Uploading…" : "Choose PNG"}
                    <input
                      type="file"
                      accept="image/png"
                      className="sr-only"
                      disabled={uploadingFrame}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        void handleFrameFile(file);
                      }}
                    />
                  </label>
                </div>
              )}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={formAllowOriginal} onChange={(e) => setFormAllowOriginal(e.target.checked)} />
                Guests can also download the original photo
              </label>
              <Button type="submit" disabled={saving} className="rounded-xl">
                {saving ? "Saving…" : "Save photo frame"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {formsHydrated && tab === "photo-wall" && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Photo Wall</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={handleSavePhotoWall}>
              {!canPhotoWall && (
                <p className="text-sm text-muted-foreground">
                  Live photo wall is off for this plan.
                  {ORGANIZER_PLANS_UI_ENABLED ? (
                    <>
                      {" "}
                      An admin can enable it on the plan, or{" "}
                      <Link href={`/events/${slug}/settings?tab=plan`} className="text-primary hover:underline">
                        upgrade this event
                      </Link>
                      .
                    </>
                  ) : (
                    " An admin can enable it for this event."
                  )}
                </p>
              )}
              <div className="space-y-2">
                <p className="text-sm font-medium">Slideshow style</p>
                <p className="text-xs text-muted-foreground">
                  Rain and Mosaic stay on your photo wall. Guests see Deck instead.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(
                    [
                      { value: "classic" as const, label: "Classic", hint: "One photo at a time" },
                      { value: "deck" as const, label: "Deck", hint: "Stacked cards with a blurred background" },
                      {
                        value: "rain" as const,
                        label: "Rain",
                        hint: "Photos fall like rain. New uploads flip in with fireworks or flowers.",
                      },
                      {
                        value: "mosaic" as const,
                        label: "Mosaic",
                        hint: "A full-screen collage. Each tile flips to a new photo on its own timer.",
                      },
                    ]
                  ).map((option) => (
                    <label
                      key={option.value}
                      className={cn(
                        "rounded-xl border px-3 py-3",
                        canPhotoWall ? "cursor-pointer" : "cursor-not-allowed opacity-60",
                        formSlideshowStyle === option.value
                          ? "border-primary bg-primary/10 dark:bg-accent"
                          : "border-border hover:bg-muted/50"
                      )}
                    >
                      <input
                        type="radio"
                        name="slideshowStyle"
                        className="sr-only"
                        disabled={!canPhotoWall}
                        checked={formSlideshowStyle === option.value}
                        onChange={() => setFormSlideshowStyle(option.value)}
                      />
                      <span className="block text-sm font-medium">{option.label}</span>
                      <span className="block text-xs text-muted-foreground">{option.hint}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Cover as photo wall background</p>
                <p className="text-xs text-muted-foreground">
                  Use your event cover image behind the live photo wall.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(
                    [
                      { value: false, label: "Off", hint: "Solid dark background" },
                      {
                        value: true,
                        label: "On",
                        hint: "Blurred cover behind falling photos",
                      },
                    ] as const
                  ).map((option) => (
                    <label
                      key={String(option.value)}
                      className={cn(
                        "rounded-xl border px-3 py-3",
                        canPhotoWall && (event.coverImageUrl || !option.value)
                          ? "cursor-pointer"
                          : "cursor-not-allowed opacity-60",
                        formPhotoWallCoverBackground === option.value
                          ? "border-primary bg-primary/10 dark:bg-accent"
                          : "border-border hover:bg-muted/50"
                      )}
                    >
                      <input
                        type="radio"
                        name="photoWallCoverBackground"
                        className="sr-only"
                        disabled={
                          !canPhotoWall || (option.value && !event.coverImageUrl)
                        }
                        checked={formPhotoWallCoverBackground === option.value}
                        onChange={() => setFormPhotoWallCoverBackground(option.value)}
                      />
                      <span className="block text-sm font-medium">{option.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {option.hint}
                      </span>
                    </label>
                  ))}
                </div>
                {canPhotoWall && !event.coverImageUrl && (
                  <p className="text-xs text-muted-foreground">
                    Upload a cover under Appearance to turn this on.
                  </p>
                )}
              </div>
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={formPOVEnabled}
                  disabled={!canPov}
                  onChange={(e) => setFormPOVEnabled(e.target.checked)}
                />
                <span>
                  <span className="block text-sm font-medium">POV mode</span>
                  <span className="block text-xs text-muted-foreground">
                    Limit guest uploads like a disposable camera.
                    {!canPov && (
                      <>
                        {" "}
                        {ORGANIZER_PLANS_UI_ENABLED ? (
                          <>
                            <Link href={`/events/${slug}/settings?tab=plan`} className="text-primary hover:underline">
                              Change plan
                            </Link>{" "}
                            to enable POV.
                          </>
                        ) : (
                          "POV is not included on this plan."
                        )}
                      </>
                    )}
                  </span>
                </span>
              </label>
              {formPOVEnabled && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Max shots per guest</label>
                    <input
                      type="number"
                      min={0}
                      className="w-full rounded-xl border px-3 py-2 text-sm disabled:opacity-60"
                      value={formPovMaxPerGuest}
                      disabled={!canPov}
                      onChange={(e) =>
                        setFormPovMaxPerGuest(Number(e.target.value))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Gallery reveal date</label>
                    <input
                      type="date"
                      className="w-full rounded-xl border px-3 py-2 text-sm disabled:opacity-60"
                      value={formPovRevealAt}
                      disabled={!canReveal}
                      onChange={(e) => setFormPovRevealAt(e.target.value)}
                    />
                  </div>
                </>
              )}
              <Button
                type="submit"
                disabled={saving || (!canPhotoWall && !canPov)}
                className="rounded-xl"
              >
                {saving ? "Saving…" : "Save photo wall settings"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {formsHydrated && tab === "competition" && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Competition</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const updated = await apiFetch<EventRecord>(`/events/${slug}`, {
                    method: "PATCH",
                    body: JSON.stringify({
                      description: formDescription,
                      hashtag: formHashtag.replace(/^#/, ""),
                      votingEnabled: formVoting,
                      showVoteCounts: formShowVotes,
                      allowSelfVoting: formSelfVote,
                      hideAttribution: formHideAttribution,
                      votingDeadline: formVotingDeadline
                        ? new Date(formVotingDeadline).toISOString()
                        : null,
                    }),
                  });
                  setEvent((prev) => (prev ? { ...prev, ...updated } : updated));
                  showSuccessToast("Competition saved", "Leaderboard and voting settings were updated.");
                } catch (err) {
                  reportApiError(err, "Failed to save competition settings");
                } finally {
                  setSaving(false);
                }
              }}
            >
              <p className="text-sm text-muted-foreground">
                Voting stays off until you enable it. Likes on events that are not in competition mode keep working. Self-voting is off while voting is on.
              </p>
              <label className="block space-y-1 text-sm">
                Description
                <textarea className="min-h-20 w-full rounded-xl border px-3 py-2" value={formDescription} onChange={(e) => setFormDescription(e.target.value)} />
              </label>
              <label className="block space-y-1 text-sm">
                Hashtag
                <input className="h-10 w-full rounded-xl border px-3" value={formHashtag} onChange={(e) => setFormHashtag(e.target.value)} />
              </label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={formVoting} onChange={(e) => setFormVoting(e.target.checked)} /> Allow voting</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={formShowVotes} onChange={(e) => setFormShowVotes(e.target.checked)} /> Show vote counts</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={formSelfVote} onChange={(e) => setFormSelfVote(e.target.checked)} /> Allow guests to vote for their own photos</label>
              <label className="block space-y-1 text-sm">
                Voting deadline
                <input type="datetime-local" className="h-10 w-full rounded-xl border px-3" value={formVotingDeadline} onChange={(e) => setFormVotingDeadline(e.target.value)} />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={formHideAttribution} onChange={(e) => setFormHideAttribution(e.target.checked)} disabled={!eventHasProPlan(event.plan, event.paymentStatus)} />
                Hide Snap2Snap attribution on branded photos (paid Pro)
              </label>
              <Button type="submit" disabled={saving} className="rounded-xl">{saving ? "Saving…" : "Save competition"}</Button>
            </form>
            <div className="mt-6 space-y-3 border-t pt-4">
              <p className="text-sm font-medium">Announce a winner</p>
              <p className="text-xs text-muted-foreground">
                Pick a ranked photo or participant. This publishes a winner card. It does not email guests.
              </p>
              {winnerNote && <p className="text-sm">Current announcement: {winnerNote}</p>}
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={async () => {
                  try {
                    const board = await apiFetch<{ items: { mediaId: string; displayName: string; rank: number }[] }>(
                      `/events/${slug}/leaderboard/photos?limit=5`
                    );
                    const top = board.items[0];
                    if (!top) {
                      showErrorAlert("There is no approved photo to announce yet.");
                      return;
                    }
                    const saved = await apiFetch<{ winner: { winnerDisplayName: string | null } }>(`/events/${slug}/winner`, {
                      method: "POST",
                      body: JSON.stringify({ kind: "photo", mediaId: top.mediaId }),
                    });
                    setWinnerNote(saved.winner.winnerDisplayName);
                    showSuccessToast("Winner announced", `${top.displayName} is now shown on the event page.`);
                  } catch (err) {
                    reportApiError(err, "Could not announce a winner");
                  }
                }}
              >
                Announce current top photo
              </Button>
              {event.winnerDisplayName && (
                <ShareSheet
                  title={`${event.name} winner`}
                  url={eventPageUrl(baseWebUrl, slug)}
                  message={winnerAnnouncement(event.name, event.winnerDisplayName, eventPageUrl(baseWebUrl, slug))}
                />
              )}
              {!event.winnerDisplayName && winnerNote && (
                <ShareSheet
                  title={`${event.name} winner`}
                  url={eventPageUrl(baseWebUrl, slug)}
                  message={winnerAnnouncement(event.name, winnerNote, eventPageUrl(baseWebUrl, slug))}
                />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {formsHydrated && tab === "moderation" && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Moderation</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveModeration} className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Hold new guest photos and videos until you approve them. Rejected
                items stay out of the public gallery and slideshow. Premium or Pro
                is required.
              </p>
              <label className="flex items-start gap-2 rounded-xl border bg-muted/30 p-4">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={formRequireMediaApproval}
                  disabled={!canModerate}
                  onChange={(e) => setFormRequireMediaApproval(e.target.checked)}
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">
                    Require approval before publishing
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {canModerate
                      ? "New uploads appear under Need Approval. Guests can still see their own files in My uploads."
                      : "Upgrade to Premium or Pro to review uploads before they go live."}
                  </span>
                </span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={saving || !canModerate} className="rounded-xl">
                  {saving ? "Saving…" : "Save moderation"}
                </Button>
                <Link
                  href={`/events/${slug}/media`}
                  className="inline-flex h-9 items-center justify-center rounded-xl border px-4 text-sm font-medium hover:bg-muted"
                >
                  Review Photos & Videos
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
