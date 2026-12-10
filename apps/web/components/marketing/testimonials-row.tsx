"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";
import { cn } from "@/lib/utils";

export type Testimonial = {
  quote: string;
  name: string;
  location: string;
  /** kept for compatibility with older data; not shown in the stack */
  photoLabel?: string;
  photoSrc?: string;
};

/* ─── Config ─────────────────────────────────────────────────────────────── */

const AUTOPLAY_MS = 3000;
const ANGLE_STEP = 7; // ±15° next to center, ±30° on the outer cards
const VISIBLE_RANGE = 2; // 2 cards each side + center = 5 visible

type Tone = {
  bg: string;
  fg: string;
  muted: string;
  star: string;
  avatarBg: string;
  avatarFg: string;
};

const TONES: Tone[] = [
  { bg: "#642AEE", fg: "#FFFFFF", muted: "rgba(255,255,255,0.75)", star: "#C2F22C", avatarBg: "#C2F22C", avatarFg: "#101010" },
  { bg: "#C2F22C", fg: "#101010", muted: "rgba(16,16,16,0.65)", star: "#642AEE", avatarBg: "#101010", avatarFg: "#C2F22C" },
  { bg: "#FF5533", fg: "#FFFFFF", muted: "rgba(255,255,255,0.8)", star: "#FFE9A8", avatarBg: "#FFFFFF", avatarFg: "#FF5533" },
  { bg: "#F0EDFF", fg: "#101010", muted: "rgba(16,16,16,0.62)", star: "#642AEE", avatarBg: "#642AEE", avatarFg: "#FFFFFF" },
  { bg: "#FF3EB5", fg: "#FFFFFF", muted: "rgba(255,255,255,0.82)", star: "#C2F22C", avatarBg: "#FFFFFF", avatarFg: "#FF3EB5" },
];

/* ─── Small pieces ───────────────────────────────────────────────────────── */

function Stars({ className, color }: { className?: string; color: string }) {
  return (
    <div
      className="flex gap-0.5"
      style={{ color }}
      role="img"
      aria-label="5 out of 5 stars"
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={cn("fill-current", className)} />
      ))}
    </div>
  );
}

function Avatar({
  name,
  className,
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const initials = name
    .replace(/[^\p{L}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-black",
        className,
      )}
      style={style}
    >
      {initials}
    </span>
  );
}

/* ─── 1 review: big featured card ────────────────────────────────────────── */

