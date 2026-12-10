import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AssetPlaceholder } from "./asset-placeholder";

export type HowItWorksStep = {
  title: string;
  description: string;
  bullets?: string[];
  imageLabel: string;
  imageSrc?: string;
  imageType?: "image" | "video";
  optionalLabel?: string;
  badge?: string;            /* floating pill badge on the card */
  color?: string;            /* card bg color (CSS value) */
  textColor?: string;        /* override text color */
  note?: { label: string; href: string };
  cta?: { label: string; href: string };
};

/* ─── Staggered card row (reference: extrafazant-style) ─────────────────── */

const CARD_COLORS = [
  { bg: "#C2F22C", text: "#101010", number: "#101010/50", badge: "#101010" },  /* lime   */
  { bg: "#642AEE", text: "#FFFFFF", number: "rgba(255,255,255,0.45)", badge: "#FFFFFF" }, /* purple */
  { bg: "#3B8BEB", text: "#FFFFFF", number: "rgba(255,255,255,0.45)", badge: "#FFFFFF" }, /* blue   */
  { bg: "#FF5533", text: "#FFFFFF", number: "rgba(255,255,255,0.45)", badge: "#FFFFFF" }, /* orange */
];

/* Vertical offsets to stagger the cards — first card highest, last lowest */
const CARD_OFFSETS = ["mt-0", "mt-12", "mt-4", "mt-20"];

