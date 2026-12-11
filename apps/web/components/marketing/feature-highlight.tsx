import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AssetPlaceholder } from "./asset-placeholder";
import { LivingMockup } from "./living-mockup";
import { SpotlightGroup } from "./spotlight-group";

export type HighlightFeature = {
  icon: LucideIcon;
  title: string;
  text: string;
};

export function FeatureHighlight({
  heading,
  subtext,
  features,
  mockupLabel,
  mockupSrc,
  cta,
  className,
}: {
  heading: string;
  subtext: string;
  features: HighlightFeature[];
  mockupLabel: string;
  mockupSrc?: string;
  cta?: { label: string; href: string };
  className?: string;
}) {
  return (
    /* className drives the full-bleed bg stripe; section constrains to max-width */
    <div className={cn(className)}>
      <section className="landing-reveal mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-[clamp(2rem,4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight">
            {heading}
          </h2>
          <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">
            {subtext}
          </p>
          {cta && (
            <Link href={cta.href} className="mt-7 inline-block">
              <Button className="rounded-full bg-primary px-7 py-5 text-sm font-bold text-primary-foreground hover:bg-[var(--primary-hover)]">
                {cta.label}
              </Button>
            </Link>
          )}
        </div>

        <div className="mt-16 grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
          <SpotlightGroup className="grid gap-5 sm:grid-cols-2">
            {features.map((feature, index) => {
              const Icon = feature.icon;

              return (
                <div key={feature.title}>
                <div className="spot-card h-full overflow-hidden rounded-[2rem] border border-border bg-card p-8">
                  <span
                    aria-hidden="true"
                    className="absolute right-6 top-6 font-heading text-sm font-bold text-muted-foreground/50"
                  >
                    0{index + 1}
                  </span>
                  <div className="spot-icon flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary dark:bg-[var(--highlight)]/12 dark:text-[var(--highlight)]">
                    <Icon className="h-6 w-6" strokeWidth={1.75} />
                  </div>
                  <h3 className="mt-6 text-base font-bold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-muted-foreground">
                    {feature.text}
                  </p>
                </div>
                </div>
              );
            })}
          </SpotlightGroup>

          {mockupSrc ? (
            <LivingMockup src={mockupSrc} alt={mockupLabel} />
          ) : (
            <AssetPlaceholder label={mockupLabel} className="min-h-[420px]" />
          )}
        </div>
      </section>
    </div>
  );
}
