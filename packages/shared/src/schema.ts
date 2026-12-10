import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  pgEnum,
  unique,
  uniqueIndex,
  index,
  primaryKey,
  jsonb,
} from "drizzle-orm/pg-core";

export const mediaTypeEnum = pgEnum("media_type", ["photo", "video"]);

export const eventPlanEnum = pgEnum("event_plan", [
  "free",
  "premium",
  "pro",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "free",
  "pending",
  "paid",
  "failed",
  "refunded",
]);

export const eventCategoryEnum = pgEnum("event_category", [
  "wedding",
  "party",
  "conference",
  "birthday",
  "other",
]);

export const testimonialCategoryEnum = pgEnum("testimonial_category", [
  "wedding",
  "party",
  "birthday",
  "corporate",
  "other",
]);

export const testimonialSourceEnum = pgEnum("testimonial_source", [
  "guest",
  "organizer",
  "admin",
]);

export const organizers = pgTable("organizers", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  passwordHash: text("password_hash"),
  googleId: text("google_id").unique(),
  onboardingCompleted: boolean("onboarding_completed").default(false).notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
});

export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: eventCategoryEnum("category").default("other").notNull(),
  eventDate: timestamp("event_date", { withTimezone: true }),
  coverImageKey: text("cover_image_key"),
  uploadsEnabled: boolean("uploads_enabled").default(true).notNull(),
  guestDownloadsEnabled: boolean("guest_downloads_enabled").default(true).notNull(),
  requireMediaApproval: boolean("require_media_approval").default(false).notNull(),

  organizerId: uuid("organizer_id")
    .references(() => organizers.id, { onDelete: "cascade" })
    .notNull(),

  maxMediaCount: integer("max_media_count").default(100).notNull(),
  uploadsDeadline: timestamp("uploads_deadline", {
    withTimezone: true,
  }),

  protected: boolean("protected").default(false).notNull(),
  protectedPasswordHash: text("gallery_password"),

  primaryColor: text("primary_color").default("#ffffff").notNull(),
  backgroundVariant: text("background_variant")
    .default("dark")
    .notNull(),
  /** Look of the guest page and collage frames; see EVENT_TEMPLATE_IDS. */
  template: text("template").default("classic").notNull(),

  povEnabled: boolean("pov_enabled").default(false).notNull(),
  povMaxPerGuest: integer("pov_max_per_guest").default(0).notNull(),
  povRevealAt: timestamp("pov_reveal_at", { withTimezone: true }),

  coverLayout: text("cover_layout").default("banner").notNull(),
  coverOverlay: text("cover_overlay").default("none").notNull(),
  photoWallCoverBackground: boolean("photo_wall_cover_background")
    .default(false)
    .notNull(),
  slideshowStyle: text("slideshow_style").default("classic").notNull(),

  description: text("description"),
  hashtag: text("hashtag"),
  leaderboardEnabled: boolean("leaderboard_enabled").default(false).notNull(),
  votingEnabled: boolean("voting_enabled").default(false).notNull(),
  votingDeadline: timestamp("voting_deadline", { withTimezone: true }),
  showVoteCounts: boolean("show_vote_counts").default(true).notNull(),
  allowSelfVoting: boolean("allow_self_voting").default(false).notNull(),
  hideAttribution: boolean("hide_attribution").default(false).notNull(),
  useFrame: boolean("use_frame").default(false).notNull(),
  frameKind: text("frame_kind").default("none").notNull(),
  frameKey: text("frame_key"),
  allowOriginalDownload: boolean("allow_original_download").default(true).notNull(),
  winnerKind: text("winner_kind"),
  winnerMediaId: uuid("winner_media_id"),
  winnerGuestId: text("winner_guest_id"),
  winnerDisplayName: text("winner_display_name"),
  winnerAnnouncedAt: timestamp("winner_announced_at", { withTimezone: true }),

  plan: eventPlanEnum("plan").default("free").notNull(),
  paymentStatus: paymentStatusEnum("payment_status")
    .default("free")
    .notNull(),

  whopCheckoutConfigurationId: text(
    "whop_checkout_configuration_id"
  ).unique(),
  whopPaymentId: text("whop_payment_id"),
  paidAt: timestamp("paid_at", { withTimezone: true }),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
});

