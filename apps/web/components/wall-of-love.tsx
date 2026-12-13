"use client";

import { useEffect, useMemo, useState } from "react";
import { Camera, MessageSquareHeart, ShieldCheck, Sparkles, Star } from "lucide-react";
import { apiFetch, reportApiError } from "@/lib/api";
import { ReviewModal } from "@/components/review-modal";
import { testimonialCategoryLabel } from "@/lib/testimonial-categories";
import { cn } from "@/lib/utils";
import { TestimonialsRow } from "@/components/marketing/testimonials-row";
import { SpotlightGroup } from "@/components/marketing/spotlight-group";
import { defaultTestimonials } from "@/lib/marketing-content";

const featured = defaultTestimonials[0];
const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

type Testimonial = {
  id: string;
  authorName: string;
  authorRole: string | null;
  category: string;
  rating: number;
  quote: string;
  verified: boolean;
  createdAt: string;
  photoUrl: string | null;
};

function formatReviewDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function Stars({ rating }: { rating: number }) {
  const filled = Math.round(rating);
  return (
    <div
      className="flex items-center gap-0.5 text-[var(--highlight)]"
      role="img"
      aria-label={`${rating.toFixed(1)} out of 5 stars`}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          aria-hidden="true"
          className={cn("size-4", i < filled ? "fill-current" : "fill-transparent opacity-30")}
        />
      ))}
    </div>
  );
}

