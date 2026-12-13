"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";

const DEFAULT_MOMENTS = [
  { name: "Maya", action: "added a selfie", photo: "/images/hero-moments/selfie.webp", tint: "#F472B6" },
  { name: "Ben", action: "shared the first dance", photo: "/images/hero-moments/dance.webp", tint: "#60A5FA" },
  { name: "Chloe", action: "added 4 photos", photo: "/images/hero-moments/hug.webp", tint: "#FBBF24" },
  { name: "Tom", action: "captured the toast", photo: "/images/hero-moments/toast.webp", tint: "#34D399" },
  { name: "Ava", action: "added the cake cutting", photo: "/images/hero-moments/cake.webp", tint: "#A78BFA" },
] as const;

const STEP_MS = 3400;
const START_COUNT = 1452;

/**
 * Fake "live" activity on the hero: a guest's photo drops onto a polaroid
 * stack and a toast announces it, every few seconds. Pauses off-screen and
 * stays still for reduced motion.
 */
export type LiveMoment = { name: string; action: string };

const PHOTOS = DEFAULT_MOMENTS.map((m) => ({ photo: m.photo, tint: m.tint }));

/** `moments` swaps the names and actions; photos and colours stay. */
export function HeroLiveFeed({ moments }: { moments?: readonly LiveMoment[] } = {}) {
  const MOMENTS = moments?.length
    ? moments.map((m, i) => ({ ...m, ...PHOTOS[i % PHOTOS.length] }))
    : DEFAULT_MOMENTS;
  const rootRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(root);
    const timer = window.setInterval(() => {
      if (visible && document.visibilityState === "visible") setStep((s) => s + 1);
    }, STEP_MS);
    return () => {
      io.disconnect();
      window.clearInterval(timer);
    };
  }, []);

  const current = MOMENTS[step % MOMENTS.length];
  // The last three photos, newest on top.
  const stack = [2, 1, 0]
    .map((back) => step - back)
    .filter((n) => n >= 0)
    .map((n) => ({ n, moment: MOMENTS[n % MOMENTS.length] }));

  return (
    <div ref={rootRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* Polaroid stack, poking out of the card's left edge */}
      <div
        className="absolute -left-4 bottom-[36%] w-[5.5rem] sm:bottom-[26%] sm:-left-10 sm:w-[7.5rem] lg:-left-14 lg:w-[8.5rem]"
        style={{ transform: "translateZ(80px)" }}
      >
        <div className="hero-polaroid-float relative aspect-[0.84]">
          {stack.map(({ n, moment }, i) => {
            const depth = stack.length - 1 - i; // 0 = newest
            return (
              <div
                key={n}
                className={
                  "absolute inset-0 rounded-[0.6rem] bg-white p-1.5 pb-5 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.7)] transition-transform duration-700 ease-[cubic-bezier(.22,.9,.3,1)] sm:p-2 sm:pb-7" +
                  (depth === 0 && n > 0 ? " hero-polaroid-drop" : "")
                }
                style={{
                  transform: `rotate(${[-7, 5, -2][(n % 3)] + depth * 2}deg) translate(${depth * -5}px, ${depth * 4}px) scale(${1 - depth * 0.05})`,
                  zIndex: 10 - depth,
                }}
              >
                <div className="relative size-full overflow-hidden rounded-[0.3rem] bg-neutral-200">
                  <Image src={moment.photo} alt="" fill sizes="140px" className="object-cover" />
                </div>
                <span
                  className="absolute bottom-1 left-2 font-[family-name:var(--font-heading)] text-[9px] font-semibold text-neutral-700 sm:bottom-1.5 sm:text-[11px]"
                >
                  by {moment.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* "Just added" toast */}
      <div
        className="absolute right-3 top-[34%] sm:-right-8 sm:top-[30%] lg:-right-10"
        style={{ transform: "translateZ(70px)" }}
      >
        <div
          key={step}
          className="hero-toast-in relative flex items-center gap-2.5 rounded-2xl border border-white/15 bg-[#16111d]/90 py-2 pl-2 pr-3.5 text-white shadow-[0_20px_45px_-18px_rgba(0,0,0,0.8)] backdrop-blur-md"
        >
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#16111d] sm:size-9 sm:text-sm"
            style={{ backgroundColor: current.tint }}
          >
            {current.name[0]}
          </span>
          <span className="min-w-0">
            <span className="block text-[11px] font-semibold leading-tight sm:text-xs">
              {current.name} {current.action}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[10px] leading-tight text-white/60">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--highlight)] opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-[var(--highlight)]" />
              </span>
              just now · {new Intl.NumberFormat("en-US").format(START_COUNT + step)} in album
            </span>
          </span>
          {/* Little hearts floating up from the toast */}
          {[0, 1, 2].map((h) => (
            <Heart
              key={h}
              className="hero-heart absolute -top-1 size-3 fill-[#F472B6] text-[#F472B6]"
              style={{ right: `${14 + h * 12}px`, animationDelay: `${450 + h * 220}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
