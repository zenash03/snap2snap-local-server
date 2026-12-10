import { Check, Download } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Small looping illustrations for the bento feature tiles. Pure CSS, so they
 * work in server components; all classes start with `fm-` and stand still for
 * reduced motion.
 */
export type FeatureVisualKind =
  | "album"
  | "download"
  | "no-app"
  | "qr"
  | "live-wall"
  | "customize"
  | "captions"
  | "private";

const PHOTOS = [
  "/images/hero-moments/selfie.webp",
  "/images/hero-moments/dance.webp",
  "/images/hero-moments/toast.webp",
  "/images/hero-moments/cake.webp",
  "/images/hero-moments/laugh.webp",
  "/images/hero-moments/hug.webp",
  "/images/hero-moments/party.webp",
  "/images/hero-moments/guys.webp",
  "/images/hero-moments/dinner.webp",
];

/** Keyframes for every visual; render once per grid. */
export function FeatureMiniStyles() {
  return (
    <style>{`
      [class*="fm-"] { animation-iteration-count: infinite; animation-fill-mode: both;
        animation-timing-function: cubic-bezier(.22,.9,.3,1); }

      /* album wall: columns drift up/down forever */
      .fm-col-up   { animation: fm-col-up 38s linear infinite; }
      .fm-col-down { animation: fm-col-down 44s linear infinite; }
      @keyframes fm-col-up   { from { transform: translateY(0) } to { transform: translateY(-50%) } }
      @keyframes fm-col-down { from { transform: translateY(-50%) } to { transform: translateY(0) } }
      .fm-zip { animation: fm-zip 6s infinite; }
      @keyframes fm-zip { 0%,10%{transform:translateY(0)} 15%{transform:translateY(-6px)} 20%,100%{transform:translateY(0)} }

      /* download: arrow drops into the tray, bar fills, tick */
      .fm-dl-arrow { animation: fm-dl-arrow 3.2s infinite; }
      .fm-dl-fill  { animation: fm-dl-fill 3.2s infinite; transform-origin: left; }
      .fm-dl-done  { animation: fm-dl-done 3.2s infinite; }
      @keyframes fm-dl-arrow { 0%{transform:translateY(-10px);opacity:0} 15%{opacity:1} 40%{transform:translateY(4px);opacity:1} 50%,100%{transform:translateY(4px);opacity:0} }
      @keyframes fm-dl-fill  { 0%,30%{transform:scaleX(0)} 70%,100%{transform:scaleX(1)} }
      @keyframes fm-dl-done  { 0%,70%{opacity:0;transform:scale(.4)} 78%,92%{opacity:1;transform:scale(1)} 100%{opacity:0} }

      /* no app: photos pop into the phone's browser */
      .fm-na-tile { animation: fm-na-tile 4.5s infinite; }
      @keyframes fm-na-tile { 0%,8%{opacity:0;transform:scale(.3)} 18%,88%{opacity:1;transform:none} 100%{opacity:0;transform:scale(.9)} }

      /* qr: scan line + frame lock */
      .fm-qr-scan { animation: fm-qr-scan 2.8s ease-in-out infinite; }
      .fm-qr-lock { animation: fm-qr-lock 2.8s infinite; }
      @keyframes fm-qr-scan { 0%{top:6%;opacity:0} 10%{opacity:1} 55%{top:88%;opacity:1} 62%,100%{top:88%;opacity:0} }
      @keyframes fm-qr-lock { 0%,55%{opacity:0;transform:scale(1.25)} 62%,88%{opacity:1;transform:none} 100%{opacity:0} }

      /* live wall: tiles flip one by one */
      .fm-lw-tile { animation: fm-lw-tile 6s infinite; transform-origin: center; }
      @keyframes fm-lw-tile { 0%,8%{transform:rotateY(90deg);opacity:0} 14%,90%{transform:none;opacity:1} 96%,100%{transform:rotateY(-90deg);opacity:0} }

      /* customize: preview header cycles colours, active swatch moves */
      .fm-cu-head { animation: fm-cu-head 6s steps(1,end) infinite; }
      .fm-cu-ring { animation: fm-cu-ring 6s infinite; }
      @keyframes fm-cu-head { 0%{background:#642AEE} 33.3%{background:#C2F22C} 66.6%{background:#FF3EB5} }
      @keyframes fm-cu-ring { 0%,28%{transform:translateX(0)} 33.3%,61%{transform:translateX(22px)} 66.6%,95%{transform:translateX(44px)} 100%{transform:translateX(0)} }

      /* captions: bubbles appear, typing dots */
      .fm-cap-1 { animation: fm-cap-1 5s infinite; }
      .fm-cap-2 { animation: fm-cap-2 5s infinite; }
      .fm-cap-dot { animation: fm-cap-dot 1s ease-in-out infinite; }
      @keyframes fm-cap-1 { 0%,6%{opacity:0;transform:translateY(8px) scale(.8)} 14%,90%{opacity:1;transform:none} 100%{opacity:0} }
      @keyframes fm-cap-2 { 0%,40%{opacity:0;transform:translateY(8px) scale(.8)} 48%,90%{opacity:1;transform:none} 100%{opacity:0} }
      @keyframes fm-cap-dot { 0%,100%{transform:translateY(0);opacity:.4} 50%{transform:translateY(-2px);opacity:1} }

      /* private: dots fill, then the shackle closes */
      .fm-pv-dot     { animation: fm-pv-dot 4s infinite; }
      .fm-pv-shackle { animation: fm-pv-shackle 4s infinite; }
      .fm-pv-ok      { animation: fm-pv-ok 4s infinite; }
      @keyframes fm-pv-dot     { 0%,5%{opacity:.2;transform:scale(.6)} 12%,90%{opacity:1;transform:none} 100%{opacity:.2} }
      @keyframes fm-pv-shackle { 0%,50%{transform:translateY(-5px)} 58%,92%{transform:translateY(0)} 100%{transform:translateY(-5px)} }
      @keyframes fm-pv-ok      { 0%,56%{opacity:0;transform:scale(.4)} 62%,90%{opacity:1;transform:none} 100%{opacity:0} }

      @media (prefers-reduced-motion: reduce) {
        [class*="fm-"] { animation: none !important; }
      }
    `}</style>
  );
}

