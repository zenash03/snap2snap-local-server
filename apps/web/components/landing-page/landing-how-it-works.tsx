"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/* ════════════════════════════════════════════════════════════════
   Replaces: components/landing-page/landing-how-it-works.tsx

   One progression, five steps:
   1 Create → 2 Share QR → 3 Guests upload → 4 You approve → 5 Live

   - Desktop (lg+): one stage stays pinned on the left and swaps to
     the visual of whichever step is in the middle of the screen.
   - Mobile: no sticky. Each step carries its own visual above the text.
   ════════════════════════════════════════════════════════════════ */

/**
 * Create demo (9s loop, same clock as the other visuals):
 * cover drops in, avatar pops, title and date "type" out, button appears and gets pressed.
 */
function CreateVisual() {
  return (
    <div aria-hidden="true" className="flex h-full flex-col overflow-hidden rounded-xl bg-white/[0.07]">
      <style>{`
        .cv-cover, .cv-avatar, .cv-title, .cv-date, .cv-button {
          animation-duration: 9s; animation-iteration-count: infinite;
          animation-fill-mode: both; animation-timing-function: cubic-bezier(.22,.9,.3,1);
        }
        .cv-cover  { animation-name: cv-cover; background: linear-gradient(135deg, color-mix(in srgb, var(--highlight, #fff) 70%, white), color-mix(in srgb, var(--highlight, #fff) 25%, transparent)); }
        .cv-avatar { animation-name: cv-avatar; }
        .cv-title  { animation-name: cv-title; transform-origin: left center; }
        .cv-date   { animation-name: cv-date;  transform-origin: left center; }
        .cv-button { animation-name: cv-button; }

        @keyframes cv-cover  { 0%,5%{opacity:1;clip-path:inset(0 0 100% 0)} 17%,93%{opacity:1;clip-path:inset(0 0 0 0)} 100%{opacity:0;clip-path:inset(0 0 0 0)} }
        @keyframes cv-avatar { 0%,15%{opacity:0;transform:scale(.3)} 21%{opacity:1;transform:scale(1.14)} 26%,93%{opacity:1;transform:scale(1)} 100%{opacity:0;transform:scale(1)} }
        @keyframes cv-title  { 0%,27%{opacity:1;transform:scaleX(0)} 39%,93%{opacity:1;transform:scaleX(1)} 100%{opacity:0;transform:scaleX(1)} }
        @keyframes cv-date   { 0%,39%{opacity:1;transform:scaleX(0)} 47%,93%{opacity:1;transform:scaleX(1)} 100%{opacity:0;transform:scaleX(1)} }
        @keyframes cv-button {
          0%,50%{opacity:0;transform:translateY(10px) scale(1);box-shadow:0 0 0 0 transparent}
          57%{opacity:1;transform:translateY(0) scale(1)}
          66%{transform:scale(1);box-shadow:0 0 0 0 var(--highlight,#fff)}
          69%{transform:scale(.95)}
          73%{transform:scale(1)}
          82%,93%{opacity:1;transform:scale(1);box-shadow:0 0 0 10px transparent}
          100%{opacity:0;transform:scale(1);box-shadow:0 0 0 0 transparent}
        }

        @media (prefers-reduced-motion: reduce) {
          .cv-cover, .cv-avatar, .cv-title, .cv-date, .cv-button { animation: none; }
        }
      `}</style>

      <div className="relative h-[46%] bg-white/10">
        <span className="cv-cover absolute inset-0" />
        <div className="cv-avatar absolute -bottom-5 left-4 size-11 rounded-full border-2 border-white/80 bg-white" />
      </div>
      <div className="flex flex-1 flex-col justify-end gap-2 px-4 pb-4 pt-7">
        <span className="cv-title h-2.5 w-3/4 rounded-full bg-white/70" />
        <span className="cv-date h-2 w-1/3 rounded-full bg-white/25" />
        <span className="cv-button mt-2 h-8 rounded-full bg-white" />
      </div>
    </div>
  );
}