function StaggeredCards({ steps }: { steps: HowItWorksStep[] }) {
  return (
    <div className="relative">
      {/* Curvy connecting line — pure SVG, sits behind the cards */}
      <svg
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
        aria-hidden="true"
        preserveAspectRatio="none"
        viewBox="0 0 1000 320"
      >
        <path
          d="M 0 60 Q 80 60 125 120 Q 170 200 250 200 Q 330 200 375 160 Q 420 120 500 120 Q 580 120 625 170 Q 670 220 750 220 Q 830 220 875 180 Q 920 140 1000 155"
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="2.5"
          strokeDasharray="6 6"
        />
      </svg>

      {/* Card grid */}
      <div className="relative z-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4 xl:gap-6">
        {steps.map((step, index) => {
          const palette = CARD_COLORS[index % CARD_COLORS.length];
          const bg = step.color ?? palette.bg;
          const text = step.textColor ?? palette.text;
          const numberColor = palette.number;
          const offset = CARD_OFFSETS[index % CARD_OFFSETS.length];

          return (
            <div
              key={step.title}
              className={cn(
                "group relative flex flex-col rounded-[2rem] p-5 transition-transform duration-500 hover:-translate-y-2",
                "min-h-[420px] lg:min-h-[460px] xl:min-h-[500px]",
                offset
              )}
              style={{ backgroundColor: bg, color: text }}
            >
              {/* ── Top row: step number ── */}
              <div className="flex items-center justify-between">
                <div
                  className="text-xs font-bold tabular-nums"
                  style={{ color: numberColor }}
                >
                  {String(index + 1).padStart(2, "0")}
                </div>
              </div>

              {/* ── Optional floating badge (above top edge of card) ── */}
              {step.badge && (
                <div
                  className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold shadow-lg"
                  style={{
                    background: "linear-gradient(135deg, #C2F22C 0%, #A8D81A 100%)",
                    color: "#101010",
                  }}
                >
                  {step.badge}
                </div>
              )}

              {/* ── Image — fills the middle of the card ── */}
              {step.imageSrc && (
                <div className="mt-4 flex-1 overflow-hidden rounded-2xl">
                  <img
                    src={encodeURI(step.imageSrc)}
                    alt={step.imageLabel}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    style={{ minHeight: "180px" }}
                  />
                </div>
              )}

              {/* ── Bottom: title + description + optional CTA ── */}
              <div className="mt-4 shrink-0">
                <h3
                  className="text-xl font-black uppercase leading-none tracking-tight xl:text-2xl"
                  style={{ color: text }}
                >
                  {step.title}
                </h3>
                <p
                  className="mt-2.5 text-sm leading-6"
                  style={{ color: text, opacity: 0.72 }}
                >
                  {step.description}
                </p>

                {step.bullets && (
                  <ul className="mt-3 space-y-1.5">
                    {step.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex items-start gap-2 text-sm"
                        style={{ color: text, opacity: 0.72 }}
                      >
                        <span className="mt-0.5 font-bold opacity-100">✓</span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {step.note && (
                  <Link
                    href={step.note.href}
                    className="mt-3 inline-block text-sm font-semibold underline underline-offset-2 hover:opacity-80"
                    style={{ color: text }}
                  >
                    {step.note.label} →
                  </Link>
                )}

                {step.cta && (
                  <Link
                    href={step.cta.href}
                    className={cn(
                      buttonVariants({}),
                      "mt-4 rounded-full text-xs font-bold",
                      text === "#101010"
                        ? "bg-brand-black-2 text-white hover:bg-brand-black-1"
                        : "bg-white/20 text-white hover:bg-white/30"
                    )}
                  >
                    {step.cta.label} →
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Classic alternating layout (used on shared pages) ─────────────────── */

function ClassicFlow({ steps }: { steps: HowItWorksStep[] }) {
  return (
    <div className="mt-20 flex flex-col gap-24">
      {steps.map((step, index) => {
        const reversed = index % 2 === 1;
        return (
          <div
            key={step.title}
            className={cn(
              "grid items-center gap-10 lg:grid-cols-2 lg:gap-16",
              reversed && "lg:[&>*:first-child]:order-2"
            )}
          >
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground">
                  {index + 1}
                </div>
                {step.optionalLabel && (
                  <span className="text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">
                    {step.optionalLabel}
                  </span>
                )}
              </div>
              <h3 className="mt-6 text-[clamp(1.5rem,2vw+0.5rem,2.25rem)] font-bold leading-tight tracking-tight">
                {step.title}
              </h3>
              <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
                {step.description}
              </p>
              {step.bullets && (
                <ul className="mt-6 space-y-3">
                  {step.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-base text-muted-foreground">
                      <span className="mt-0.5 font-bold text-primary">✓</span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
              {step.note && (
                <Link href={step.note.href} className="mt-5 inline-block text-base font-medium text-primary hover:underline">
                  {step.note.label} →
                </Link>
              )}
              {step.cta && (
                <Link
                  href={step.cta.href}
                  className={cn(
                    buttonVariants({}),
                    "mt-7 rounded-full px-7 py-5 text-sm font-bold"
                  )}
                >
                  {step.cta.label}
                </Link>
              )}
            </div>
            <AssetPlaceholder
              type={step.imageType ?? "image"}
              label={step.imageLabel}
              src={step.imageSrc}
              className="min-h-[320px]"
            />
          </div>
        );
      })}
    </div>
  );
}

/* ─── Public component ───────────────────────────────────────────────────── */

export function HowItWorksFlow({
  heading,
  subtext,
  steps,
  variant = "classic",
}: {
  heading: string;
  subtext: string;
  steps: HowItWorksStep[];
  /** "cards" = staggered colored cards (landing page style)
   *  "classic" = alternating image+text rows (default, used on shared pages) */
  variant?: "classic" | "cards";
}) {
  return (
    <section
      id="how-it-works"
      className={cn(
        "landing-reveal",
        variant === "cards"
          ? "px-4 py-20 sm:px-6 lg:px-12 lg:py-28 xl:px-20"
          : "mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32"
      )}
    >
      {/* Section header */}
      <div className={cn("mx-auto max-w-2xl", variant === "cards" ? "text-left" : "text-center")}>
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
          How it works
        </div>
        <h2 className="mt-4 text-[clamp(2rem,4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight">
          {heading}
        </h2>
        <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">
          {subtext}
        </p>
      </div>

      {/* Layout switcher */}
      <div className={variant === "cards" ? "mt-16" : ""}>
        {variant === "cards"
          ? <StaggeredCards steps={steps} />
          : <ClassicFlow steps={steps} />
        }
      </div>
    </section>
  );
}
