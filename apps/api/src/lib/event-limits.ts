import type { events } from "@app/shared/schema";

type EventRow = typeof events.$inferSelect;

export type PlanSubject = {
  plan: string;
  paymentStatus: string;
  requireMediaApproval?: boolean | null;
};

export type PlanFeature =
  | "moderation"
  | "passwordProtection"
  | "customization"
  | "zipDownload"
  | "guestLikes"
  | "pov"
  | "revealDate"
  | "photoWall"
  | "deleteAll";

export type PlanLimits = {
  maxMediaCount: number;
  moderation: boolean;
  passwordProtection: boolean;
  customization: boolean;
  zipDownload: boolean;
  guestLikes: boolean;
  pov: boolean;
  revealDate: boolean;
  photoWall: boolean;
  deleteAll: boolean;
  uploadWindowMonths: number;
};

export type StoredPlanCapabilities = {
  maxMediaCount: number | null;
  allowModeration: boolean | null;
  allowPassword: boolean | null;
  allowCustomization: boolean | null;
  allowZipDownload: boolean | null;
  allowGuestLikes: boolean | null;
  allowPov: boolean | null;
  allowRevealDate: boolean | null;
  allowPhotoWall: boolean | null;
  allowDeleteAll: boolean | null;
  uploadWindowMonths: number | null;
};

export const EVENT_LIMITS = {
  free: {
    maxMediaCount: 100,
    moderation: false,
    passwordProtection: false,
    customization: false,
    zipDownload: false,
    guestLikes: false,
    pov: false,
    revealDate: false,
    photoWall: false,
    deleteAll: false,
    uploadWindowMonths: 1,
  },
  premium: {
    maxMediaCount: 1000,
    moderation: true,
    passwordProtection: true,
    customization: true,
    zipDownload: true,
    guestLikes: true,
    pov: false,
    revealDate: false,
    photoWall: true,
    deleteAll: true,
    uploadWindowMonths: 1,
  },
  pro: {
    maxMediaCount: 5000,
    moderation: true,
    passwordProtection: true,
    customization: true,
    zipDownload: true,
    guestLikes: true,
    pov: true,
    revealDate: true,
    photoWall: true,
    deleteAll: true,
    uploadWindowMonths: 1,
  },
} as const satisfies Record<string, PlanLimits>;

export type EventPlan = keyof typeof EVENT_LIMITS;

const EMPTY_LIMITS: PlanLimits = {
  maxMediaCount: 100,
  moderation: false,
  passwordProtection: false,
  customization: false,
  zipDownload: false,
  guestLikes: false,
  pov: false,
  revealDate: false,
  photoWall: false,
  deleteAll: false,
  uploadWindowMonths: 1,
};

let activeCatalog: Record<string, PlanLimits> | null = null;

export function setActivePlanCatalog(catalog: Record<string, PlanLimits> | null) {
  activeCatalog = catalog;
}

export function limitsFromStoredPlan(
  key: string,
  row: StoredPlanCapabilities | null
): PlanLimits {
  const fallback =
    key in EVENT_LIMITS ? EVENT_LIMITS[key as EventPlan] : EMPTY_LIMITS;
  if (!row || row.maxMediaCount == null) return { ...fallback };
  return {
    maxMediaCount: row.maxMediaCount,
    moderation: Boolean(row.allowModeration),
    passwordProtection: Boolean(row.allowPassword),
    customization: Boolean(row.allowCustomization),
    zipDownload: Boolean(row.allowZipDownload),
    guestLikes: Boolean(row.allowGuestLikes),
    pov: Boolean(row.allowPov),
    revealDate: Boolean(row.allowRevealDate),
    photoWall: row.allowPhotoWall ?? fallback.photoWall,
    deleteAll: row.allowDeleteAll ?? fallback.deleteAll,
    uploadWindowMonths: row.uploadWindowMonths ?? fallback.uploadWindowMonths,
  };
}

export function storedCapabilityColumns(limits: PlanLimits): StoredPlanCapabilities {
  return {
    maxMediaCount: limits.maxMediaCount,
    allowModeration: limits.moderation,
    allowPassword: limits.passwordProtection,
    allowCustomization: limits.customization,
    allowZipDownload: limits.zipDownload,
    allowGuestLikes: limits.guestLikes,
    allowPov: limits.pov,
    allowRevealDate: limits.revealDate,
    allowPhotoWall: limits.photoWall,
    allowDeleteAll: limits.deleteAll,
    uploadWindowMonths: limits.uploadWindowMonths,
  };
}