/**
 * QR demo (9s loop): the viewfinder closes in on the code, a scan line sweeps down,
 * the frame locks to the highlight color and "Event page opened" appears.
 */
function QrVisual() {
  // Decorative pseudo-QR: three finder squares + deterministic modules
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

  const Finder = ({ x, y }: { x: number; y: number }) => (
    <g>
      <rect x={x} y={y} width="7" height="7" fill="currentColor" />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" fill="currentColor" />
    </g>
  );

  return (
    <div aria-hidden="true" className="relative flex h-full items-center justify-center rounded-xl bg-white/[0.07] p-5 pb-11">
      <style>{`
        .qv-frame, .qv-scan, .qv-chip {
          animation-duration: 9s; animation-iteration-count: infinite;
          animation-fill-mode: both; animation-timing-function: cubic-bezier(.22,.9,.3,1);
        }
        .qv-frame { animation-name: qv-frame; }
        .qv-scan  { animation-name: qv-scan; animation-timing-function: ease-in-out;
                    background: linear-gradient(to bottom, transparent 70%, color-mix(in srgb, var(--highlight, #fff) 30%, transparent) 96%, var(--highlight, #fff) 100%); }
        .qv-chip  { animation-name: qv-chip; }

        @keyframes qv-frame {
          0%,4%{opacity:0;transform:scale(1.4);color:rgba(255,255,255,.9)}
          15%{opacity:1;transform:scale(1);color:rgba(255,255,255,.9)}
          50%{color:rgba(255,255,255,.9)}
          54%{transform:scale(1.05)}
          58%,93%{opacity:1;transform:scale(1);color:var(--highlight,#fff)}
          100%{opacity:0;transform:scale(1);color:var(--highlight,#fff)}
        }
        @keyframes qv-scan {
          0%,18%{opacity:0;transform:translateY(-100%)}
          20%{opacity:1;transform:translateY(-100%)}
          44%{opacity:1;transform:translateY(0)}
          47%,100%{opacity:0;transform:translateY(0)}
        }
        @keyframes qv-chip {
          0%,52%{opacity:0;transform:translateY(8px)}
          59%,93%{opacity:1;transform:translateY(0)}
          100%{opacity:0;transform:translateY(0)}
        }

        @media (prefers-reduced-motion: reduce) {
          .qv-frame, .qv-scan, .qv-chip { animation: none; }
          .qv-frame { color: var(--highlight, #fff); }
          .qv-scan { display: none; }
        }
      `}</style>

      <div className="relative w-3/5 max-w-[150px]">
        <div className="relative overflow-hidden rounded-xl bg-white p-3 shadow-lg shadow-black/30">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full text-brand-ink">
            <Finder x={0} y={0} />
            <Finder x={size - 7} y={0} />
            <Finder x={0} y={size - 7} />
            {cells.map((c) => (
              <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width="1" height="1" fill="currentColor" />
            ))}
          </svg>
          <span className="qv-scan pointer-events-none absolute inset-0" />
        </div>

        {/* viewfinder corners */}
        <div className="qv-frame pointer-events-none absolute -inset-2.5 text-white/90">
          <span className="absolute left-0 top-0 size-4 rounded-tl-lg border-l-2 border-t-2 border-current" />
          <span className="absolute right-0 top-0 size-4 rounded-tr-lg border-r-2 border-t-2 border-current" />
          <span className="absolute bottom-0 left-0 size-4 rounded-bl-lg border-b-2 border-l-2 border-current" />
          <span className="absolute bottom-0 right-0 size-4 rounded-br-lg border-b-2 border-r-2 border-current" />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
        <span className="qv-chip flex items-center gap-1.5 rounded-full bg-black/55 py-1 pl-1.5 pr-3 text-[11px] font-medium text-white backdrop-blur-sm">
          <svg viewBox="0 0 16 16" className="size-3.5 text-[var(--highlight,#fff)]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="8" cy="8" r="6.5" />
            <path d="M5.2 8.3l2 2 3.6-4" />
          </svg>
          Event page opened
        </span>
      </div>
    </div>
  );
}

