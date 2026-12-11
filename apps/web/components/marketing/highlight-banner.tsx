import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { AssetPlaceholder } from "./asset-placeholder";

export function HighlightBanner({
  heading,
  bullets,
  cta,
  secondaryCta,
  mediaLabel,
  mediaSrc,
}: {
  heading: string;
  bullets: string[];
  cta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  mediaLabel: string;
  mediaSrc?: string;
}) {
  return (
    <section className="px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
      <div
        data-reveal
        className="relative mx-auto grid max-w-6xl items-center gap-10 overflow-hidden rounded-[2.5rem] bg-brand-surface p-8 text-white sm:p-12 lg:grid-cols-2 lg:gap-16 lg:p-16"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="hero-aurora absolute -left-20 -top-24 size-80 rounded-full bg-white/15 blur-[90px]" />
          <div className="hero-aurora hero-aurora-alt absolute -bottom-24 right-10 size-72 rounded-full bg-[var(--highlight)]/25 blur-[100px]" />
        </div>

        <div className="relative">
          <h2 className="text-3xl font-bold leading-tight text-white sm:text-4xl">{heading}</h2>
          <ul data-tick-list className="mt-6 space-y-3">
            {bullets.map((bullet, index) => (
              <li
                key={bullet}
                className="flex items-start gap-2.5 text-sm text-white/85 sm:text-base"
                style={{ ["--i" as string]: index }}
              >
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 rounded-full bg-[var(--highlight)] p-0.5 text-[var(--highlight-foreground)] sm:size-5" strokeWidth={3} />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <Link
              href={cta.href}
              className="btn-shine group relative inline-flex min-h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--highlight)] px-7 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)] sm:w-auto"
            >
              {cta.label}
              <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
            {secondaryCta && (
              <Link
                href={secondaryCta.href}
                className="px-2 text-sm font-semibold text-white/80 transition-colors hover:text-white"
              >
                {secondaryCta.label} →
              </Link>
            )}
          </div>
        </div>

        {mediaSrc ? (
          <div className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.75rem] border border-white/15 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={encodeURI(mediaSrc)} alt={mediaLabel} className="kenburns size-full object-cover" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            </div>
            <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-red-500" />
              </span>
              Live
            </span>
            <span className="float-soft absolute -bottom-4 -right-2 inline-flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2 text-xs font-bold text-neutral-900 shadow-xl sm:-right-4">
              <span className="flex size-6 items-center justify-center rounded-full bg-[var(--highlight)] text-[10px] text-[var(--highlight-foreground)]">+1</span>
              New photo on screen
            </span>
          </div>
        ) : (
          <AssetPlaceholder type="video" label={mediaLabel} className="min-h-[280px] border-white/20 bg-white/5" />
        )}
      </div>
    </section>
  );
}