export const media = pgTable("media", {
  id: uuid("id").defaultRandom().primaryKey(),

  eventId: uuid("event_id")
    .references(() => events.id, { onDelete: "cascade" })
    .notNull(),

  storageKey: text("storage_key").notNull().unique(),
  thumbnailKey: text("thumbnail_key"),
  previewKey: text("preview_key"),
  type: mediaTypeEnum("type").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSize: integer("file_size").notNull(),
  guestName: text("guest_name"),
  guestId: text("guest_id"),
  caption: text("caption"),

  likesCount: integer("likes_count").default(0).notNull(),
  status: text("status").default("approved").notNull(),
  brandedKey: text("branded_key"),
  framedKey: text("framed_key"),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
}, (table) => [
  index("media_event_status_idx").on(table.eventId, table.status),
  index("media_event_guest_idx").on(table.eventId, table.guestId),
  index("media_event_status_likes_idx").on(
    table.eventId,
    table.status,
    table.likesCount
  ),
]);

export const mediaLikes = pgTable(
  "media_likes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mediaId: uuid("media_id")
      .references(() => media.id, { onDelete: "cascade" })
      .notNull(),
    guestId: text("guest_id").notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique().on(table.mediaId, table.guestId),
    index("media_likes_guest_idx").on(table.guestId),
  ]
);

export const guestProfiles = pgTable(
  "guest_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .references(() => events.id, { onDelete: "cascade" })
      .notNull(),
    guestId: text("guest_id").notNull(),
    displayName: text("display_name").notNull(),
    emailNormalized: text("email_normalized"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("guest_profiles_event_guest_unique").on(table.eventId, table.guestId),
    uniqueIndex("guest_profiles_event_email_unique").on(
      table.eventId,
      table.emailNormalized
    ),
    index("guest_profiles_event_idx").on(table.eventId),
  ]
);

export const guestEmailOtps = pgTable(
  "guest_email_otps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .references(() => events.id, { onDelete: "cascade" })
      .notNull(),
    emailNormalized: text("email_normalized").notNull(),
    otpHash: text("otp_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").default(0).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("guest_email_otps_lookup_idx").on(
      table.eventId,
      table.emailNormalized,
      table.createdAt
    ),
  ]
);

export const guestSessions = pgTable(
  "guest_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .references(() => events.id, { onDelete: "cascade" })
      .notNull(),
    guestId: text("guest_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("guest_sessions_token_hash_unique").on(table.tokenHash),
    index("guest_sessions_event_guest_idx").on(table.eventId, table.guestId),
  ]
);

export const rateLimitBuckets = pgTable(
  "rate_limit_buckets",
  {
    bucketKey: text("bucket_key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").default(0).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.bucketKey, table.windowStart] }),
    index("rate_limit_buckets_window_idx").on(table.windowStart),
  ]
);