/**
 * Live slideshow demo.
 * One 9s loop: three guest photos arrive one after another. Each arrival
 * pops into a thumbnail slot, takes over the big "stage" with the guest's name,
 * and rolls the photo counter up. Everything resets together at the end.
 */
function Shot({
  className,
  x = 50,
  duo = false,
}: {
  className?: string;
  x?: number;
  duo?: boolean;
}) {
  // Abstract "photo of people": soft background + head and shoulders
  return (
    <div className={cn("relative overflow-hidden", className)}>
      <span
        className="absolute -bottom-[38%] h-[72%] w-[58%] -translate-x-1/2 rounded-full bg-white/30"
        style={{ left: `${x}%` }}
      />
      <span
        className="absolute bottom-[30%] aspect-square w-[24%] -translate-x-1/2 rounded-full bg-white/45"
        style={{ left: `${x}%` }}
      />
      {duo && (
        <>
          <span
            className="absolute -bottom-[34%] h-[56%] w-[42%] -translate-x-1/2 rounded-full bg-white/20"
            style={{ left: `${Math.min(x + 30, 88)}%` }}
          />
          <span
            className="absolute bottom-[24%] aspect-square w-[17%] -translate-x-1/2 rounded-full bg-white/30"
            style={{ left: `${Math.min(x + 30, 88)}%` }}
          />
        </>
      )}
    </div>
  );
}

const STAGE_SHOTS = [
  { cls: "lv-st-a", name: "Dewi", x: 36, angle: "135deg" },
  { cls: "lv-st-b", name: "Arga", x: 62, angle: "220deg" },
  { cls: "lv-st-c", name: "Mira", x: 44, angle: "320deg" },
] as const;

