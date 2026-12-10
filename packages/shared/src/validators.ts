import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(1),
});

export const loginSchema = registerSchema;

export const updateOrganizerSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const listEventsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  uploads: z.enum(["all", "enabled", "disabled"]).optional(),
  protection: z.enum(["all", "yes", "no"]).optional(),
});

export const coverUploadSchema = z.object({
  contentType: z.preprocess(
    (value) => (value === "image/jpg" ? "image/jpeg" : value),
    z.enum(["image/jpeg", "image/png", "image/webp"])
  ),
  fileSize: z.number().int().positive().max(5 * 1024 * 1024),
});

export const eventCategorySchema = z.enum([
  "wedding",
  "party",
  "conference",
  "birthday",
  "other",
]);

/**
 * Id of an event theme (see themes.ts). Themes live in the database, so the
 * API checks that the id exists; this only checks its shape.
 */
export const eventTemplateSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,39}$/, "Unknown theme");

export const createEventSchema = z.object({
  name: z.string().min(1).max(120),
  category: eventCategorySchema.optional(),
  eventDate: z.string().datetime().optional(),
  protected: z.boolean().optional(),
  password: z.string().min(4).max(128).optional(),

  primaryColor: z.string().min(4).max(32).optional(),
  backgroundVariant: z.enum(["dark", "light"]).optional(),
  template: eventTemplateSchema.optional(),

  povEnabled: z.boolean().optional(),
  povMaxPerGuest: z.number().int().min(0).max(100).optional(),
  povRevealAt: z.string().datetime().optional(),

  coverLayout: z.enum(["banner", "card"]).optional(),
  coverOverlay: z.enum(["none", "gradient"]).optional(),
  slideshowStyle: z.enum(["classic", "deck", "rain", "mosaic"]).optional(),

  plan: z.enum(["free", "premium", "pro"]).optional(),
  uploadsDeadline: z.string().datetime().optional(),
});

export const updateEventSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  category: eventCategorySchema.optional(),
  eventDate: z.string().datetime().optional(),
  coverImageKey: z.string().nullable().optional(),

  protected: z.boolean().optional(),
  password: z.string().min(4).max(128).optional(),

  primaryColor: z.string().min(4).max(32).optional(),
  backgroundVariant: z.enum(["dark", "light"]).optional(),
  template: eventTemplateSchema.optional(),

  povEnabled: z.boolean().optional(),
  povMaxPerGuest: z.number().int().min(0).max(100).optional(),
  povRevealAt: z.string().datetime().optional(),

  coverLayout: z.enum(["banner", "card"]).optional(),
  coverOverlay: z.enum(["none", "gradient"]).optional(),
  photoWallCoverBackground: z.boolean().optional(),
  slideshowStyle: z.enum(["classic", "deck", "rain", "mosaic"]).optional(),

  uploadsEnabled: z.boolean().optional(),
  guestDownloadsEnabled: z.boolean().optional(),
  requireMediaApproval: z.boolean().optional(),
  uploadsDeadline: z.string().datetime().optional(),

  description: z.string().trim().max(500).optional(),
  hashtag: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Za-z0-9_]*$/, "Hashtag can use letters, numbers, and underscores")
    .optional(),
  leaderboardEnabled: z.boolean().optional(),
  votingEnabled: z.boolean().optional(),
  votingDeadline: z.string().datetime().nullable().optional(),
  showVoteCounts: z.boolean().optional(),
  allowSelfVoting: z.boolean().optional(),
  hideAttribution: z.boolean().optional(),
  useFrame: z.boolean().optional(),
  frameKind: z.enum(["none", "snap2snap", "custom"]).optional(),
  frameKey: z.string().trim().min(1).max(300).nullable().optional(),
  allowOriginalDownload: z.boolean().optional(),
});

export const frameUploadSchema = z.object({
  contentType: z.literal("image/png"),
  fileSize: z.number().int().positive().max(8 * 1024 * 1024),
});

export const unlockEventSchema = z.object({
  password: z.string().min(1).max(128),
});

export const uploadMediaUrlSchema = z.object({
  contentType: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
  ]),
  fileSize: z.number().int().positive().max(100 * 1024 * 1024),
});

export const createMediaSchema = z.object({
  key: z.string().min(1),
  contentType: z.string().min(1),
  fileSize: z.number().int().positive(),
  uploadToken: z.string().min(20),
  guestName: z.string().min(1).max(80).optional(),
  guestId: z.string().min(8).max(64).optional(),
  caption: z.string().min(1).max(300).optional(),
});

export const guestMediaQuerySchema = z.object({
  guestId: z.string().min(8).max(64),
});

export const likeMediaSchema = z.object({
  guestId: z.string().min(8).max(64).optional(),
});

export const guestSessionSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  legacyGuestId: z.string().min(8).max(64).optional(),
});

export const guestRecoveryRequestSchema = z.object({
  email: z.string().trim().email().max(160),
});

export const guestRecoveryVerifySchema = z.object({
  email: z.string().trim().email().max(160),
  code: z.string().regex(/^\d{6}$/),
});

export const leaderboardQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(500).default(0),
});

