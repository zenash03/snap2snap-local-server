"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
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
  /** Featured card only: a phrase from the quote to mark in lime. */
  highlight?: string;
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

/** Whether the element has scrolled into view, and whether it is waiting to animate in. */
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Content is only hidden (waiting to animate in) once this has run.
    node.classList.add("is-armed");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

const FEATURED_CSS = `
  .ft-border { background: conic-gradient(from var(--ft-angle, 0deg), #642AEE, #C2F22C, #FF3EB5, #642AEE); }
  @property --ft-angle { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
  @keyframes ft-spin { to { --ft-angle: 360deg; } }
  @keyframes ft-star { 0% { opacity: 0; transform: scale(.2) rotate(-90deg); } 70% { opacity: 1; transform: scale(1.35) rotate(10deg); } 100% { opacity: 1; transform: none; } }
  @keyframes ft-word { from { opacity: 0; transform: translateY(.5em); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
  @keyframes ft-mark { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  @keyframes ft-pop  { 0% { opacity: 0; transform: translateY(14px) scale(.85); } 100% { opacity: 1; transform: none; } }
  @keyframes ft-sway { 0%,100% { rotate: var(--r); } 50% { rotate: calc(var(--r) + 3deg); } }
  @keyframes ft-rise { 0% { opacity: 0; transform: translateY(0) scale(.5); } 15% { opacity: 1; transform: translateY(-12px) scale(1.1); } 100% { opacity: 0; transform: translateY(-150px) translateX(var(--dx)) scale(.9) rotate(var(--rot)); } }
  @keyframes ft-quote { 0%,100% { transform: rotate(180deg) translateY(0); } 50% { transform: rotate(180deg) translateY(8px); } }

  .ft-anim.is-armed:not(.is-in) :is(.ft-word, .ft-star, .ft-pop, .ft-mark) { opacity: 0; }
  .ft-anim.is-in .ft-star { animation: ft-star .6s cubic-bezier(.22,.9,.3,1) both; }
  .ft-anim.is-in .ft-word { animation: ft-word .6s cubic-bezier(.22,.9,.3,1) both; }
  .ft-mark { transform-origin: left; }
  .ft-anim.is-in .ft-mark { animation: ft-mark .7s cubic-bezier(.65,0,.35,1) both; }
  .ft-anim.is-in .ft-pop  { animation: ft-pop .7s cubic-bezier(.22,.9,.3,1) both; }

  @media (prefers-reduced-motion: no-preference) {
    .ft-border { animation: ft-spin 8s linear infinite; }
    .ft-sway { animation: ft-sway 6s ease-in-out infinite; }
    .ft-rise { animation: ft-rise 4.5s ease-out infinite; }
    .ft-quote { animation: ft-quote 5s ease-in-out infinite; }
  }
  @media (prefers-reduced-motion: reduce) {
    .ft-rise { display: none; }
  }
`;

const FEATURED_PHOTOS = [
  { src: "/images/hero-moments/dance.webp", r: "-8deg", x: "0%", y: "10%", z: 1 },
  { src: "/images/hero-moments/laugh.webp", r: "6deg", x: "34%", y: "0%", z: 2 },
  { src: "/images/hero-moments/cake.webp", r: "-3deg", x: "16%", y: "38%", z: 3 },
];

const REACTIONS = [
  { e: "❤️", left: "18%", delay: "0s", dx: "-20px", rot: "-20deg" },
  { e: "😍", left: "46%", delay: "1.1s", dx: "16px", rot: "15deg" },
  { e: "🥂", left: "70%", delay: "2.2s", dx: "-10px", rot: "-10deg" },
  { e: "🎉", left: "32%", delay: "3.3s", dx: "22px", rot: "25deg" },
];

/** Splits the quote into words, wrapping the highlighted phrase in a lime marker. */
function QuoteWords({ quote, highlight, start }: { quote: string; highlight?: string; start: number }) {
  const at = highlight ? quote.indexOf(highlight) : -1;
  const parts =
    at >= 0
      ? [
          { text: quote.slice(0, at), mark: false },
          { text: highlight as string, mark: true },
          { text: quote.slice(at + (highlight as string).length), mark: false },
        ]
      : [{ text: quote, mark: false }];

  let index = 0;
  return (
    <>
      {parts.map((part, p) => {
        const words = part.text.split(/(\s+)/).filter((w) => w.length > 0);
        const nodes = words.map((word, w) => {
          if (/^\s+$/.test(word)) return word;
          const delay = start + index++ * 45;
          return (
            <span key={`${p}-${w}`} className="ft-word inline-block" style={{ animationDelay: `${delay}ms` }}>
              {word}
            </span>
          );
        });
        if (!part.mark) return <span key={p}>{nodes}</span>;
        return (
          <span key={p} className="relative inline whitespace-nowrap">
            <span
              aria-hidden="true"
              className="ft-mark absolute -inset-x-1 bottom-[0.06em] top-[0.55em] -z-0 rounded-md bg-[#C2F22C]/90"
              style={{ animationDelay: `${start + index * 45 + 150}ms` }}
            />
            <span className="relative text-[#101010]">{nodes}</span>
          </span>
        );
      })}
    </>
  );
}