function limitsFor(plan: string): PlanLimits {
  if (activeCatalog && plan in activeCatalog) return activeCatalog[plan];
  if (plan in EVENT_LIMITS) return EVENT_LIMITS[plan as EventPlan];
  return EMPTY_LIMITS;
}

export function planIsEntitled(event: PlanSubject) {
  if (event.plan === "free") return true;
  return event.paymentStatus === "paid";
}

export function canPurchasePlan(event: EventRow, _plan: "premium" | "pro") {
  return event.paymentStatus !== "paid";
}

export function getEventPlan(event: PlanSubject) {
  return limitsFor(event.plan);
}

export function hasPaidPlan(event: PlanSubject) {
  return (
    event.paymentStatus === "paid" &&
    (event.plan === "premium" || event.plan === "pro")
  );
}

export function canUseFeature(event: PlanSubject, feature: PlanFeature) {
  if (!planIsEntitled(event)) return false;
  return limitsFor(event.plan)[feature];
}

export function getMaxMediaCount(event: PlanSubject) {
  if (!planIsEntitled(event)) {
    return limitsFor("free").maxMediaCount;
  }
  return limitsFor(event.plan).maxMediaCount;
}

/**
 * The design template guests see. Templates other than "classic" are a
 * Premium/Pro feature (part of customization), so an event that loses its
 * paid plan falls back to classic without losing the organizer's choice.
 */
export function effectiveTemplate(event: PlanSubject & { template?: string | null }) {
  if (!event.template || event.template === "classic") return "classic";
  return canUseFeature(event, "customization") ? event.template : "classic";
}

export function featureFlags(event: PlanSubject) {
  return {
    moderation: canUseFeature(event, "moderation"),
    passwordProtection: canUseFeature(event, "passwordProtection"),
    customization: canUseFeature(event, "customization"),
    zipDownload: canUseFeature(event, "zipDownload"),
    guestLikes: canUseFeature(event, "guestLikes"),
    pov: canUseFeature(event, "pov"),
    revealDate: canUseFeature(event, "revealDate"),
    photoWall: canUseFeature(event, "photoWall"),
    deleteAll: canUseFeature(event, "deleteAll"),
    maxMediaCount: getMaxMediaCount(event),
    uploadWindowMonths: getUploadWindowMonths(event),
  };
}

export function getUploadWindowMonths(event: PlanSubject) {
  const plan = planIsEntitled(event) ? event.plan : "free";
  return limitsFor(plan).uploadWindowMonths;
}

export function getInitialMediaStatus(event: PlanSubject): "approved" | "pending" {
  if (event.requireMediaApproval && canUseFeature(event, "moderation")) {
    return "pending";
  }
  return "approved";
}

export function addMonths(from: Date, months: number) {
  const next = new Date(from.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

export function addOneMonth(from: Date) {
  return addMonths(from, 1);
}

type UploadWindowEvent = {
  createdAt: Date;
  eventDate?: Date | null;
  uploadsDeadline?: Date | null;
  plan?: string;
  paymentStatus?: string;
};

function uploadAnchor(event: UploadWindowEvent) {
  return event.eventDate ?? event.createdAt;
}

export function maxUploadsDeadline(event: UploadWindowEvent) {
  const months = getUploadWindowMonths({
    plan: event.plan ?? "free",
    paymentStatus: event.paymentStatus ?? "free",
  });
  return addMonths(uploadAnchor(event), months);
}

export function effectiveUploadsDeadline(event: UploadWindowEvent) {
  const cap = maxUploadsDeadline(event);
  if (!event.uploadsDeadline || event.uploadsDeadline.getTime() > cap.getTime()) {
    return cap;
  }
  return event.uploadsDeadline;
}

export function clampUploadsDeadline(event: UploadWindowEvent, requested: Date) {
  const cap = maxUploadsDeadline(event);
  return requested.getTime() > cap.getTime() ? cap : requested;
}

export function guestUploadsOpen(
  event: {
    createdAt: Date;
    uploadsDeadline: Date | null;
    uploadsEnabled: boolean;
  },
  now = new Date()
) {
  if (!event.uploadsEnabled) return false;
  return now.getTime() <= effectiveUploadsDeadline(event).getTime();
}
