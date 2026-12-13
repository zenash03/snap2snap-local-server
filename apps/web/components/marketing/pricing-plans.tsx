"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export type PricingPlan = {
  name: string;
  price: number;
  billingNote: string;
  description: string;
  mediaLimit: number;
  featured?: boolean;
  features: string[];
};

/** Event sizes for the "How big is your event?" switch. Photo counts are rough estimates. */
const SIZES = [
  { id: "try", label: "Just trying it", guests: "A few friends", photos: 60, plan: "Free" },
  { id: "mid", label: "Up to 100 guests", guests: "Weddings, birthdays", photos: 800, plan: "Premium" },
  { id: "big", label: "100+ guests", guests: "Big weddings, conferences", photos: 3000, plan: "Pro" },
] as const;

type SizeId = (typeof SIZES)[number]["id"];

const fmt = new Intl.NumberFormat("en-US");

/** Number that rolls from its previous value to the new one. */
function RollingNumber({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shown.current = value;
      el.textContent = fmt.format(value);
      return;
    }
    const start = performance.now();
    const duration = 700;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(from + (value - from) * eased);
      shown.current = current;
      el.textContent = fmt.format(current);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {fmt.format(value)}
    </span>
  );
}

export function PricingPlans({ plans }: { plans: PricingPlan[] }) {
  const [sizeId, setSizeId] = useState<SizeId>("big");
  const size = SIZES.find((s) => s.id === sizeId) ?? SIZES[2];

  return (
    <div>
      {/* Event size switch */}
      <div data-reveal className="mx-auto mb-12 max-w-2xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/60">How big is your event?</p>
        <div
          role="radiogroup"
          aria-label="Event size"
          className="relative mx-auto mt-4 grid max-w-xl grid-cols-3 rounded-full border border-white/12 bg-white/[0.05] p-1.5 backdrop-blur"
        >
          {/* Sliding pill */}
          <span
            aria-hidden="true"
            className="absolute inset-y-1.5 left-1.5 w-[calc((100%-0.75rem)/3)] rounded-full bg-[var(--highlight)] shadow-[0_8px_30px_-8px_var(--highlight)] transition-transform duration-500 ease-[cubic-bezier(.22,.9,.3,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(${SIZES.findIndex((s) => s.id === sizeId) * 100}%)` }}
          />
          {SIZES.map((option) => {
            const active = option.id === sizeId;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSizeId(option.id)}
                className={cn(
                  "relative z-[1] rounded-full px-2 py-2.5 text-xs font-bold transition-colors duration-300 sm:text-sm",
                  active ? "text-[var(--highlight-foreground)]" : "text-white/70 hover:text-white"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-white/70" aria-live="polite">
          {size.guests}: about{" "}
          <RollingNumber value={size.photos} className="font-bold text-white" /> photos & videos.{" "}
          <span className="font-semibold text-[var(--highlight)]">{size.plan}</span> fits best.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3 lg:items-stretch">
        {plans.map((plan) => {
          const recommended = plan.name === size.plan;
          const usage = Math.min(1, size.photos / plan.mediaLimit);
          const overLimit = size.photos > plan.mediaLimit;

          return (
            <div
              key={plan.name}
              className={cn(
                "relative isolate rounded-[2rem] p-[2px] transition-[transform,opacity] duration-500 ease-[cubic-bezier(.22,.9,.3,1)] motion-reduce:transition-none",
                recommended ? "glow-border lg:-translate-y-3" : "bg-white/10 lg:opacity-80 hover:opacity-100"
              )}
            >
              <div
                className={cn(
                  "relative flex h-full flex-col rounded-[calc(2rem-2px)] p-7 sm:p-8",
                  plan.featured ? "bg-brand-surface text-white" : "bg-[#141019] text-white"
                )}
              >
                <div className="absolute right-6 top-0 flex -translate-y-1/2 gap-1.5">
                  {recommended && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-neutral-900 shadow-lg">
                      <Sparkles aria-hidden="true" className="size-3" />
                      Best for you
                    </span>
                  )}
                  {plan.featured && (
                    <span className="rounded-full bg-[var(--highlight)] px-3 py-1 text-[11px] font-bold text-[var(--highlight-foreground)]">
                      Most popular
                    </span>
                  )}
                </div>

                <h2 className="text-lg font-semibold tracking-[-0.02em]">{plan.name}</h2>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-6xl font-semibold leading-none tracking-[-0.06em]">${plan.price}</span>
                  <span className="text-sm text-white/55">/ event</span>
                </div>
                <div className="mt-2 text-xs text-white/60">{plan.billingNote}</div>

                <p className="mt-5 min-h-12 text-sm leading-6 text-white/75">{plan.description}</p>

                {/* Capacity meter for the chosen event size */}
                <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-3.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-white/60">Your event</span>
                    <span className={cn("font-semibold", overLimit ? "text-amber-300" : "text-white")}>
                      <RollingNumber value={Math.min(size.photos, plan.mediaLimit)} /> /{" "}
                      {fmt.format(plan.mediaLimit)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={cn(
                        "h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(.22,.9,.3,1)] motion-reduce:transition-none",
                        overLimit ? "bg-amber-400" : "bg-[var(--highlight)]"
                      )}
                      style={{ width: `${Math.max(3, usage * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-white/50">
                    {overLimit ? "Likely too small for this event" : "Plenty of room"}
                  </p>
                </div>

                <ul data-tick-list className="mt-6 flex-1 space-y-3 text-sm">
                  {plan.features.map((feature, index) => (
                    <li key={feature} className="flex items-start gap-2.5" style={{ ["--i" as string]: index }}>
                      <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--highlight)]" />
                      <span className="text-white/85">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href="/dashboard"
                  className={cn(
                    "group relative mt-8 inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-full px-6 text-sm font-bold transition-colors",
                    recommended
                      ? "btn-shine bg-[var(--highlight)] text-[var(--highlight-foreground)] hover:bg-[var(--highlight-hover)]"
                      : "border border-white/15 bg-white/[0.04] text-white hover:bg-white/10"
                  )}
                >
                  {plan.name === "Free" ? "Start free" : `Choose ${plan.name}`}
                  <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-xs text-white/50">
        Photo counts are rough estimates (about 8 per guest).
      </p>
    </div>
  );
}