export function WallOfLove() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("all");

  async function loadTestimonials() {
    try {
      const res = await apiFetch<{ testimonials: Testimonial[] }>(
        "/public/testimonials"
      );
      setTestimonials(res.testimonials);
    } catch (err) {
      reportApiError(err, "Failed to load the wall of love");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load, setState is gated behind the async fetch
    void loadTestimonials();
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(testimonials.map((t) => t.category))),
    [testimonials]
  );

  // The featured story is shown on its own; don't repeat it in the wall.
  const wall = featured
    ? testimonials.filter((t) => normalize(t.quote) !== normalize(featured.quote))
    : testimonials;
  const visible =
    activeCategory === "all" ? wall : wall.filter((t) => t.category === activeCategory);

  const average =
    testimonials.length > 0
      ? testimonials.reduce((sum, t) => sum + t.rating, 0) / testimonials.length
      : 0;

  return (
    <>
      {/* ─── HERO ─── */}
      <section
        aria-labelledby="stories-title"
        className="relative mx-auto flex max-w-4xl flex-col items-center px-5 pb-6 pt-14 text-center sm:px-8 sm:pt-20"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="hero-aurora absolute -left-24 top-0 size-[24rem] rounded-full bg-brand-purple/30 blur-[110px]" />
          <div className="hero-aurora hero-aurora-alt absolute -right-20 top-20 size-[20rem] rounded-full bg-[var(--highlight)]/12 blur-[120px]" />
        </div>
        <div className="hero-in relative mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-[10px] font-semibold tracking-[0.08em] text-foreground sm:text-[11px]">
          <span aria-hidden="true" className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--highlight)] opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-[var(--highlight)]" />
          </span>
          Wall of love
        </div>

        <h1
          id="stories-title"
          className="relative text-[clamp(2.75rem,6.2vw,4.5rem)] font-semibold leading-[0.97] tracking-[-0.065em]"
        >
          <span className="hero-in block" style={{ ["--d" as string]: "80ms" }}>
            Real hosts.
          </span>
          <span
            className="hero-in relative mt-1 inline-block font-normal italic tracking-[-0.055em] text-[var(--highlight)]"
            style={{ ["--d" as string]: "260ms" }}
          >
            Real moments.
            <svg
              aria-hidden="true"
              viewBox="0 0 300 20"
              preserveAspectRatio="none"
              className="hero-underline absolute -bottom-2 left-0 h-[0.28em] w-full overflow-visible"
            >
              <path d="M4 14 C 70 4, 150 4, 296 10" pathLength={1} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </span>
        </h1>

        <p style={{ ["--d" as string]: "420ms" }} className="hero-in relative mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
          What hosts say after their guests filled the album with photos and
          videos from every corner of the room.
        </p>

        {/* Summary, only once there are reviews */}
        {!loading && testimonials.length > 0 && (
          <div className="hero-in relative mt-8 flex items-center gap-4 rounded-full border border-border bg-card px-5 py-2.5" style={{ ["--d" as string]: "520ms" }}>
            <Stars rating={average} />
            <span className="text-sm font-semibold">{average.toFixed(1)}</span>
            <span className="h-4 w-px bg-border" aria-hidden="true" />
            <span className="text-sm text-muted-foreground">
              {testimonials.length} review{testimonials.length === 1 ? "" : "s"}
            </span>
          </div>
        )}

        <div className="hero-in relative mt-8" style={{ ["--d" as string]: "600ms" }}>
          <ReviewModal onSubmitted={loadTestimonials} />
        </div>
      </section>

      {/* ─── FEATURED STORY ─── */}
      {featured && (
        <TestimonialsRow
          heading="Featured story"
          subtext="A host on how their guests filled the album."
          testimonials={[featured]}
        />
      )}

      {/* ─── REVIEWS ─── */}
      <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8 lg:pb-32">
        {wall.length > 0 && (
          <div data-reveal className="mb-10 text-center">
            <h2 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
              More from <span className="text-[var(--highlight)]">our hosts</span>
            </h2>
          </div>
        )}

        {/* Category filter */}
        {categories.length > 1 && wall.length > 0 && (
          <div className="mb-10 flex flex-wrap justify-center gap-2">
            {["all", ...categories].map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={cn(
                  "rounded-full border px-4 py-2 text-xs font-medium transition",
                  activeCategory === category
                    ? "border-[var(--highlight)] bg-[var(--highlight)] text-[var(--highlight-foreground)]"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {category === "all" ? "All" : testimonialCategoryLabel(category)}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="columns-1 gap-5 sm:columns-2 lg:columns-3" aria-busy="true">
            {[180, 240, 200, 260, 190, 220].map((height, i) => (
              <div
                key={i}
                style={{ height }}
                className="mb-5 animate-pulse break-inside-avoid rounded-[1.5rem] border border-border bg-card"
              />
            ))}
          </div>
        ) : wall.length === 0 ? null : (
          <SpotlightGroup className="columns-1 gap-5 sm:columns-2 lg:columns-3">
            {visible.map((testimonial) => (
              <div key={testimonial.id} className="mb-5 break-inside-avoid">
              <article className="spot-card overflow-hidden rounded-[1.5rem] border border-border bg-card text-card-foreground">
                {testimonial.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={testimonial.photoUrl}
                    alt={`Photo shared by ${testimonial.authorName}`}
                    className="w-full object-cover"
                    loading="lazy"
                  />
                ) : null}

                <div className="p-6">
                  <div className="flex items-center justify-between gap-3">
                    <Stars rating={testimonial.rating} />
                    <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                      {testimonialCategoryLabel(testimonial.category)}
                    </span>
                  </div>

                  <p className="mt-5 text-base leading-7 tracking-[-0.01em]">
                    {testimonial.quote}
                  </p>

                  <div className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--highlight)] text-xs font-bold text-[var(--highlight-foreground)]"
                    >
                      {initials(testimonial.authorName)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">
                        {testimonial.authorName}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        {testimonial.authorRole && <span>{testimonial.authorRole}</span>}
                        <span>{formatReviewDate(testimonial.createdAt)}</span>
                      </div>
                    </div>
                    {testimonial.verified && (
                      <span
                        className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
                        title="Verified customer"
                      >
                        <ShieldCheck aria-hidden="true" className="size-4" />
                        <span className="sr-only sm:not-sr-only">Verified</span>
                      </span>
                    )}
                  </div>
                </div>
              </article>
              </div>
            ))}
          </SpotlightGroup>
        )}
      </section>

      {/* ─── INVITE ─── */}
      <section aria-labelledby="share-story-title" className="mx-auto max-w-6xl px-5 pb-24 sm:px-8 lg:pb-32">
        <div
          data-reveal
          className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-8 sm:p-12"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="hero-aurora absolute -right-24 -top-24 size-80 rounded-full bg-brand-purple/30 blur-[100px]" />
          </div>
          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-[var(--highlight)]/30 bg-[var(--highlight)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--highlight)]">
                <Sparkles aria-hidden="true" className="size-3.5" />
                Hosted an event?
              </p>
              <h2 id="share-story-title" className="mt-4 text-3xl font-bold leading-tight tracking-[-0.02em] sm:text-4xl">
                Your story could be <span className="text-[var(--highlight)]">next on the wall.</span>
              </h2>
              <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                Tell other hosts how it went. It takes a minute, and we read every one before it goes up.
              </p>
              <div className="mt-7">
                <ReviewModal onSubmitted={loadTestimonials} />
              </div>
            </div>

            <SpotlightGroup className="grid gap-3 sm:grid-cols-3">
              {[
                { Icon: Star, title: "Rate it", text: "One to five stars." },
                { Icon: MessageSquareHeart, title: "Say a few words", text: "What your guests loved." },
                { Icon: Camera, title: "Add a photo", text: "Optional: a moment from the day." },
              ].map(({ Icon, title, text }, index) => (
                <div key={title}>
                  <div className="spot-card h-full rounded-[1.5rem] border border-border bg-card p-5">
                    <span className="font-heading text-xs font-bold text-muted-foreground">0{index + 1}</span>
                    <span className="spot-icon mt-3 flex size-11 items-center justify-center rounded-2xl bg-[var(--highlight)] text-[var(--highlight-foreground)]">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <h3 className="mt-4 text-sm font-bold">{title}</h3>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p>
                  </div>
                </div>
              ))}
            </SpotlightGroup>
          </div>
        </div>
      </section>
    </>
  );
}