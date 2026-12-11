import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { HeroTiltCard } from "@/components/landing-page/hero-tilt-card";
import { splitHeadline, type UseCaseShowcase } from "@/lib/use-case-showcase";

type UseCaseHeroProps = {
  icon: LucideIcon;
  eyebrow: string;
  headline: string;
  subheadline: string;
  showcase: UseCaseShowcase;
  imageSrc: string;
  imageAlt: string;
  cta?: { label: string; href: string };
  assurances?: string[];
};

/**
 * The home page hero, for a use case: staggered entrance, drifting glow,
 * an underlined accent and the tilting photo with live activity.
 */
export function UseCaseHero({
  icon: Icon,
  eyebrow,
  headline,
  subheadline,
  showcase,
  imageSrc,
  imageAlt,
  cta = { label: "Get started for free", href: "/dashboard" },
  assurances = ["No app for guests", "Original-quality files", "Free to start"],
}: UseCaseHeroProps) {
  const { lead, accent } = splitHeadline(headline, showcase.accent);

  return (
    <section
      aria-labelledby="use-case-title"
      className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-14 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14 lg:pb-24 lg:pt-16"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
        <div className="hero-aurora absolute -left-24 top-0 size-[26rem] rounded-full bg-brand-purple/30 blur-[110px] sm:size-[34rem]" />
        <div className="hero-aurora hero-aurora-alt absolute -right-10 bottom-0 size-[20rem] rounded-full bg-[var(--highlight)]/12 blur-[120px] sm:size-[28rem]" />
      </div>

      <div className="relative z-[1]">
        <div className="hero-in mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] py-1.5 pl-1.5 pr-3 text-[11px] font-semibold tracking-[0.08em] text-white/85">
          <span className="flex size-6 items-center justify-center rounded-full bg-[var(--highlight)] text-[var(--highlight-foreground)]">
            <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
          </span>
          {eyebrow}
        </div>

        <h1
          id="use-case-title"
          className="max-w-[15ch] text-[clamp(2.6rem,5.8vw,4.4rem)] font-semibold leading-[0.98] tracking-[-0.06em] text-white"
        >
          <span className="hero-in block" style={{ ["--d" as string]: "80ms" }}>
            {lead}
          </span>
          {accent && (
            <span
              className="hero-in relative mt-1 inline-block font-normal italic tracking-[-0.05em] text-[var(--highlight)]"
              style={{ ["--d" as string]: "260ms" }}
            >
              {accent}
              <svg
                aria-hidden="true"
                viewBox="0 0 300 20"
                preserveAspectRatio="none"
                className="hero-underline absolute -bottom-2 left-0 h-[0.28em] w-full overflow-visible max-sm:hidden"
              >
                <path
                  d="M4 14 C 70 4, 150 4, 296 10"
                  pathLength={1}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          )}
        </h1>

        <p
          className="hero-in mt-6 max-w-[31rem] text-base leading-7 text-white/75 sm:text-lg sm:leading-8"
          style={{ ["--d" as string]: "420ms" }}
        >
          {subheadline}
        </p>

        <div
          className="hero-in mt-7 flex flex-col gap-3 sm:flex-row sm:items-center"
          style={{ ["--d" as string]: "560ms" }}
        >
          <Link
            href={cta.href}
            className="btn-shine group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--highlight)] px-6 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
          >
            {cta.label}
            <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <a
            href="#how-it-works"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            How it works ↓
          </a>
        </div>

        <ul
          className="hero-in mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-white/75"
          style={{ ["--d" as string]: "700ms" }}
        >
          {assurances.map((assurance) => (
            <li key={assurance} className="inline-flex items-center gap-1.5">
              <Check aria-hidden="true" className="size-3.5 text-[var(--highlight)]" />
              {assurance}
            </li>
          ))}
        </ul>
      </div>

      <HeroTiltCard
        imageSrc={imageSrc}
        imageAlt={imageAlt}
        captionLabel={showcase.eventName}
        caption={showcase.caption}
        moments={showcase.moments}
      />
    </section>
  );
}