export const announceWinnerSchema = z
  .object({
    kind: z.enum(["photo", "participant"]),
    mediaId: z.string().uuid().optional(),
    guestId: z.string().min(8).max(64).optional(),
  })
  .superRefine((body, ctx) => {
    if (body.kind === "photo" && !body.mediaId) {
      ctx.addIssue({
        code: "custom",
        message: "Choose an approved photo to announce",
        path: ["mediaId"],
      });
    }
    if (body.kind === "participant" && !body.guestId) {
      ctx.addIssue({
        code: "custom",
        message: "Choose a participant to announce",
        path: ["guestId"],
      });
    }
  });

export const createCheckoutSchema = z.object({
  plan: z.enum(["premium", "pro"]),
});

export const guideSlugParamSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/);

export const createGuideCommentSchema = z.object({
  authorName: z.string().trim().min(1).max(80),
  authorEmail: z.string().trim().email().max(160),
  body: z.string().trim().min(1).max(2000),
});

export const testimonialPhotoUploadSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  fileSize: z.number().int().positive().max(8 * 1024 * 1024),
});

const adminStatsIsoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

const adminStatsTime = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const adminStatsQuerySchema = z
  .object({
    range: z.enum(["7d", "30d", "365d"]).optional(),
    from: adminStatsIsoDate.optional(),
    to: adminStatsIsoDate.optional(),
    fromTime: adminStatsTime.optional(),
    toTime: adminStatsTime.optional(),
  })
  .superRefine((query, ctx) => {
    const hasFrom = Boolean(query.from);
    const hasTo = Boolean(query.to);
    if (hasFrom !== hasTo) {
      ctx.addIssue({
        code: "custom",
        message: "Custom stats need both from and to dates.",
      });
      return;
    }
    if (query.from && query.to && query.from > query.to) {
      ctx.addIssue({
        code: "custom",
        message: "from must be on or before to.",
      });
    }
    if (
      query.from &&
      query.to &&
      query.from === query.to &&
      query.fromTime &&
      query.toTime &&
      query.fromTime > query.toTime
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Start time must be before end time.",
      });
    }
  });

export const adminOrganizersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
});

export const adminEventsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  plan: z.enum(["free", "premium", "pro"]).optional(),
  payment: z.enum(["free", "pending", "paid", "failed", "refunded"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
});

export const adminEventMediaQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(60).default(12),
  offset: z.coerce.number().int().min(0).default(0),
});

export const updateAdminEventPlanSchema = z.object({
  plan: z.enum(["free", "premium", "pro"]),
});

export const adminDeleteMediaSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
});

export const deleteEventMediaSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(40),
});

export const planCapabilitiesSchema = z.object({
  maxMediaCount: z.number().int().min(1).max(100_000),
  moderation: z.boolean(),
  passwordProtection: z.boolean(),
  customization: z.boolean(),
  zipDownload: z.boolean(),
  guestLikes: z.boolean(),
  pov: z.boolean(),
  revealDate: z.boolean(),
  photoWall: z.boolean(),
  deleteAll: z.boolean(),
  uploadWindowMonths: z.number().int().min(1).max(36),
});

export const pricingPlanFieldsSchema = z.object({
  name: z.string().trim().min(1).max(80),
  priceCents: z.number().int().min(0).max(1_000_000),
  originalPriceCents: z.number().int().min(0).max(1_000_000).nullable(),
  billingNote: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  badge: z.string().trim().max(40).nullable(),
  sortOrder: z.number().int().min(0).max(100),
  active: z.boolean(),
  features: z.array(z.string().trim().min(1).max(160)).max(20),
  capabilities: planCapabilitiesSchema,
});

export const createPricingPlanSchema = pricingPlanFieldsSchema.extend({
  key: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/),
});

export const updatePricingPlanSchema = pricingPlanFieldsSchema;

export const updatePlatformSettingsSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  supportEmail: z.union([z.string().trim().email().max(160), z.literal("")]),
});

export const createTestimonialSchema = z.object({
  authorName: z.string().trim().min(1).max(80),
  authorEmail: z.string().trim().email().max(160).optional(),
  rating: z.number().int().min(1).max(5),
  quote: z.string().trim().min(1).max(2000),
  photoKey: z.string().min(1).max(300).optional(),
});

export const clientLogSchema = z.object({
  category: z.enum(["guest_upload"]),
  message: z.string().trim().min(1).max(500),
  eventSlug: z.string().trim().min(1).max(120).optional(),
  statusCode: z.number().int().min(400).max(599).optional(),
  step: z.enum(["presign", "storage", "register"]).optional(),
});

export const adminSystemLogsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  level: z.enum(["error", "warn", "info"]).optional(),
  category: z.string().trim().min(1).max(80).optional(),
});
// ── Admin: event themes ────────────────────────────────────────────────
// The theme JSON itself is checked by validateTheme (themes.ts), which
// returns readable messages; these only shape the request bodies.

export const adminThemeStatusSchema = z.enum(["published", "hidden", "draft"]);

export const adminThemeDefinitionSchema = z.object({ definition: z.unknown() });

export const adminThemeCreateSchema = z.object({
  definition: z.unknown(),
  status: adminThemeStatusSchema.default("draft"),
});

export const adminThemeStatusUpdateSchema = z.object({ status: adminThemeStatusSchema });
