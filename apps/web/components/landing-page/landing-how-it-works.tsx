"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  CalendarDays,
  Camera,
  Check,
  Heart,
  MonitorPlay,
  QrCode,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** The sample event shown inside the scenes (use-case pages swap it). */
const EventNameContext = createContext("Anna & Ben's Wedding");
function EventName() {
  return <>{useContext(EventNameContext)}</>;
}

/* ════════════════════════════════════════════════════════════════
   How it works: four steps, each with an animated scene.

   1 Create → 2 Share QR → 3 Guests upload → 4 Live slideshow

   - Desktop (lg+): one stage stays pinned on the left and plays the
     scene of whichever step is in the middle of the screen; a rail on
     the right fills up as you scroll.
   - Mobile: each step carries its own scene above its text.
   Every scene is a 9s CSS loop that restarts when its step becomes
   active, and stands still for reduced motion.
   ════════════════════════════════════════════════════════════════ */

const PHOTO = {
  selfie: "/images/hero-moments/selfie.webp",
  hug: "/images/hero-moments/hug.webp",
  dance: "/images/hero-moments/dance.webp",
  toast: "/images/hero-moments/toast.webp",
  cake: "/images/hero-moments/cake.webp",
  laugh: "/images/hero-moments/laugh.webp",
  guys: "/images/hero-moments/guys.webp",
  dinner: "/images/hero-moments/dinner.webp",
  party: "/images/hero-moments/party.webp",
};

function Photo({ src, className, sizes = "200px" }: { src: string; className?: string; sizes?: string }) {
  return (
    <span className={cn("relative block overflow-hidden", className)}>
      <Image src={src} alt="" fill sizes={sizes} className="object-cover" />
    </span>
  );
}

/** Shared loop timing for every scene part (`hw-*` classes). */
const LOOP_CSS = `
  [class*="hw-"] { animation-duration: 9s; animation-iteration-count: infinite;
    animation-fill-mode: both; animation-timing-function: cubic-bezier(.22,.9,.3,1); }
  @media (prefers-reduced-motion: reduce) {
    [class*="hw-"] { animation: none !important; }
    /* Still frames show each scene's end state; hide the in-between parts. */
    .hw-c-caret, .hw-c-cursor, .hw-c-burst, .hw-q-cam, .hw-q-glow, .hw-u-cam,
    .hw-l-heart, .hw-l-n1, .hw-l-slide + .hw-l-slide { display: none; }
    .hw-l-n2 { position: static; }
  }
`;

/* ─── 1. Create ─────────────────────────────────────────────────── */

/**
 * The event card builds itself: cover wipes in, avatar pops, the name types
 * out, date and design chips land, then "Create event" is pressed and
 * confetti bursts with an "Event ready" badge.
 */