function Img({ src, className }: { src: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" decoding="async" className={cn("block size-full object-cover", className)} />;
}

/** The big "Digital album" tile: three columns of guest photos drifting by. */
export function AlbumWallVisual() {
  const cols = [
    { photos: [0, 4, 7, 2, 5], cls: "fm-col-up" },
    { photos: [1, 6, 3, 8, 0], cls: "fm-col-down" },
    { photos: [5, 2, 8, 4, 6], cls: "fm-col-up [animation-duration:46s]" },
  ];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[62%]">
    <div className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_70%,transparent)]">
      <div className="grid h-full -rotate-[4deg] scale-110 grid-cols-3 gap-2.5 px-6 md:gap-3">
        {cols.map((col, c) => (
          <div key={c} className="relative overflow-hidden">
            <div className={cn("flex flex-col gap-2.5 md:gap-3", col.cls)}>
              {[...col.photos, ...col.photos].map((p, i) => (
                <div
                  key={i}
                  className={cn(
                    "overflow-hidden rounded-xl bg-white/10 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.6)] ring-1 ring-white/15",
                    (i + c) % 3 === 0 ? "aspect-[4/5]" : "aspect-square"
                  )}
                >
                  <Img src={PHOTOS[p]} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>

      {/* chips floating over the wall */}
      <span className="absolute right-4 top-4 z-[2] inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#642AEE] shadow-lg md:right-6 md:top-6">
        <span className="size-1.5 rounded-full bg-[#642AEE]" />
        248 photos · 31 guests
      </span>
      <span className="fm-zip absolute bottom-[22%] left-4 z-[2] inline-flex items-center gap-1.5 rounded-full bg-[#C2F22C] px-3 py-1.5 text-[11px] font-bold text-[#101010] shadow-lg md:left-6">
        <Download className="size-3.5" strokeWidth={2.5} />
        album.zip · ready
      </span>
    </div>
  );
}

/** Small visual for a feature tile, shown in its top-right corner. */
export function FeatureMiniVisual({ kind, fg }: { kind: FeatureVisualKind; fg: string }) {
  // Wide screens only: narrower tiles have no room beside the text.
  const wrap = "pointer-events-none absolute right-6 top-6 hidden xl:block";
  switch (kind) {
    case "download":
      return (
        <div aria-hidden="true" className={cn(wrap, "w-[4.5rem] md:w-24")}>
          <div className="relative flex h-12 items-end justify-center md:h-14">
            <Download className="fm-dl-arrow absolute top-0 size-5 md:size-6" style={{ color: fg }} strokeWidth={2.5} />
            <span className="h-2 w-12 rounded-b-md border-x-2 border-b-2 md:w-14" style={{ borderColor: fg }} />
            <span className="fm-dl-done absolute -right-1 top-0 flex size-5 items-center justify-center rounded-full bg-[#101010] text-[#C2F22C]">
              <Check className="size-3" strokeWidth={3.5} />
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: `color-mix(in srgb, ${fg} 18%, transparent)` }}>
            <div className="fm-dl-fill h-full rounded-full" style={{ backgroundColor: fg }} />
          </div>
          <p className="mt-1 text-right text-[9px] font-bold tracking-wide opacity-70" style={{ color: fg }}>
            ALBUM.ZIP
          </p>
        </div>
      );
    case "no-app":
      return (
        <div aria-hidden="true" className={cn(wrap, "w-14 md:w-[4.25rem]")}>
          <div className="rounded-[0.9rem] border-[3px] p-1" style={{ borderColor: fg }}>
            <div className="mb-1 truncate rounded-full bg-white/25 px-1 text-center text-[6px] font-bold leading-[11px]" style={{ color: fg }}>
              snap2snap
            </div>
            <div className="grid grid-cols-2 gap-0.5">
              {[0, 2, 4, 6].map((p, i) => (
                <span
                  key={p}
                  className="fm-na-tile block aspect-square overflow-hidden rounded-[3px]"
                  style={{ animationDelay: `${i * 0.35}s` }}
                >
                  <Img src={PHOTOS[p]} />
                </span>
              ))}
            </div>
            <div className="mx-auto mt-1 h-1 w-5 rounded-full bg-white/40" />
          </div>
        </div>
      );
    case "qr":
      return (
        <div aria-hidden="true" className={cn(wrap, "size-14 md:size-[4.5rem]")}>
          <div className="relative size-full rounded-xl bg-white p-1.5 shadow-md">
            <svg viewBox="0 0 11 11" className="size-full text-[#101010]">
              {[[0, 0], [7, 0], [0, 7]].map(([x, y]) => (
                <g key={`${x}${y}`}>
                  <rect x={x} y={y} width="4" height="4" fill="currentColor" />
                  <rect x={x + 1} y={y + 1} width="2" height="2" fill="#fff" />
                </g>
              ))}
              {[[5, 1], [5, 3], [5, 5], [7, 5], [9, 5], [5, 7], [7, 8], [9, 9], [8, 10], [5, 9], [1, 5], [3, 5], [2, 6]].map(([x, y]) => (
                <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />
              ))}
            </svg>
            <span className="fm-qr-scan absolute inset-x-1 h-[3px] rounded-full bg-[#642AEE] shadow-[0_0_10px_#642AEE]" />
            <span className="fm-qr-lock absolute -inset-1.5 rounded-[0.9rem] border-[3px] border-[#642AEE]" />
          </div>
        </div>
      );
    case "live-wall":
      return (
        <div aria-hidden="true" className={cn(wrap, "w-[5.5rem] md:w-28")} style={{ perspective: "400px" }}>
          <div className="rounded-lg border-[3px] p-0.5" style={{ borderColor: fg }}>
            <div className="grid grid-cols-3 gap-0.5">
              {[1, 3, 5, 7, 8, 0].map((p, i) => (
                <span
                  key={p}
                  className="fm-lw-tile block aspect-square overflow-hidden rounded-[3px] bg-white/20"
                  style={{ animationDelay: `${i * 0.5}s` }}
                >
                  <Img src={PHOTOS[p]} />
                </span>
              ))}
            </div>
          </div>
          <div className="mx-auto h-1.5 w-6" style={{ backgroundColor: fg }} />
          <div className="mx-auto h-1 w-10 rounded-full" style={{ backgroundColor: fg }} />
        </div>
      );
    case "customize":
      return (
        <div aria-hidden="true" className={cn(wrap, "w-[5rem] md:w-24")}>
          <div className="overflow-hidden rounded-lg bg-white shadow-md">
            <div className="fm-cu-head h-5 md:h-6" style={{ background: "#642AEE" }} />
            <div className="space-y-1 p-1.5">
              <div className="h-1.5 w-3/4 rounded-full bg-black/25" />
              <div className="h-1.5 w-1/2 rounded-full bg-black/10" />
            </div>
          </div>
          <div className="relative mt-2 flex gap-2">
            {["#642AEE", "#C2F22C", "#FF3EB5"].map((c) => (
              <span key={c} className="size-3.5 rounded-full border-2 border-white/80" style={{ background: c }} />
            ))}
            <span className="fm-cu-ring absolute -left-[3px] -top-[3px] size-5 rounded-full border-2" style={{ borderColor: fg }} />
          </div>
        </div>
      );
    case "captions":
      return (
        <div aria-hidden="true" className={cn(wrap, "w-36 flex-col items-end gap-1.5 xl:flex")}>
          <span className="fm-cap-1 rounded-2xl rounded-br-md bg-[#101010] px-2.5 py-1.5 text-[10px] font-semibold text-white md:text-[11px]">
            Best night ever! 🥂
          </span>
          <span className="fm-cap-2 rounded-2xl rounded-br-md bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#101010] md:text-[11px]">
            Love you both ❤️
          </span>
          <span className="flex gap-1 rounded-full bg-black/10 px-2 py-1.5">
            {[0, 1, 2].map((d) => (
              <span key={d} className="fm-cap-dot size-1 rounded-full bg-[#101010]" style={{ animationDelay: `${d * 0.15}s` }} />
            ))}
          </span>
        </div>
      );
    case "private":
      return (
        <div aria-hidden="true" className={cn(wrap, "w-24 flex-col items-center xl:flex")}>
          <div className="relative">
            <svg viewBox="0 0 24 14" className="fm-pv-shackle mx-auto h-4 w-7 md:h-5 md:w-8" fill="none" stroke="#642AEE" strokeWidth="3">
              <path d="M5 14V9a7 7 0 0 1 14 0v5" strokeLinecap="round" />
            </svg>
            <div className="flex h-7 w-10 items-center justify-center rounded-md bg-[#642AEE] md:h-8 md:w-11">
              <span className="fm-pv-ok absolute bottom-1.5 left-3 flex size-4 items-center justify-center rounded-full bg-[#C2F22C] md:bottom-2">
                <Check className="size-2.5 text-[#101010]" strokeWidth={4} />
              </span>
            </div>
          </div>
          <div className="mt-2 flex gap-1 rounded-full bg-white px-2 py-1 shadow-sm">
            {[0, 1, 2, 3, 4].map((d) => (
              <span key={d} className="fm-pv-dot size-1.5 rounded-full bg-[#642AEE]" style={{ animationDelay: `${d * 0.25}s` }} />
            ))}
          </div>
        </div>
      );
    default:
      return null;
  }
}
