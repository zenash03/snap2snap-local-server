import Link from "next/link";
import { Check, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AssetPlaceholder } from "./asset-placeholder";

export function ComparisonList({
  heading,
  emphasis,
  subtext,
  collageLabel,
  collageSrc,
  oursLabel = "Snap2Snap",
  oursPoints,
  othersPoints,
  cta,
}: {
  heading: string;
  emphasis: string;
  subtext: string;
  collageLabel: string;
  collageSrc?: string;
  oursLabel?: string;
  oursPoints: string[];
  othersPoints: string[];
  cta: { label: string; href: string };
}) {
  return (
    <section className="landing-reveal border-y border-border bg-background/70 px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-[clamp(2rem,4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight">
            {heading} <span className="text-primary">{emphasis}</span>
          </h2>
          <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">
            {subtext}
          </p>
        </div>

        <div className="mt-12">
          {collageSrc ? (
            <div className="relative h-[220px] overflow-hidden rounded-[2rem] border border-border sm:h-[260px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={encodeURI(collageSrc)} alt={collageLabel} className="kenburns size-full object-cover" />
            </div>
          ) : (
            <AssetPlaceholder label={collageLabel} className="min-h-[220px]" />
          )}
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <div className="glow-border relative isolate rounded-[2rem] bg-primary/30 p-[2px]">
          <div className="h-full rounded-[calc(2rem-2px)] bg-card p-8 [background-image:linear-gradient(color-mix(in_oklab,var(--primary)_10%,transparent),color-mix(in_oklab,var(--primary)_10%,transparent))]">
            <div className="text-sm font-bold uppercase tracking-[0.1em] text-primary">
              {oursLabel}
            </div>
            <ul data-tick-list className="mt-5 space-y-3.5">
              {oursPoints.map((point, index) => (
                <li key={point} className="flex items-start gap-2.5 text-base text-foreground" style={{ ["--i" as string]: index }}>
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
          </div>

          <div className="rounded-[2rem] border border-border bg-card p-8">
            <div className="text-sm font-bold uppercase tracking-[0.1em] text-muted-foreground">
              Other photo-sharing apps
            </div>
            <ul data-tick-list className="mt-5 space-y-3.5">
              {othersPoints.map((point, index) => (
                <li key={point} className="flex items-start gap-2.5 text-base text-muted-foreground" style={{ ["--i" as string]: index + 2 }}>
                  <X className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 text-center">
          <Link
            href={cta.href}
            className={cn(
              buttonVariants({ size: "lg" }),
              "btn-shine relative overflow-hidden rounded-full bg-primary px-7 py-5 text-sm font-bold text-primary-foreground hover:bg-[var(--primary-hover)]"
            )}
          >
            {cta.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