function FeaturedTestimonial({ testimonial }: { testimonial: Testimonial }) {
  const tone = TONES[0];

  return (
    <figure
      className="relative mx-auto max-w-4xl overflow-hidden rounded-[2rem] p-8 md:rounded-[2.5rem] md:p-14"
      style={{ backgroundColor: tone.bg, color: tone.fg }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[#FF3EB5]/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-20 size-72 rounded-full bg-brand-lime/20 blur-3xl"
      />
      <Quote
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-6 size-20 rotate-180 text-white/10 md:right-10 md:top-10 md:size-32"
        strokeWidth={1.5}
      />

      <div className="relative">
        <Stars className="size-5 md:size-6" color={tone.star} />
        <blockquote className="mt-6 text-balance text-2xl font-bold leading-[1.2] tracking-tight md:mt-8 md:text-[2.5rem]">
          &ldquo;{testimonial.quote}&rdquo;
        </blockquote>
        <figcaption className="mt-8 flex items-center gap-4 md:mt-10">
          <Avatar
            name={testimonial.name}
            className="size-12 text-base md:size-14 md:text-lg"
            style={{ backgroundColor: tone.avatarBg, color: tone.avatarFg }}
          />
          <div>
            <div className="text-base font-bold md:text-lg">{testimonial.name}</div>
            <div className="text-sm" style={{ color: tone.muted }}>
              {testimonial.location}
            </div>
          </div>
        </figcaption>
      </div>
    </figure>
  );
}

/* ─── 2+ reviews: fanned stack ───────────────────────────────────────────── */

function cardStyle(offset: number): React.CSSProperties {
  const abs = Math.abs(offset);
  const visible = abs <= VISIBLE_RANGE;
  // cards outside the visible range wait just beyond the edge (same side)
  const o = visible ? offset : Math.sign(offset) * (VISIBLE_RANGE + 1);
  const a = Math.abs(o);

  return {
    transform: [
      "translateX(-50%)",
      `translateX(calc(var(--step) * ${o}))`,
      `translateY(${a * 20}px)`,
      `rotate(${o * ANGLE_STEP}deg)`,
      `scale(${1 - a * 0.07})`,
    ].join(" "),
    opacity: visible ? (abs === 0 ? 1 : abs === 1 ? 0.95 : 0.8) : 0,
    zIndex: 20 - Math.min(abs, 10),
    pointerEvents: visible ? "auto" : "none",
  };
}

function StackCard({
  testimonial,
  tone,
  offset,
  onSelect,
}: {
  testimonial: Testimonial;
  tone: Tone;
  offset: number;
  onSelect: () => void;
}) {
  const isCenter = offset === 0;

  return (
    <figure
      aria-hidden={!isCenter}
      onClick={isCenter ? undefined : onSelect}
      className={cn(
        "absolute left-1/2 top-0 flex h-[22rem] w-[16.5rem] select-none flex-col justify-between overflow-hidden rounded-[1.75rem] p-6 sm:w-[20rem] md:h-[26rem] md:w-[23rem] md:rounded-[2rem] md:p-8",
        "origin-[50%_130%] transition-[transform,opacity] duration-700 ease-[cubic-bezier(.22,.9,.3,1)] motion-reduce:transition-none",
        "shadow-[0_24px_48px_-20px_rgba(16,16,16,0.45)]",
        !isCenter && "cursor-pointer",
      )}
      style={{
        backgroundColor: tone.bg,
        color: tone.fg,
        ...cardStyle(offset),
      }}
    >
      <Quote
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 -top-2 size-24 rotate-180 opacity-[0.12] md:size-28"
        strokeWidth={1.5}
      />

      <div className="relative">
        <Stars className="size-4 md:size-5" color={tone.star} />
        <blockquote className="mt-5 line-clamp-6 text-pretty text-lg font-semibold leading-snug tracking-tight md:mt-6 md:text-xl md:leading-snug">
          &ldquo;{testimonial.quote}&rdquo;
        </blockquote>
      </div>

      <figcaption className="relative flex items-center gap-3">
        <Avatar
          name={testimonial.name}
          className="size-11 text-base md:size-12"
          style={{ backgroundColor: tone.avatarBg, color: tone.avatarFg }}
        />
        <div className="min-w-0">
          <div className="truncate text-sm font-bold md:text-base">
            {testimonial.name}
          </div>
          <div className="truncate text-xs md:text-sm" style={{ color: tone.muted }}>
            {testimonial.location}
          </div>
        </div>
      </figcaption>
    </figure>
  );
}

function TestimonialStack({ testimonials }: { testimonials: Testimonial[] }) {
  const n = testimonials.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const go = useCallback(
    (dir: 1 | -1) => setActive((i) => (i + dir + n) % n),
    [n],
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion || n < 2) return;
    const id = window.setInterval(() => go(1), AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [paused, reducedMotion, n, go]);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Customer reviews"
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      className="rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
    >
      {/* Stage: clips sideways overflow, keeps room for the tilted corners */}
      <div className=" pb-6 pt-4">
        <div className="relative mx-auto h-[26rem] w-full [--step:3rem] sm:[--step:7rem] md:h-[31rem] md:[--step:10.5rem] lg:[--step:12rem]">
          {testimonials.map((t, i) => {
            let offset = (((i - active) % n) + n) % n;
            if (offset > n / 2) offset -= n;

            return (
              <StackCard
                key={`${t.name}-${i}`}
                testimonial={t}
                tone={TONES[i % TONES.length]}
                offset={offset}
                onSelect={() => setActive(i)}
              />
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <div className="mt-2 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Previous review"
          className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted"
        >
          <ChevronLeft className="size-5" />
        </button>

        <div className="flex items-center gap-1.5">
          {testimonials.map((t, i) => (
            <button
              key={`${t.name}-dot-${i}`}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show review ${i + 1} of ${n}`}
              aria-current={i === active}
              className={cn(
                "h-2 rounded-full transition-all duration-300 motion-reduce:transition-none",
                i === active
                  ? "w-6 bg-primary"
                  : "w-2 bg-foreground/20 hover:bg-foreground/40",
              )}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => go(1)}
          aria-label="Next review"
          className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      {/* Screen readers get the current review announced politely */}
      <p className="sr-only" aria-live="polite">
        Review {active + 1} of {n}: {testimonials[active].quote} by{" "}
        {testimonials[active].name}, {testimonials[active].location}
      </p>
    </div>
  );
}

/* ─── Public component ───────────────────────────────────────────────────── */

export function TestimonialsRow({
  heading,
  subtext,
  testimonials,
  readMore,
  className,
}: {
  heading: string;
  subtext: string;
  testimonials: Testimonial[];
  readMore?: { label: string; href: string };
  className?: string;
}) {
  return (
    <div className={cn(className)}>
      <section className="landing-reveal mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance text-[clamp(2rem,4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight">
            {heading}
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            {subtext}
            {readMore && (
              <>
                {" "}
                <Link
                  href={readMore.href}
                  className="font-medium text-primary hover:underline"
                >
                  {readMore.label}
                </Link>
              </>
            )}
          </p>
        </div>

        <div className="mt-12 sm:mt-14">
          {testimonials.length === 1 ? (
            <FeaturedTestimonial testimonial={testimonials[0]} />
          ) : (
            <TestimonialStack testimonials={testimonials} />
          )}
        </div>
      </section>
    </div>
  );
}