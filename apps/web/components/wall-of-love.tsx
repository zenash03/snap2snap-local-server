"use client";

import { useEffect, useMemo, useState } from "react";
import { ShieldCheck, Star } from "lucide-react";
import { apiFetch, reportApiError } from "@/lib/api";
import { ReviewModal } from "@/components/review-modal";
import { testimonialCategoryLabel } from "@/lib/testimonial-categories";
import { cn } from "@/lib/utils";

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
      className="flex items-center gap-0.5 text-primary dark:text-[var(--highlight)]"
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

  const visible =
    activeCategory === "all"
      ? testimonials
      : testimonials.filter((t) => t.category === activeCategory);

  const average =
    testimonials.length > 0
      ? testimonials.reduce((sum, t) => sum + t.rating, 0) / testimonials.length
      : 0;

  return (
    <>
      {/* ─── HERO ─── */}
      <section
        aria-labelledby="stories-title"
        className="mx-auto flex max-w-4xl flex-col items-center px-5 pb-12 pt-14 text-center sm:px-8 sm:pt-20"
      >
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-[10px] font-semibold tracking-[0.08em] text-foreground sm:text-[11px]">
          <span aria-hidden="true" className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--highlight)] opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-[var(--highlight)]" />
          </span>
          Wall of love
        </div>

        <h1
          id="stories-title"
          className="text-[clamp(2.75rem,6.2vw,4.5rem)] font-semibold leading-[0.97] tracking-[-0.065em]"
        >
          Real hosts.
          <span className="mt-1 block font-normal italic tracking-[-0.055em] text-primary dark:text-[var(--highlight)]">
            Real moments.
          </span>
        </h1>

        <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
          What hosts say after their guests filled the album with photos and
          videos from every corner of the room.
        </p>

        {/* Summary, only once there are reviews */}
        {!loading && testimonials.length > 0 && (
          <div className="mt-8 flex items-center gap-4 rounded-full border border-border bg-card px-5 py-2.5">
            <Stars rating={average} />
            <span className="text-sm font-semibold">{average.toFixed(1)}</span>
            <span className="h-4 w-px bg-border" aria-hidden="true" />
            <span className="text-sm text-muted-foreground">
              {testimonials.length} review{testimonials.length === 1 ? "" : "s"}
            </span>
          </div>
        )}

        <div className="mt-8">
          <ReviewModal onSubmitted={loadTestimonials} />
        </div>
      </section>

      {/* ─── REVIEWS ─── */}
      <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8 lg:pb-32">
        {/* Category filter */}
        {categories.length > 1 && (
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
        ) : testimonials.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">
            No reviews yet. Be the first to share your experience.
          </p>
        ) : (
          <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
            {visible.map((testimonial) => (
              <article
                key={testimonial.id}
                className="mb-5 break-inside-avoid overflow-hidden rounded-[1.5rem] border border-border bg-card text-card-foreground"
              >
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
            ))}
          </div>
        )}
      </section>
    </>
  );
}