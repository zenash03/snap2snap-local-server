import { cn } from "@/lib/utils";

const TAPE_MARKS = ["Snap2Snap", "Snap2Snap", "Snap2Snap", "Snap2Snap", "Snap2Snap", "Snap2Snap"];

function Tape({ className }: { className: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute left-[-14%] flex w-[128%] items-center justify-around bg-[var(--brand-paper)] py-2.5 shadow-sm",
        className
      )}
    >
      {TAPE_MARKS.map((mark, index) => (
        <span
          key={`${mark}-${index}`}
          className="shrink-0 px-3 font-heading text-sm font-bold tracking-tight text-[var(--brand-purple)] xl:text-base"
        >
          {mark}
        </span>
      ))}
    </div>
  );
}

function CameraSticker({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 64" className={className} aria-hidden>
      <rect x="6" y="16" width="76" height="42" rx="8" fill="#F7F5F0" />
      <path d="M32 16 L38 8 H52 L58 16" fill="#F7F5F0" />
      <circle cx="44" cy="37" r="13" fill="#101010" />
      <circle cx="44" cy="37" r="6" fill="#F7F5F0" />
      <circle cx="68" cy="26" r="3" fill="#C2F22C" />
    </svg>
  );
}

function FilmSticker({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 54 80" className={className} aria-hidden>
      <rect x="3" y="3" width="48" height="74" rx="4" fill="none" stroke="#F7F5F0" strokeWidth="3" />
      <rect x="10" y="10" width="34" height="24" fill="#F7F5F0" fillOpacity="0.92" />
      <rect x="10" y="44" width="34" height="24" fill="#F7F5F0" fillOpacity="0.28" />
    </svg>
  );
}

/** Full-page decorative background behind the centered login card. */
export function LoginPagePatternBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 overflow-hidden bg-[var(--brand-purple)]"
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.18) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <Tape className="top-[12%] -rotate-2 opacity-90" />
      <Tape className="bottom-[12%] rotate-2 opacity-90" />

      <CameraSticker className="absolute top-[10%] left-[6%] hidden w-24 -rotate-12 opacity-75 lg:block" />
      <CameraSticker className="absolute top-[18%] right-[8%] hidden w-28 rotate-[12deg] opacity-75 xl:block" />
      <FilmSticker className="absolute bottom-[22%] left-[10%] hidden w-12 -rotate-6 opacity-70 lg:block" />
      <FilmSticker className="absolute bottom-[28%] right-[14%] hidden w-10 rotate-[10deg] opacity-70 lg:block" />
      <FilmSticker className="absolute top-[42%] left-[4%] hidden w-9 rotate-[8deg] opacity-50 xl:block" />
    </div>
  );
}