export const mediaDownloadTickets = pgTable("media_download_tickets", {
  id: uuid("id").defaultRandom().primaryKey(),
  token: text("token").notNull().unique(),
  mediaId: uuid("media_id")
    .references(() => media.id, { onDelete: "cascade" })
    .notNull(),
  eventId: uuid("event_id")
    .references(() => events.id, { onDelete: "cascade" })
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const testimonials = pgTable("testimonials", {
  id: uuid("id").defaultRandom().primaryKey(),

  eventId: uuid("event_id").references(() => events.id, {
    onDelete: "set null",
  }),

  authorName: text("author_name").notNull(),
  authorEmail: text("author_email"),
  authorRole: text("author_role"),
  category: testimonialCategoryEnum("category").default("other").notNull(),
  source: testimonialSourceEnum("source").default("guest").notNull(),

  rating: integer("rating").default(5).notNull(),
  quote: text("quote").notNull(),
  photoKey: text("photo_key"),

  verified: boolean("verified").default(false).notNull(),
  published: boolean("published").default(false).notNull(),
  featured: boolean("featured").default(false).notNull(),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const pricingPlans = pgTable("pricing_plans", {
  id: uuid("id").defaultRandom().primaryKey(),

  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  priceCents: integer("price_cents").notNull(),
  originalPriceCents: integer("original_price_cents"),
  billingNote: text("billing_note").notNull(),
  description: text("description").notNull(),
  badge: text("badge"),

  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),

  // Null until an admin saves the plan. Until then, events use the built-in limits.
  maxMediaCount: integer("max_media_count"),
  allowModeration: boolean("allow_moderation"),
  allowPassword: boolean("allow_password"),
  allowCustomization: boolean("allow_customization"),
  allowZipDownload: boolean("allow_zip_download"),
  allowGuestLikes: boolean("allow_guest_likes"),
  allowPov: boolean("allow_pov"),
  allowRevealDate: boolean("allow_reveal_date"),
  allowPhotoWall: boolean("allow_photo_wall"),
  allowDeleteAll: boolean("allow_delete_all"),
  uploadWindowMonths: integer("upload_window_months"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const pricingPlanFeatures = pgTable("pricing_plan_features", {
  id: uuid("id").defaultRandom().primaryKey(),

  planId: uuid("plan_id")
    .references(() => pricingPlans.id, { onDelete: "cascade" })
    .notNull(),

  label: text("label").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const faqPageEnum = pgEnum("faq_page", ["home", "pricing"]);

export const faqs = pgTable("faqs", {
  id: uuid("id").defaultRandom().primaryKey(),

  page: faqPageEnum("page").notNull(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),

  sortOrder: integer("sort_order").default(0).notNull(),
  published: boolean("published").default(true).notNull(),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const platformSettings = pgTable("platform_settings", {
  id: text("id").primaryKey().default("default"),
  siteName: text("site_name").notNull().default("Event Photo"),
  supportEmail: text("support_email").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const guideComments = pgTable("guide_comments", {
  id: uuid("id").defaultRandom().primaryKey(),

  guideSlug: text("guide_slug").notNull(),
  authorName: text("author_name").notNull(),
  authorEmail: text("author_email").notNull(),
  body: text("body").notNull(),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const systemLogLevelEnum = pgEnum("system_log_level", [
  "error",
  "warn",
  "info",
]);

export type SystemLogLevel = (typeof systemLogLevelEnum.enumValues)[number];

export const systemLogs = pgTable("system_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  level: systemLogLevelEnum("level").notNull(),
  category: text("category").notNull(),
  message: text("message").notNull(),
  metadata: text("metadata"),
  eventSlug: text("event_slug"),
  clientIp: text("client_ip"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
// ── Event themes ───────────────────────────────────────────────────────
// One row per theme. Built-in themes come from packages/shared/themes/*.json
// via `pnpm themes:sync`; the JSON document is kept whole in `definition`
// (validated by themeDefinitionSchema). Events refer to a theme by `id`.
export const eventThemes = pgTable("event_themes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  /** "free" | "paid" (paid themes need Premium/Pro). */
  tier: text("tier").notNull(),
  /** "published" | "hidden" | "draft". Only published themes can be picked. */
  status: text("status").default("published").notNull(),
  /** "builtin" (from the repo's JSON files) | "custom" (made in admin). */
  source: text("source").default("builtin").notNull(),
  version: integer("version").notNull(),
  sortOrder: integer("sort_order").default(100).notNull(),
  definition: jsonb("definition").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  /** Admin who last changed the row; null for the sync script. */
  updatedBy: text("updated_by"),
});