function FeaturedTestimonial({ testimonial }: { testimonial: Testimonial }) {
  const tone = TONES[0];
  const [ref, inView] = useInView<HTMLElement>();

  return (
    <figure
      ref={ref}
      className={cn("ft-anim relative mx-auto max-w-5xl", inView && "is-in")}
    >
      <style>{FEATURED_CSS}</style>

      {/* glowing animated border */}
      <div aria-hidden="true" className="ft-border absolute -inset-[2px] rounded-[2.1rem] opacity-90 md:rounded-[2.6rem]" />
      <div aria-hidden="true" className="ft-border absolute -inset-2 rounded-[2.5rem] opacity-30 blur-2xl md:rounded-[3rem]" />

      <div
        className="relative grid overflow-hidden rounded-[2rem] md:grid-cols-[1.35fr_1fr] md:rounded-[2.5rem]"
        style={{ backgroundColor: tone.bg, color: tone.fg }}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-[#FF3EB5]/40 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-20 size-72 rounded-full bg-brand-lime/20 blur-3xl" />

        {/* quote side */}
        <div className="relative order-2 p-8 md:order-1 md:p-14">
          <Quote
            aria-hidden="true"
            className="ft-quote pointer-events-none absolute right-6 top-6 size-16 rotate-180 text-white/10 md:hidden"
            strokeWidth={1.5}
          />
          <div className="flex items-center gap-3">
            <div className="flex gap-1" style={{ color: tone.star }} role="img" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className="ft-star size-5 fill-current md:size-6"
                  style={{ animationDelay: `${i * 110}ms` }}
                />
              ))}
            </div>
          </div>

          <blockquote className="relative mt-6 text-balance text-2xl font-bold leading-[1.25] tracking-tight md:mt-8 md:text-[2.4rem]">
            <span className="ft-word inline-block" style={{ animationDelay: "500ms" }}>&ldquo;</span>
            <QuoteWords quote={testimonial.quote} highlight={testimonial.highlight} start={540} />
            &rdquo;
          </blockquote>

          <figcaption className="ft-pop mt-8 flex items-center gap-4 md:mt-10" style={{ animationDelay: "1500ms" }}>
            <span className="relative">
              <span aria-hidden="true" className="absolute -inset-1 rounded-full border-2 border-dashed border-[#C2F22C]/70 motion-safe:animate-[spin_12s_linear_infinite]" />
              <Avatar
                name={testimonial.name}
                className="relative size-12 text-base md:size-14 md:text-lg"
                style={{ backgroundColor: tone.avatarBg, color: tone.avatarFg }}
              />
            </span>
            <div>
              <div className="text-base font-bold md:text-lg">{testimonial.name}</div>
              <div className="text-sm" style={{ color: tone.muted }}>
                {testimonial.location}
              </div>
            </div>
          </figcaption>
        </div>

        {/* decorative event photos with floating reactions */}
        <div aria-hidden="true" className="relative order-1 h-56 md:order-2 md:h-auto md:min-h-[24rem]">
          <div className="absolute inset-x-[12%] bottom-[8%] top-[14%] md:inset-x-[10%] md:bottom-[16%] md:top-[16%]">
            {FEATURED_PHOTOS.map((photo, i) => (
              <div
                key={photo.src}
                className="ft-pop absolute w-[46%] md:w-[58%]"
                style={{ left: photo.x, top: photo.y, zIndex: photo.z, animationDelay: `${200 + i * 160}ms` }}
              >
                <div
                  className="ft-sway rounded-lg bg-white p-1.5 pb-6 shadow-[0_20px_40px_-16px_rgba(0,0,0,0.6)] md:p-2 md:pb-8"
                  style={{ ["--r" as string]: photo.r, rotate: photo.r, animationDelay: `${i * -2}s` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.src} alt="" loading="lazy" className="aspect-square w-full rounded-[3px] object-cover" />
                </div>
              </div>
            ))}
          </div>
          {REACTIONS.map((r) => (
            <span
              key={r.e}
              className="ft-rise absolute bottom-[10%] text-2xl md:text-3xl"
              style={{ left: r.left, animationDelay: r.delay, ["--dx" as string]: r.dx, ["--rot" as string]: r.rot }}
            >
              {r.e}
            </span>
          ))}
          <Quote
            className="ft-quote pointer-events-none absolute right-8 top-8 hidden size-24 rotate-180 text-white/15 md:block"
            strokeWidth={1.5}
          />
        </div>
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
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );

  const go = useCallback(
    (dir: 1 | -1) => setActive((i) => (i + dir + n) % n),
    [n],
  );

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
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-purple/25 bg-brand-purple/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-brand-purple dark:border-[var(--highlight)]/30 dark:bg-[var(--highlight)]/10 dark:text-[var(--highlight)]">
            <Star aria-hidden="true" className="size-3.5 fill-current" />
            From our hosts
          </p>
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