function CreateVisual() {
  return (
    <div aria-hidden="true" className="relative flex h-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#2a1658] via-[#1a1130] to-[#120c1d] p-[6%]">
      <style>{`
        ${LOOP_CSS}
        .hw-c-card  { animation-name: hwc-card; }
        .hw-c-cover { animation-name: hwc-cover; }
        .hw-c-avatar{ animation-name: hwc-avatar; }
        .hw-c-type  { animation-name: hwc-type; animation-timing-function: steps(20, end); }
        .hw-c-caret { animation-name: hwc-caret; animation-timing-function: linear; }
        .hw-c-chip1 { animation-name: hwc-chip1; }
        .hw-c-chip2 { animation-name: hwc-chip2; }
        .hw-c-sw    { animation-name: hwc-sw; }
        .hw-c-btn   { animation-name: hwc-btn; }
        .hw-c-burst { animation-name: hwc-burst; }
        .hw-c-ready { animation-name: hwc-ready; }
        .hw-c-cursor{ animation-name: hwc-cursor; animation-timing-function: ease-in-out; }

        @keyframes hwc-card  { 0%{opacity:0;transform:translateY(18px) scale(.96)} 6%,94%{opacity:1;transform:none} 100%{opacity:0;transform:translateY(-8px)} }
        @keyframes hwc-cover { 0%,5%{clip-path:inset(0 100% 0 0);transform:scale(1.15)} 18%{clip-path:inset(0 0 0 0)} 94%{clip-path:inset(0 0 0 0);transform:scale(1)} 100%{clip-path:inset(0 0 0 0);transform:scale(1)} }
        @keyframes hwc-avatar{ 0%,17%{opacity:0;transform:scale(.2) rotate(-30deg)} 23%{opacity:1;transform:scale(1.15)} 27%,100%{opacity:1;transform:none} }
        @keyframes hwc-type  { 0%,26%{clip-path:inset(0 100% 0 0)} 44%,100%{clip-path:inset(0 0 0 0)} }
        @keyframes hwc-caret { 0%,25%{opacity:0;left:0} 26%{opacity:1;left:0} 44%{opacity:1;left:100%} 48%,52%{opacity:0;left:100%} 50%{opacity:1} 56%,100%{opacity:0;left:100%} }
        @keyframes hwc-chip1 { 0%,45%{opacity:0;transform:translateY(10px) scale(.8)} 50%,100%{opacity:1;transform:none} }
        @keyframes hwc-chip2 { 0%,49%{opacity:0;transform:translateY(10px) scale(.8)} 54%,100%{opacity:1;transform:none} }
        @keyframes hwc-sw    { 0%,53%{opacity:0;transform:scale(0)} 57%,100%{opacity:1;transform:none} }
        @keyframes hwc-btn   { 0%,58%{opacity:0;transform:translateY(10px)} 62%{opacity:1;transform:none} 69%{transform:none} 71%{transform:scale(.93)} 74%,100%{opacity:1;transform:none} }
        @keyframes hwc-cursor{ 0%,58%{opacity:0;transform:translate(60px,60px)} 63%{opacity:1} 69%{opacity:1;transform:translate(0,0)} 71%{transform:translate(0,0) scale(.85)} 74%{transform:translate(0,0)} 80%,100%{opacity:0;transform:translate(0,0)} }
        @keyframes hwc-burst { 0%,71%{opacity:0;transform:translate(0,0) scale(.3)} 73%{opacity:1} 86%{opacity:1;transform:translate(var(--bx),var(--by)) scale(1) rotate(var(--br))} 92%,100%{opacity:0;transform:translate(var(--bx),calc(var(--by) + 14px)) rotate(var(--br))} }
        @keyframes hwc-ready { 0%,73%{opacity:0;transform:translate(-50%,10px) scale(.7)} 78%{opacity:1;transform:translate(-50%,0) scale(1.06)} 81%,94%{opacity:1;transform:translate(-50%,0) scale(1)} 100%{opacity:0;transform:translate(-50%,0)} }
      `}</style>

      <div className="absolute -left-10 -top-10 size-40 rounded-full bg-brand-purple/40 blur-3xl" />
      <div className="absolute -bottom-12 -right-8 size-44 rounded-full bg-[var(--highlight)]/15 blur-3xl" />

      <div className="hw-c-card relative w-full max-w-[19rem] lg:max-w-[22rem] overflow-visible rounded-2xl bg-white text-[#1d1330] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.8)]">
        <div className="relative h-[7.5rem] overflow-hidden rounded-t-2xl sm:h-32">
          <span className="hw-c-cover absolute inset-0">
            <Photo src={PHOTO.dance} className="size-full" sizes="320px" />
          </span>
          <span className="absolute right-2.5 top-2.5 rounded-full bg-black/45 px-2 py-0.5 text-[9px] font-semibold text-white backdrop-blur">
            Cover photo
          </span>
        </div>
        <div className="hw-c-avatar absolute left-4 top-[6.3rem] flex size-11 items-center justify-center rounded-full border-[3px] border-white bg-brand-purple text-[11px] font-bold text-white shadow-md sm:top-[6.8rem]">
          A&amp;B
        </div>
        <div className="px-4 pb-4 pt-7">
          <p className="relative inline-block font-heading text-[15px] font-bold leading-tight sm:text-base">
            <span className="hw-c-type inline-block whitespace-nowrap"><EventName /></span>
            <span className="hw-c-caret absolute top-0 h-full w-[2px] bg-brand-purple" />
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="hw-c-chip1 inline-flex items-center gap-1 rounded-full bg-[#f1ecfb] px-2 py-1 text-[10px] font-semibold text-[#4b3a73]">
              <CalendarDays className="size-3" /> Sat, 14 June
            </span>
            <span className="hw-c-chip2 inline-flex items-center gap-1.5 rounded-full bg-[#faf5ec] px-2 py-1 text-[10px] font-semibold text-[#6b5326]">
              Elegant
              <span className="flex -space-x-1">
                {["#FAF5EC", "#C9A86A", "#5C4524"].map((c, i) => (
                  <span
                    key={c}
                    className="hw-c-sw size-2.5 rounded-full border border-white"
                    style={{ backgroundColor: c, animationDelay: `${i * 0.12}s` }}
                  />
                ))}
              </span>
            </span>
          </div>
          <div className="relative mt-3.5">
            <div className="hw-c-btn flex items-center justify-center gap-1.5 rounded-full bg-brand-purple py-2.5 text-[11px] font-bold text-white">
              <Sparkles className="size-3.5" /> Create event
            </div>
            {/* pointer that taps the button */}
            <svg viewBox="0 0 24 24" className="hw-c-cursor absolute left-[58%] top-[55%] size-6 drop-shadow-md">
              <path d="M5 3l14 8-6 1.5L10 19z" fill="#fff" stroke="#1d1330" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            {/* confetti */}
            {[
              ["-70px", "-50px", "-40deg", "#C2F22C"],
              ["-30px", "-70px", "25deg", "#F472B6"],
              ["10px", "-78px", "-15deg", "#642AEE"],
              ["50px", "-62px", "40deg", "#FBBF24"],
              ["80px", "-34px", "-30deg", "#60A5FA"],
              ["-88px", "-18px", "60deg", "#F472B6"],
              ["30px", "-90px", "75deg", "#C2F22C"],
              ["-50px", "-86px", "-70deg", "#FBBF24"],
            ].map(([bx, by, br, c], i) => (
              <span
                key={i}
                className="hw-c-burst absolute left-1/2 top-1/2 h-2 w-1 rounded-[1px]"
                style={{ backgroundColor: c, ["--bx" as string]: bx, ["--by" as string]: by, ["--br" as string]: br }}
              />
            ))}
          </div>
        </div>
        <div className="hw-c-ready absolute -top-4 left-1/2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--highlight)] px-3 py-1.5 text-[11px] font-bold text-[var(--highlight-foreground)] shadow-lg">
          <Check className="size-3.5" strokeWidth={3} /> Event ready
        </div>
      </div>
    </div>
  );
}