function LiveVisual() {
  const counts = [24, 25, 26, 27];

  return (
    <div aria-hidden="true" className="lv flex h-full flex-col gap-2 rounded-xl bg-white/[0.07] p-3">
      <style>{`
        .lv-fresh { background: linear-gradient(var(--a, 135deg), color-mix(in srgb, var(--highlight, #fff) 85%, white), color-mix(in srgb, var(--highlight, #fff) 35%, transparent)); }
        .lv-base  { background: linear-gradient(135deg, rgba(255,255,255,.26), rgba(255,255,255,.06)); }

        .lv-pop-a, .lv-pop-b, .lv-pop-c, .lv-st-a, .lv-st-b, .lv-st-c, .lv-count {
          animation-duration: 9s; animation-iteration-count: infinite;
          animation-fill-mode: both; animation-timing-function: cubic-bezier(.22,.9,.3,1);
        }
        .lv-pop-a { animation-name: lv-pop-a; } .lv-pop-b { animation-name: lv-pop-b; } .lv-pop-c { animation-name: lv-pop-c; }
        .lv-st-a  { animation-name: lv-st-a; }  .lv-st-b  { animation-name: lv-st-b; }  .lv-st-c  { animation-name: lv-st-c; }
        .lv-count { animation-name: lv-count; animation-timing-function: ease-in-out; }

        @keyframes lv-pop-a { 0%,10%{opacity:0;transform:scale(.5);box-shadow:0 0 0 0 transparent} 14%{opacity:1;transform:scale(1.08);box-shadow:0 0 0 3px var(--highlight,#fff)} 19%{transform:scale(1)} 27%,93%{opacity:1;transform:scale(1);box-shadow:0 0 0 0 transparent} 100%{opacity:0;transform:scale(.92)} }
        @keyframes lv-pop-b { 0%,38%{opacity:0;transform:scale(.5);box-shadow:0 0 0 0 transparent} 42%{opacity:1;transform:scale(1.08);box-shadow:0 0 0 3px var(--highlight,#fff)} 47%{transform:scale(1)} 55%,93%{opacity:1;transform:scale(1);box-shadow:0 0 0 0 transparent} 100%{opacity:0;transform:scale(.92)} }
        @keyframes lv-pop-c { 0%,66%{opacity:0;transform:scale(.5);box-shadow:0 0 0 0 transparent} 70%{opacity:1;transform:scale(1.08);box-shadow:0 0 0 3px var(--highlight,#fff)} 75%{transform:scale(1)} 83%,93%{opacity:1;transform:scale(1);box-shadow:0 0 0 0 transparent} 100%{opacity:0;transform:scale(.92)} }

        @keyframes lv-st-a { 0%,11%{opacity:0;transform:scale(1.07)} 17%,93%{opacity:1;transform:scale(1)} 100%{opacity:0;transform:scale(1)} }
        @keyframes lv-st-b { 0%,39%{opacity:0;transform:scale(1.07)} 45%,93%{opacity:1;transform:scale(1)} 100%{opacity:0;transform:scale(1)} }
        @keyframes lv-st-c { 0%,67%{opacity:0;transform:scale(1.07)} 73%,93%{opacity:1;transform:scale(1)} 100%{opacity:0;transform:scale(1)} }

        @keyframes lv-count {
          0%,12%{transform:translateY(0)} 16%,40%{transform:translateY(-1.25rem)}
          44%,68%{transform:translateY(-2.5rem)} 72%,93%{transform:translateY(-3.75rem)}
          93.1%,100%{transform:translateY(0)}
        }

        @media (prefers-reduced-motion: reduce) {
          .lv-pop-a, .lv-pop-b, .lv-pop-c, .lv-st-a, .lv-st-b, .lv-st-c, .lv-count { animation: none; }
          .lv-count { transform: translateY(-3.75rem); }
        }
      `}</style>

      {/* status bar of the "screen" */}
      <div className="flex items-center justify-between px-1 text-[11px] font-medium text-white/80">
        <span className="flex items-center gap-1.5">
          <span className="relative flex size-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--highlight,#fff)] opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2 rounded-full bg-[var(--highlight,#fff)]" />
          </span>
          Live
        </span>
        <span className="flex items-center gap-1">
          <span className="h-5 overflow-hidden">
            <span className="lv-count flex flex-col tabular-nums text-white">
              {counts.map((n) => (
                <span key={n} className="flex h-5 items-center justify-end leading-5">
                  {n}
                </span>
              ))}
            </span>
          </span>
          photos
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-3 gap-1.5">
        {/* stage: the newest photo takes over the big tile */}
        <div className="relative col-span-2 row-span-2 overflow-hidden rounded-lg bg-white/[0.06]">
          <Shot className="lv-base absolute inset-0" x={40} duo />
          {STAGE_SHOTS.map((s) => (
            <div
              key={s.cls}
              className={cn("absolute inset-0", s.cls)}
              style={{ ["--a" as string]: s.angle }}
            >
              <Shot
                className="lv-fresh absolute inset-0"
                x={s.x}
                duo={s.name !== "Arga"}
              />
              <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-black/55 py-1 pl-1.5 pr-2.5 text-[10px] font-medium text-white backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-[var(--highlight,#fff)]" />
                {s.name} · just now
              </span>
            </div>
          ))}
        </div>

        {/* thumbnails: two already there, three arrive */}
        <Shot className="lv-base rounded-md" x={55} />
        <div className="relative rounded-md bg-white/[0.06]">
          <Shot className="lv-fresh lv-pop-a absolute inset-0 rounded-md" x={36} duo />
        </div>
        <div className="relative rounded-md bg-white/[0.06]">
          <Shot className="lv-fresh lv-pop-b absolute inset-0 rounded-md" x={62} />
        </div>
        <div className="relative rounded-md bg-white/[0.06]">
          <Shot className="lv-fresh lv-pop-c absolute inset-0 rounded-md" x={44} duo />
        </div>
        <Shot className="lv-base rounded-md" x={42} duo />
      </div>
    </div>
  );
}

/* ─── Phone frame + guest-side screens ─── */

const tileGradients = [
  "from-[#f6b3c8] to-[#c9a7ff]",
  "from-[#ffd9a8] to-[#f59ab0]",
  "from-[#a8d8ff] to-[#b9a4ff]",
  "from-[#b7f0d0] to-[#8cc7ff]",
];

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
 * Animated upload + snap flow (10s loop):
 * 0–4 s  — "Snap" screen: camera viewfinder, shutter fires, preview appears
 * 4–7 s  — "Upload" screen: progress bars fill up, button tapped
 * 7–10 s — "My uploads" status screen slides in, photos show "In gallery"
 */
function UploadScreen() {
  return (
    <div className="relative h-full overflow-hidden">
      <style>{`
        /* ── shared timing ── */
        .us-snap, .us-upload, .us-status {
          position: absolute; inset: 0;
          animation-duration: 10s; animation-iteration-count: infinite;
          animation-fill-mode: both;
        }

        /* snap screen: visible 0–4.5 s */
        .us-snap {
          animation-name: us-snap-fade;
          animation-timing-function: ease-in-out;
        }
        @keyframes us-snap-fade {
          0%    { opacity: 1; transform: translateX(0); }
          40%   { opacity: 1; transform: translateX(0); }
          45%   { opacity: 0; transform: translateX(-18px); }
          100%  { opacity: 0; transform: translateX(-18px); }
        }

        /* upload screen: slides in at 4.5 s, out at 7.5 s */
        .us-upload {
          animation-name: us-upload-slide;
          animation-timing-function: cubic-bezier(.22,.9,.3,1);
        }
        @keyframes us-upload-slide {
          0%,43%  { opacity: 0; transform: translateX(22px); }
          50%     { opacity: 1; transform: translateX(0); }
          70%     { opacity: 1; transform: translateX(0); }
          76%     { opacity: 0; transform: translateX(-22px); }
          100%    { opacity: 0; transform: translateX(-22px); }
        }

        /* status screen: slides in at 7.5 s */
        .us-status {
          animation-name: us-status-slide;
          animation-timing-function: cubic-bezier(.22,.9,.3,1);
        }
        @keyframes us-status-slide {
          0%,74%  { opacity: 0; transform: translateX(22px); }
          80%,93% { opacity: 1; transform: translateX(0); }
          100%    { opacity: 0; transform: translateX(0); }
        }

        /* progress bar A: 0→100% over 0.8 s starting at 50% of loop */
        .us-bar-a {
          animation: us-bar-a 10s infinite both;
        }
        @keyframes us-bar-a {
          0%,50%  { width: 0%; }
          58%     { width: 100%; }
          100%    { width: 100%; }
        }

        /* progress bar B: 0→72% over 1.2 s, starting slightly after A */
        .us-bar-b {
          animation: us-bar-b 10s infinite both;
        }
        @keyframes us-bar-b {
          0%,52%  { width: 0%; }
          64%     { width: 72%; }
          100%    { width: 72%; }
        }

        /* upload button: pulse-press at 65% */
        .us-btn {
          animation: us-btn 10s infinite both;
        }
        @keyframes us-btn {
          0%,64%  { transform: scale(1); box-shadow: 0 0 0 0 rgba(100,42,238,0); }
          66%     { transform: scale(.95); }
          69%     { transform: scale(1); box-shadow: 0 0 0 8px rgba(100,42,238,0); }
          100%    { transform: scale(1); }
        }

        /* shutter flash */
        .us-flash {
          animation: us-flash 10s infinite both;
        }
        @keyframes us-flash {
          0%,28%  { opacity: 0; }
          30%     { opacity: 0.85; }
          34%     { opacity: 0; }
          100%    { opacity: 0; }
        }

        /* preview tile pops in after shutter */
        .us-preview {
          animation: us-preview 10s infinite both cubic-bezier(.22,.9,.3,1);
        }
        @keyframes us-preview {
          0%,30%  { opacity: 0; transform: scale(.55); }
          36%,43% { opacity: 1; transform: scale(1); }
          44%     { opacity: 0; transform: scale(1); }
          100%    { opacity: 0; transform: scale(1); }
        }

        /* status chips: stagger in */
        .us-chip-a { animation: us-chip-a 10s infinite both cubic-bezier(.22,.9,.3,1); }
        .us-chip-b { animation: us-chip-b 10s infinite both cubic-bezier(.22,.9,.3,1); }
        .us-chip-c { animation: us-chip-c 10s infinite both cubic-bezier(.22,.9,.3,1); }
        .us-chip-d { animation: us-chip-d 10s infinite both cubic-bezier(.22,.9,.3,1); }
        @keyframes us-chip-a { 0%,78%{opacity:0;transform:translateY(6px)} 82%,93%{opacity:1;transform:translateY(0)} 100%{opacity:0} }
        @keyframes us-chip-b { 0%,80%{opacity:0;transform:translateY(6px)} 84%,93%{opacity:1;transform:translateY(0)} 100%{opacity:0} }
        @keyframes us-chip-c { 0%,82%{opacity:0;transform:translateY(6px)} 86%,93%{opacity:1;transform:translateY(0)} 100%{opacity:0} }
        @keyframes us-chip-d { 0%,84%{opacity:0;transform:translateY(6px)} 88%,93%{opacity:1;transform:translateY(0)} 100%{opacity:0} }

        @media (prefers-reduced-motion: reduce) {
          .us-snap, .us-upload, .us-status,
          .us-bar-a, .us-bar-b, .us-btn,
          .us-flash, .us-preview,
          .us-chip-a, .us-chip-b, .us-chip-c, .us-chip-d { animation: none; }
          .us-snap   { opacity: 0; }
          .us-upload { opacity: 0; }
          .us-status { opacity: 1; transform: translateX(0); }
          .us-bar-a  { width: 100%; }
          .us-bar-b  { width: 72%; }
          .us-chip-a,.us-chip-b,.us-chip-c,.us-chip-d { opacity: 1; transform: none; }
        }
      `}</style>

      {/* ── Screen 1: Snap / Camera ── */}
      <div className="us-snap flex h-full flex-col px-4 pb-5 pt-9">
        <p className="text-[13px] font-semibold">Snap a photo</p>
        {/* viewfinder */}
        <div className="relative mt-3 flex-1 overflow-hidden rounded-2xl bg-[#1a1030]">
          {/* abstract scene silhouette */}
          <div className="absolute inset-0 flex items-end justify-center pb-6">
            <span className="h-[45%] w-[38%] rounded-full bg-white/10" style={{ marginLeft: "-12%" }} />
            <span className="h-[55%] w-[46%] rounded-full bg-white/[0.07]" style={{ marginLeft: "8%" }} />
          </div>
          {/* corner brackets */}
          <span className="absolute left-3 top-3 size-5 rounded-tl-md border-l-2 border-t-2 border-white/60" />
          <span className="absolute right-3 top-3 size-5 rounded-tr-md border-r-2 border-t-2 border-white/60" />
          <span className="absolute bottom-3 left-3 size-5 rounded-bl-md border-b-2 border-l-2 border-white/60" />
          <span className="absolute bottom-3 right-3 size-5 rounded-br-md border-b-2 border-r-2 border-white/60" />
          {/* shutter flash overlay */}
          <span className="us-flash absolute inset-0 rounded-2xl bg-white" />
          {/* preview after snap */}
          <div className={cn("us-preview absolute right-2 bottom-2 h-16 w-12 overflow-hidden rounded-lg border-2 border-white bg-gradient-to-br", tileGradients[0])} />
        </div>
        {/* shutter button */}
        <div className="mt-4 flex justify-center">
          <div className="flex size-12 items-center justify-center rounded-full border-4 border-[#241a3a]/30 bg-white/90">
            <div className="size-9 rounded-full bg-white" />
          </div>
        </div>
      </div>

      {/* ── Screen 2: Upload progress ── */}
      <div className="us-upload flex h-full flex-col px-4 pb-5 pt-9">
        <p className="text-[13px] font-semibold">Add photos &amp; videos</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { g: tileGradients[0], name: "photo1.jpg", bar: "us-bar-a", label: "100%" },
            { g: tileGradients[2], name: "photo2.jpg", bar: "us-bar-b", label: "72%" },
          ].map((t) => (
            <div key={t.name} className="overflow-hidden rounded-xl border border-[#241a3a]/10 bg-white">
              <div className={cn("h-20 bg-gradient-to-br", t.g)} />
              <div className="space-y-1.5 p-2">
                <div className="flex items-center justify-between text-[9px]">
                  <span className="text-[#241a3a]/60">{t.name}</span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-[#241a3a]/10">
                  <div className={cn("h-full rounded-full bg-brand-purple", t.bar)} />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-lg border border-[#241a3a]/15 bg-white px-2.5 py-2 text-[10px] text-[#241a3a]/50">
          Add caption (optional)
        </div>
        <div className="mt-auto us-btn rounded-full bg-brand-purple py-2.5 text-center text-[11px] font-semibold text-white">
          Upload
        </div>
      </div>

      {/* ── Screen 3: My uploads / status ── */}
      <div className="us-status flex h-full flex-col px-4 pb-5 pt-9">
        <p className="text-[13px] font-semibold">My uploads</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { g: tileGradients[0], chip: "In gallery", cls: "bg-green-100 text-green-800", anim: "us-chip-a" },
            { g: tileGradients[1], chip: "Pending…",   cls: "bg-amber-100 text-amber-800", anim: "us-chip-b" },
            { g: tileGradients[2], chip: "In gallery", cls: "bg-green-100 text-green-800", anim: "us-chip-c" },
            { g: tileGradients[3], chip: "Pending…",   cls: "bg-amber-100 text-amber-800", anim: "us-chip-d" },
          ].map((it, i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-[#241a3a]/10 bg-white">
              <div className={cn("h-20 bg-gradient-to-br", it.g)} />
              <div className="p-2">
                <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[9px] font-medium", it.cls, it.anim)}>
                  {it.chip}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-auto flex items-center gap-2 rounded-xl border border-[#241a3a]/10 bg-white p-3 text-[10px] text-[#241a3a]/70">
          <Check aria-hidden="true" className="size-3.5 shrink-0 text-brand-purple" />
          Photos appear after the organizer approves them.
        </div>
      </div>
    </div>
  );
}

/* ─── Steps ─── */

type Step = {
  title: string;
  description: string;
  /** "card" visuals fill the stage; "phone" visuals are screens drawn inside a phone frame */
  frame: "card" | "phone";
  visual: ReactNode;
  button?: { text: string; href: string };
};

const steps: Step[] = [
  {
    title: "Create your event",
    description: "Name it, add a cover, and make the page yours. Takes under two minutes.",
    frame: "card",
    visual: <CreateVisual />,
  },
  {
    title: "Share the QR code",
    description:
      "Put it on table cards, invitations, or a screen. Guests scan it, no app and no sign-up.",
    frame: "card",
    visual: <QrVisual />,
  },
  {
    title: "Guests snap and upload",
    description:
      "They type a name, then take a photo right in the browser or pick from their gallery. Photos and videos upload together.",
    frame: "phone",
    visual: <UploadScreen />,
  },
//   {
//     title: "Approve what goes public",
//     description:
//       "Optional. Turn on moderation and new uploads wait for your OK, while guests can see the status of their own.",
//     frame: "phone",
//     visual: <StatusScreen />,
//   },
  {
    title: "Watch it go live",
    description:
      "Every approved upload appears on your slideshow the moment it's sent. Put it on a screen during the event.",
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
    <div className="flex h-full items-center justify-center py-1">
      <PhoneFrame className="h-full">{step.visual}</PhoneFrame>
    </div>
  ) : (
    <div className="h-full">{step.visual}</div>
  );
}

/** Visual for mobile: sits above each step's text. */
function InlineVisual({ step }: { step: Step }) {
  return (
    <div className={cn(glass, "mb-6 p-3 sm:p-4 lg:hidden")}>
      {step.frame === "phone" ? (
        <div className="flex justify-center py-2">
          <PhoneFrame className="w-[220px]">{step.visual}</PhoneFrame>
        </div>
      ) : (
        <div className="aspect-[5/4]">{step.visual}</div>
      )}
    </div>
  );
}

export function LandingHowItWorks() {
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

  return (
    <section id="how-it-works" aria-labelledby="how-it-works-title" className="px-4 py-16 sm:px-7 sm:py-24">
      {/* overflow-x-clip (not overflow-hidden) so position: sticky keeps working inside */}
      <div className="relative mx-auto max-w-7xl ">
        <style>{`
          .hiw-stage-in { animation: hiw-in .45s cubic-bezier(.22,.9,.3,1) both; }
          @keyframes hiw-in { from { opacity: 0; transform: scale(.97); } to { opacity: 1; transform: none; } }
          @media (prefers-reduced-motion: reduce) { .hiw-stage-in { animation: none; } }
        `}</style>

        {/* soft light behind the glass so the blur has something to catch */}
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-1/2 size-80 rounded-full bg-white/10 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 bottom-0 size-96 rounded-full bg-white/[0.08] blur-3xl" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4">
            <p className="text-sm uppercase tracking-[0.1em] text-[var(--highlight)]">How it works</p>
            <h2
              id="how-it-works-title"
              className="max-w-[16ch] text-4xl font-medium leading-[1.04] tracking-[-0.01em] sm:text-5xl lg:text-6xl"
            >
              Hassle-free for you and your guests.
            </h2>
          </div>
          <p className="max-w-xs text-sm leading-6 text-white/75 sm:pb-1 sm:text-base sm:leading-7">
            Five quick steps from your first click to a full album. Guests just scan and upload.
          </p>
        </div>

        <div className="relative mt-12 grid gap-10 md:mt-16 lg:grid-cols-2 lg:gap-16">
          {/* Pinned stage (desktop only) */}
          <div className="hidden lg:block">
            <div className="sticky top-24 flex h-[calc(100vh-8rem)] items-center justify-center">
              <div className="flex w-fit flex-col gap-5">
                <div className={cn(glass, "aspect-square h-[min(30rem,calc(100vh-14rem))] p-4")}>
                  {/* key = restart the 9s loop from the beginning on every step change */}
                  <div key={active} className="hiw-stage-in h-full">
                    <StageVisual step={current} />
                  </div>
                </div>

                <div role="group" aria-label="Progress" className="flex items-center gap-2">
                  {steps.map((step, i) => (
                    <button
                      key={step.title}
                      type="button"
                      aria-label={`Go to step ${i + 1}: ${step.title}`}
                      aria-current={i === active ? "step" : undefined}
                      onClick={() => goTo(i)}
                      className={cn(
                        "h-1.5 flex-1 rounded-full transition-colors motion-reduce:transition-none",
                        i <= active ? "bg-[var(--highlight)]" : "bg-white/20 hover:bg-white/35"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Steps */}
          <ol className="space-y-14 lg:space-y-0">
            {steps.map((step, index) => (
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
                  className={cn(
                    "px-1 transition-opacity duration-500 motion-reduce:transition-none",
                    index === active ? "lg:opacity-100" : "lg:opacity-35"
                  )}
                >
                  <div className="flex items-baseline gap-3">
                    <span aria-hidden="true" className="font-heading text-4xl italic leading-none text-white/50">
                      {index + 1}
                    </span>
                    <h3 className="text-xl font-semibold tracking-[-0.03em] lg:text-3xl">{step.title}</h3>
                  </div>
                  <p className="mt-3 max-w-[40ch] text-sm leading-6 text-white/70 lg:text-base lg:leading-7">
                    {step.description}
                  </p>
                  {step.button && (
                    <a
                      href={step.button.href}
                      className="mt-6 inline-flex rounded-full bg-[var(--highlight)] px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-[var(--highlight-hover)]"
                    >
                      {step.button.text}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}