/* ─── 2. Share the QR ──────────────────────────────────────────── */

function QrCodeArt({ className }: { className?: string }) {
  const size = 21;
  const isFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (isFinder(x, y)) continue;
      if ((x * 7 + y * 13 + x * y) % 5 < 2) cells.push({ x, y });
    }
  }
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width="7" height="7" fill="currentColor" />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" fill="currentColor" />
    </g>
  );
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className}>
      {finder(0, 0)}
      {finder(size - 7, 0)}
      {finder(0, size - 7)}
      {cells.map((c) => (
        <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width="1" height="1" fill="currentColor" />
      ))}
    </svg>
  );
}

/**
 * A table card with the QR sits on the table; a phone slides in, its camera
 * locks onto the code, then the phone shows the event's welcome screen.
 */
function QrVisual() {
  return (
    <div aria-hidden="true" className="relative h-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#3a2a1a] via-[#22170f] to-[#120c08]">
      <style>{`
        ${LOOP_CSS}
        .hw-q-card  { animation-name: hwq-card; }
        .hw-q-phone { animation-name: hwq-phone; }
        .hw-q-scan  { animation-name: hwq-scan; animation-timing-function: ease-in-out; }
        .hw-q-lock  { animation-name: hwq-lock; }
        .hw-q-cam   { animation-name: hwq-cam; }
        .hw-q-hello { animation-name: hwq-hello; }
        .hw-q-glow  { animation-name: hwq-glow; }
        @keyframes hwq-card  { 0%{opacity:0;transform:rotate(-6deg) translateY(16px)} 7%,95%{opacity:1;transform:rotate(-6deg)} 100%{opacity:0;transform:rotate(-6deg)} }
        @keyframes hwq-phone { 0%,10%{opacity:0;transform:translate(40%,60%) rotate(14deg)} 24%,95%{opacity:1;transform:rotate(8deg)} 100%{opacity:0;transform:rotate(8deg)} }
        @keyframes hwq-cam   { 0%,58%{opacity:1} 62%,100%{opacity:0} }
        @keyframes hwq-scan  { 0%,26%{opacity:0;top:8%} 28%{opacity:1;top:8%} 44%{opacity:1;top:78%} 46%,100%{opacity:0;top:78%} }
        @keyframes hwq-lock  { 0%,44%{opacity:0;transform:scale(1.3)} 48%,58%{opacity:1;transform:scale(1)} 62%,100%{opacity:0;transform:scale(1)} }
        @keyframes hwq-hello { 0%,60%{opacity:0;transform:translateY(12px)} 66%,100%{opacity:1;transform:none} }
        @keyframes hwq-glow  { 0%,44%{opacity:0} 50%{opacity:.9} 70%,100%{opacity:0} }
      `}</style>

      {/* warm fairy lights */}
      <div className="absolute inset-x-0 top-0 flex justify-around px-4 pt-3">
        {Array.from({ length: 9 }).map((_, i) => (
          <span
            key={i}
            className="size-1.5 rounded-full bg-amber-200 shadow-[0_0_10px_3px_rgba(253,230,138,0.6)] motion-safe:animate-pulse"
            style={{ marginTop: `${Math.abs(4 - i) * 3}px`, animationDelay: `${i * 0.3}s` }}
          />
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-[#f3ece0]/15 to-transparent" />

      {/* table card */}
      <div className="hw-q-card absolute left-[9%] top-[20%] w-[46%] rounded-lg border border-[#C9A86A]/70 bg-[#FAF5EC] p-[3.5%] text-center text-[#5C4524] shadow-[0_24px_40px_-18px_rgba(0,0,0,0.8)]">
        <p className="font-display text-[clamp(9px,2.6vw,13px)] font-semibold uppercase leading-tight tracking-wide">
          Share your
          <br />
          moments
        </p>
        <div className="relative mx-auto mt-[8%] w-[72%] rounded bg-white p-[6%]">
          <QrCodeArt className="w-full text-[#2b2014]" />
          <span className="hw-q-glow absolute -inset-1 rounded border-2 border-[var(--highlight)] shadow-[0_0_18px_var(--highlight)]" />
        </div>
        <p className="mt-[8%] text-[clamp(7px,1.8vw,9px)] font-medium opacity-80">No app needed · just scan</p>
      </div>

      {/* phone */}
      <div className="hw-q-phone absolute bottom-[-4%] right-[12%] w-[34%] origin-bottom-right">
        <div className="relative aspect-[9/18] rounded-[1.4rem] border-[5px] border-[#1d1330] bg-[#1d1330] shadow-[0_30px_50px_-20px_rgba(0,0,0,0.9)]">
          <div className="relative size-full overflow-hidden rounded-[1.05rem] bg-[#faf7ff]">
            {/* camera view */}
            <div className="hw-q-cam absolute inset-0 bg-[#2a1f16]">
              <div className="absolute inset-[16%_12%_30%] rounded-md">
                <div className="size-full rounded bg-[#FAF5EC]/90 p-[10%]">
                  <QrCodeArt className="w-full text-[#2b2014]" />
                </div>
                {(["left-0 top-0 border-l-2 border-t-2", "right-0 top-0 border-r-2 border-t-2", "bottom-0 left-0 border-b-2 border-l-2", "bottom-0 right-0 border-b-2 border-r-2"] as const).map((c) => (
                  <span key={c} className={cn("absolute -m-1.5 size-4 rounded-sm border-white", c)} />
                ))}
                <span className="hw-q-scan absolute inset-x-0 h-[3px] rounded-full bg-[var(--highlight)] shadow-[0_0_12px_var(--highlight)]" />
                <span className="hw-q-lock absolute -inset-2 rounded-lg border-[3px] border-[var(--highlight)]" />
              </div>
              <p className="absolute inset-x-0 bottom-[14%] text-center text-[8px] font-semibold text-white/80">Point at the QR code</p>
            </div>
            {/* welcome screen */}
            <div className="hw-q-hello absolute inset-0 flex flex-col">
              <Photo src={PHOTO.hug} className="h-[38%] w-full" sizes="160px" />
              <div className="flex flex-1 flex-col items-center px-2 pt-2 text-center">
                <p className="text-[7px] font-semibold uppercase tracking-wider text-brand-purple">Welcome to</p>
                <p className="mt-0.5 font-heading text-[10px] font-bold leading-tight"><EventName /></p>
                <div className="mt-2 w-full rounded-md border border-[#241a3a]/15 px-1.5 py-1 text-left text-[7px] text-[#241a3a]/50">
                  Your name
                </div>
                <div className="mt-auto mb-[12%] w-full rounded-full bg-brand-purple py-1.5 text-[7px] font-bold text-white">
                  Join the album
                </div>
              </div>
            </div>
          </div>
          <span className="absolute left-1/2 top-1 h-2 w-8 -translate-x-1/2 rounded-full bg-[#1d1330]" />
        </div>
      </div>
    </div>
  );
}

/* ─── 3. Guests upload ─────────────────────────────────────────── */

function PhoneFrame({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative mx-auto aspect-[9/18.5] rounded-[2.4rem] border-[7px] border-[#2a2133] bg-[#2a2133] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)]",
        className
      )}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[1.95rem] bg-[#faf7ff] text-[#241a3a]">
        {children}
      </div>
      <div className="absolute left-1/2 top-2 z-10 h-4 w-20 -translate-x-1/2 rounded-full bg-[#2a2133]" />
    </div>
  );
}

/**
 * Camera snaps (shutter flash), then three photos drop into the upload grid,
 * their progress rings fill to ticks, and a "Sent to the album" toast appears.
 */
function UploadScreen() {
  const tiles = [
    { src: PHOTO.selfie, d: 0 },
    { src: PHOTO.toast, d: 0.25 },
    { src: PHOTO.party, d: 0.5 },
  ];
  return (
    <div className="relative h-full">
      <style>{`
        ${LOOP_CSS}
        .hw-u-cam   { animation-name: hwu-cam; }
        .hw-u-flash { animation-name: hwu-flash; animation-timing-function: ease-out; }
        .hw-u-shot  { animation-name: hwu-shot; }
        .hw-u-grid  { animation-name: hwu-grid; }
        .hw-u-tile  { animation-name: hwu-tile; }
        .hw-u-ring  { animation-name: hwu-ring; animation-timing-function: ease-in-out; }
        .hw-u-tick  { animation-name: hwu-tick; }
        .hw-u-toast { animation-name: hwu-toast; }
        @keyframes hwu-cam   { 0%{opacity:1} 30%{opacity:1} 34%,100%{opacity:0} }
        @keyframes hwu-flash { 0%,17%{opacity:0} 18%{opacity:1} 24%,100%{opacity:0} }
        @keyframes hwu-shot  { 0%,19%{opacity:0;transform:scale(1.6)} 23%{opacity:1;transform:scale(1)} 30%{opacity:1;transform:translate(0,0) scale(1)} 34%,100%{opacity:0;transform:translate(-20%,40%) scale(.4)} }
        @keyframes hwu-grid  { 0%,31%{opacity:0} 34%,100%{opacity:1} }
        @keyframes hwu-tile  { 0%,34%{opacity:0;transform:translateY(-30px) rotate(-8deg) scale(.7)} 40%,100%{opacity:1;transform:none} }
        @keyframes hwu-ring  { 0%,40%{stroke-dashoffset:1} 62%,100%{stroke-dashoffset:0} }
        @keyframes hwu-tick  { 0%,62%{opacity:0;transform:scale(.3)} 66%,100%{opacity:1;transform:none} }
        @keyframes hwu-toast { 0%,70%{opacity:0;transform:translateY(16px) scale(.9)} 75%,94%{opacity:1;transform:none} 100%{opacity:0} }
      `}</style>

      {/* camera */}
      <div className="hw-u-cam absolute inset-0 flex flex-col bg-[#0f0a17] px-3 pb-4 pt-8">
        <div className="relative flex-1 overflow-hidden rounded-2xl">
          <Photo src={PHOTO.selfie} className="size-full" sizes="220px" />
          {(["left-2 top-2 border-l-2 border-t-2", "right-2 top-2 border-r-2 border-t-2", "bottom-2 left-2 border-b-2 border-l-2", "bottom-2 right-2 border-b-2 border-r-2"] as const).map((c) => (
            <span key={c} className={cn("absolute size-5 rounded-sm border-white/80", c)} />
          ))}
          <span className="hw-u-flash absolute inset-0 bg-white" />
          <span className="hw-u-shot absolute bottom-2 left-2 h-14 w-11 overflow-hidden rounded-md border-2 border-white">
            <Photo src={PHOTO.selfie} className="size-full" sizes="60px" />
          </span>
        </div>
        <div className="mt-3 flex items-center justify-center">
          <span className="flex size-12 items-center justify-center rounded-full border-[3px] border-white/80">
            <span className="size-9 rounded-full bg-white" />
          </span>
        </div>
      </div>

      {/* upload grid */}
      <div className="hw-u-grid absolute inset-0 flex flex-col px-3.5 pb-4 pt-8">
        <p className="text-[9px] font-semibold uppercase tracking-wider text-brand-purple"><EventName /></p>
        <p className="mt-0.5 font-heading text-[14px] font-bold">Add photos &amp; videos</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {tiles.map((t, i) => (
            <div
              key={t.src}
              className={cn("hw-u-tile relative overflow-hidden rounded-xl", i === 0 && "col-span-2 aspect-[2/1.1]", i > 0 && "aspect-square")}
              style={{ animationDelay: `${t.d}s` }}
            >
              <Photo src={t.src} className="size-full" sizes="200px" />
              <span className="absolute inset-0 bg-black/15" />
              <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm">
                <svg viewBox="0 0 24 24" className="absolute size-6 -rotate-90">
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    pathLength={1}
                    fill="none"
                    stroke="var(--highlight)"
                    strokeWidth="3"
                    strokeDasharray="1"
                    className="hw-u-ring"
                    style={{ animationDelay: `${t.d}s` }}
                  />
                </svg>
                <Check className="hw-u-tick size-3 text-white" strokeWidth={3.5} style={{ animationDelay: `${t.d}s` }} />
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2.5 rounded-lg border border-[#241a3a]/15 bg-white px-2.5 py-2 text-[10px] text-[#241a3a]/70">
          Best night ever! 🥂
        </div>
        <div className="mt-auto rounded-full bg-brand-purple py-2.5 text-center text-[11px] font-semibold text-white">
          Upload 3 photos
        </div>
      </div>

      {/* toast */}
      <div className="hw-u-toast absolute inset-x-3 bottom-16 flex items-center gap-2 rounded-xl bg-[#1d1330] px-3 py-2.5 text-white shadow-xl">
        <span className="flex size-6 items-center justify-center rounded-full bg-[var(--highlight)] text-[var(--highlight-foreground)]">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
        <span className="text-[10px] font-semibold leading-tight">
          Sent to the album
          <span className="block font-normal text-white/60">3 photos · original quality</span>
        </span>
      </div>
    </div>
  );
}

/* ─── 4. Live slideshow ────────────────────────────────────────── */

const LIVE_SLIDES = [PHOTO.dance, PHOTO.laugh, PHOTO.cake];
const LIVE_FEED = [PHOTO.selfie, PHOTO.toast, PHOTO.party, PHOTO.guys, PHOTO.dinner];

/**
 * A TV on the wall plays the slideshow: big photos cross-fade with a slow
 * zoom, new uploads slide into the side rail, a "just added" toast and
 * floating hearts appear, and the count ticks up.
 */
function LiveVisual() {
  return (
    <div aria-hidden="true" className="relative flex h-full flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#1b1030] to-[#0c0814] p-[5%]">
      <style>{`
        ${LOOP_CSS}
        .hw-l-slide { animation-name: hwl-slide; animation-timing-function: linear; }
        .hw-l-rail  { animation-name: hwl-rail; }
        .hw-l-new   { animation-name: hwl-new; }
        .hw-l-toast { animation-name: hwl-toast; }
        .hw-l-heart { animation-name: hwl-heart; animation-timing-function: ease-out; }
        .hw-l-n1    { animation-name: hwl-n1; animation-timing-function: steps(1, end); }
        .hw-l-n2    { animation-name: hwl-n2; animation-timing-function: steps(1, end); }
        @keyframes hwl-slide { 0%{opacity:0;transform:scale(1.02)} 4%{opacity:1} 30%{opacity:1} 36%{opacity:0;transform:scale(1.12)} 100%{opacity:0;transform:scale(1.12)} }
        @keyframes hwl-rail  { 0%,40%{transform:translateY(0)} 48%,100%{transform:translateY(var(--step))} }
        @keyframes hwl-new   { 0%,40%{opacity:0;transform:scale(.6)} 48%,100%{opacity:1;transform:none} }
        @keyframes hwl-toast { 0%,42%{opacity:0;transform:translateX(-20px)} 48%,88%{opacity:1;transform:none} 94%,100%{opacity:0} }
        @keyframes hwl-heart { 0%,46%{opacity:0;transform:translateY(0) scale(.4)} 52%{opacity:1;transform:translateY(-14px) scale(1.1)} 70%,100%{opacity:0;transform:translateY(-70px) scale(.8)} }
        @keyframes hwl-n1    { 0%,44%{opacity:1} 45%,100%{opacity:0} }
        @keyframes hwl-n2    { 0%,44%{opacity:0} 45%,100%{opacity:1} }
      `}</style>

      <div className="absolute left-1/2 top-[8%] size-64 -translate-x-1/2 rounded-full bg-brand-purple/35 blur-3xl" />

      {/* TV */}
      <div className="relative w-full rounded-xl border-[6px] border-[#0a0610] bg-[#0a0610] shadow-[0_30px_60px_-20px_rgba(100,42,238,0.55)]">
        <div className="relative grid aspect-[16/10] grid-cols-[1fr_24%] gap-1.5 overflow-hidden rounded-md bg-[#140d20] p-1.5">
          {/* big slide */}
          <div className="relative overflow-hidden rounded">
            {LIVE_SLIDES.map((src, i) => (
              <span key={src} className="hw-l-slide absolute inset-0" style={{ animationDelay: `${i * 3}s` }}>
                <Photo src={src} className="size-full" sizes="360px" />
              </span>
            ))}
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full rounded-full bg-red-500 opacity-75 motion-safe:animate-ping" />
                <span className="relative size-1.5 rounded-full bg-red-500" />
              </span>
              Live
            </span>
            <span className="absolute bottom-2 right-2 rounded-md bg-white p-1 text-[6px] font-bold leading-none text-[#1d1330] shadow">
              <QrCodeArt className="size-7 text-[#1d1330]" />
            </span>
          </div>
          {/* rail: a new upload pushes the column down */}
          <div className="relative overflow-hidden rounded" style={{ ["--step" as string]: "calc(33.333% + 2px)" }}>
            <div className="hw-l-rail absolute inset-x-0 -top-[calc(33.333%+2px)] flex h-[133.333%] flex-col gap-1.5">
              <span className="hw-l-new relative flex-1 overflow-hidden rounded ring-2 ring-[var(--highlight)]">
                <Photo src={LIVE_FEED[0]} className="size-full" sizes="90px" />
              </span>
              {LIVE_FEED.slice(1, 4).map((src) => (
                <span key={src} className="relative flex-1 overflow-hidden rounded">
                  <Photo src={src} className="size-full" sizes="90px" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* TV stand */}
      <div className="h-3 w-24 rounded-b-lg bg-[#0a0610]" />

      {/* toast */}
      <div className="hw-l-toast absolute bottom-[9%] left-[7%] flex items-center gap-2 rounded-2xl border border-white/15 bg-[#16111d]/90 py-1.5 pl-1.5 pr-3 text-white shadow-xl backdrop-blur">
        <Photo src={LIVE_FEED[0]} className="size-8 rounded-full" sizes="40px" />
        <span className="text-[10px] font-semibold leading-tight">
          Maya just added a photo
          <span className="block font-normal text-white/60">
            <span className="relative inline-block">
              <span className="hw-l-n1">127</span>
              <span className="hw-l-n2 absolute left-0 top-0">128</span>
            </span>{" "}
            photos on the wall
          </span>
        </span>
      </div>
      {[0, 1, 2, 3].map((h) => (
        <Heart
          key={h}
          className="hw-l-heart absolute size-4 fill-[#F472B6] text-[#F472B6]"
          style={{ left: `${30 + h * 6}%`, bottom: "16%", animationDelay: `${h * 0.18}s` }}
        />
      ))}
    </div>
  );
}

/* ─── Steps ─── */

type Step = {
  title: string;
  description: string;
  icon: LucideIcon;
  badge: string;
  /** "card" visuals fill the stage; "phone" visuals are screens drawn inside a phone frame */
  frame: "card" | "phone";
  visual: ReactNode;
  button?: { text: string; href: string };
};

const steps: Step[] = [
  {
    title: "Create your event",
    description: "Name it, add a cover, and pick a design. Your album page is ready in under two minutes.",
    icon: Sparkles,
    badge: "Under 2 minutes",
    frame: "card",
    visual: <CreateVisual />,
  },
  {
    title: "Share the QR code",
    description:
      "Put it on table cards, invitations, or a screen. Guests scan it with their camera: no app, no sign-up.",
    icon: QrCode,
    badge: "No app needed",
    frame: "card",
    visual: <QrVisual />,
  },
  {
    title: "Guests snap and upload",
    description:
      "They take a photo right in the browser or pick from their gallery. Photos and videos upload in original quality.",
    icon: Camera,
    badge: "Photos & videos",
    frame: "phone",
    visual: <UploadScreen />,
  },
  {
    title: "Watch it go live",
    description:
      "Every upload appears on your live slideshow the moment it's sent. Put it on a screen and watch the room light up.",
    icon: MonitorPlay,
    badge: "Real-time",
    frame: "card",
    visual: <LiveVisual />,
    button: { text: "Create your event", href: "/login" },
  },
];

const glass =
  "rounded-3xl border border-white/10 bg-black/40 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_20px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl";

/** Visual for the pinned desktop stage: fills the square stage. */
function StageVisual({ step }: { step: Step }) {
  return step.frame === "phone" ? (
    <div className="flex h-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#2a1658] via-[#1a1130] to-[#120c1d] py-3">
      <PhoneFrame className="h-full">{step.visual}</PhoneFrame>
    </div>
  ) : (
    <div className="h-full">{step.visual}</div>
  );
}

/** Visual for mobile: sits above each step's text. */
function InlineVisual({ step }: { step: Step }) {
  return (
    <div className={cn(glass, "mb-6 p-2.5 sm:p-3 lg:hidden")}>
      {step.frame === "phone" ? (
        <div className="flex justify-center rounded-2xl bg-gradient-to-br from-[#2a1658] via-[#1a1130] to-[#120c1d] py-4">
          <PhoneFrame className="w-[210px]">{step.visual}</PhoneFrame>
        </div>
      ) : (
        <div className="aspect-square">{step.visual}</div>
      )}
    </div>
  );
}

type LandingHowItWorksProps = {
  /** Sample event name shown in the scenes. */
  eventName?: string;
  heading?: ReactNode;
  subtext?: string;
};

export function LandingHowItWorks({
  eventName = "Anna & Ben's Wedding",
  heading = (
    <>
      Hassle-free for you <span className="text-[var(--highlight)]">and your guests.</span>
    </>
  ),
  subtext = "Four quick steps from your first click to a full album. Guests just scan and upload.",
}: LandingHowItWorksProps = {}) {
  const [active, setActive] = useState(0);
  const stepRefs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number((entry.target as HTMLElement).dataset.index);
          if (!Number.isNaN(index)) setActive(index);
        }
      },
      // A step becomes active when it crosses the middle of the viewport.
      { rootMargin: "-45% 0px -45% 0px" }
    );

    stepRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  function goTo(index: number) {
    stepRefs.current[index]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const current = steps[active];
  const railFill = steps.length > 1 ? (active / (steps.length - 1)) * 100 : 100;

  return (
    <EventNameContext.Provider value={eventName}>
    <section id="how-it-works" aria-labelledby="how-it-works-title" className="px-4 py-16 sm:px-7 sm:py-24">
      <div className="relative mx-auto max-w-7xl">
        <style>{`
          .hiw-stage-in { animation: hiw-in .55s cubic-bezier(.22,.9,.3,1) both; }
          @keyframes hiw-in { from { opacity: 0; transform: translateY(14px) scale(.96); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
          .hiw-text-in { animation: hiw-text .5s cubic-bezier(.22,.9,.3,1) both; }
          @keyframes hiw-text { from { opacity: .35; transform: translateX(-6px); } to { opacity: 1; transform: none; } }
          @media (prefers-reduced-motion: reduce) { .hiw-stage-in, .hiw-text-in { animation: none; } }
        `}</style>

        {/* coloured light behind the glass so the blur has something to catch */}
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-1/3 size-96 rounded-full bg-brand-purple/25 blur-[100px]" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 bottom-0 size-96 rounded-full bg-[var(--highlight)]/[0.07] blur-[100px]" />

        <div data-reveal className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4">
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--highlight)]/30 bg-[var(--highlight)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--highlight)]">
              <span className="size-1.5 rounded-full bg-[var(--highlight)]" />
              How it works
            </p>
            <h2
              id="how-it-works-title"
              className="max-w-[16ch] text-4xl font-bold leading-[1.04] tracking-[-0.02em] sm:text-5xl lg:text-6xl"
            >
              {heading}
            </h2>
          </div>
          <p className="max-w-xs text-sm leading-6 text-white/75 sm:pb-1 sm:text-base sm:leading-7">
            {subtext}
          </p>
        </div>

        <div className="relative mt-12 grid gap-10 md:mt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          {/* Pinned stage (desktop only) */}
          <div className="hidden lg:block">
            <div className="sticky top-24 flex h-[calc(100vh-8rem)] items-center justify-center">
              <div className="flex w-fit flex-col gap-5">
                <div className={cn(glass, "relative aspect-square h-[min(34rem,calc(100vh-14rem))] p-3")}>
                  {/* key = restart the 9s loop from the beginning on every step change */}
                  <div key={active} className="hiw-stage-in h-full">
                    <StageVisual step={current} />
                  </div>
                  <span className="absolute -top-3 left-6 inline-flex items-center gap-1.5 rounded-full bg-[var(--highlight)] px-3 py-1 text-xs font-bold text-[var(--highlight-foreground)] shadow-lg">
                    Step {active + 1} of {steps.length}
                  </span>
                </div>

                <div role="group" aria-label="Progress" className="flex items-center gap-2">
                  {steps.map((step, i) => (
                    <button
                      key={step.title}
                      type="button"
                      aria-label={`Go to step ${i + 1}: ${step.title}`}
                      aria-current={i === active ? "step" : undefined}
                      onClick={() => goTo(i)}
                      className="group relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/15 hover:bg-white/25"
                    >
                      <span
                        className={cn(
                          "absolute inset-y-0 left-0 rounded-full bg-[var(--highlight)] transition-[width] duration-500 motion-reduce:transition-none",
                          i <= active ? "w-full" : "w-0"
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Steps, with a rail that fills as you scroll (desktop) */}
          <div className="relative">
            <div aria-hidden="true" className="absolute bottom-[35vh] left-[1.375rem] top-[35vh] hidden w-0.5 rounded-full bg-white/10 lg:block">
              <div
                className="w-full rounded-full bg-gradient-to-b from-[var(--highlight)] to-brand-purple transition-[height] duration-700 ease-out motion-reduce:transition-none"
                style={{ height: `${railFill}%` }}
              />
            </div>

            <ol className="space-y-14 lg:space-y-0">
              {steps.map((step, index) => {
                const Icon = step.icon;
                const isActive = index === active;
                const isDone = index < active;
                return (
                  <li
                    key={step.title}
                    data-index={index}
                    ref={(el) => {
                      stepRefs.current[index] = el;
                    }}
                    className="flex flex-col justify-center lg:min-h-[70vh]"
                  >
                    <InlineVisual step={step} />

                    <div
                      key={isActive ? "on" : "off"}
                      className={cn(
                        "relative px-1 transition-opacity duration-500 motion-reduce:transition-none lg:pl-16",
                        isActive ? "lg:opacity-100 hiw-text-in" : "lg:opacity-40"
                      )}
                    >
                      {/* step marker on the rail */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute left-0 top-0 hidden size-11 items-center justify-center rounded-full border-2 text-base font-bold transition-all duration-500 motion-reduce:transition-none lg:flex",
                          isActive
                            ? "scale-110 border-[var(--highlight)] bg-[var(--highlight)] text-[var(--highlight-foreground)] shadow-[0_0_0_6px_color-mix(in_oklab,var(--highlight)_18%,transparent),0_0_30px_color-mix(in_oklab,var(--highlight)_45%,transparent)]"
                            : isDone
                              ? "border-[var(--highlight)] bg-[#120c1d] text-[var(--highlight)]"
                              : "border-white/20 bg-[#120c1d] text-white/50"
                        )}
                      >
                        {isDone ? <Check className="size-5" strokeWidth={3} /> : index + 1}
                      </span>

                      <div className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--highlight)]/12 text-[var(--highlight)] lg:hidden">
                          <Icon className="size-[18px]" />
                        </span>
                        <span className="font-heading text-sm font-bold text-white/45 lg:hidden">0{index + 1}</span>
                        <span className="hidden items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-white/75 lg:inline-flex">
                          <Icon className="size-3.5 text-[var(--highlight)]" />
                          {step.badge}
                        </span>
                      </div>
                      <h3 className="mt-3 text-2xl font-bold tracking-[-0.02em] lg:mt-4 lg:text-4xl">{step.title}</h3>
                      <p className="mt-3 max-w-[42ch] text-sm leading-6 text-white/70 lg:text-lg lg:leading-8">
                        {step.description}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-white/75 lg:hidden">
                        <Check className="size-3.5 text-[var(--highlight)]" strokeWidth={3} />
                        {step.badge}
                      </span>
                      {step.button && (
                        <div>
                          <a
                            href={step.button.href}
                            className="btn-shine group relative mt-7 inline-flex items-center gap-2 overflow-hidden rounded-full bg-[var(--highlight)] px-6 py-3 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
                          >
                            {step.button.text}
                            <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
    </EventNameContext.Provider>
  );
}
