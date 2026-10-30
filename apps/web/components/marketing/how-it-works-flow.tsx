import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AssetPlaceholder } from "./asset-placeholder";

export type HowItWorksStep = {
  title: string;
  description: string;
  bullets?: string[];
  imageLabel: string;
  imageSrc?: string;
  imageType?: "image" | "video";
  optionalLabel?: string;
  note?: { label: string; href: string };
  cta?: { label: string; href: string };
};

export function HowItWorksFlow({
  heading,
  subtext,
  steps,
}: {
  heading: string;
  subtext: string;
  steps: HowItWorksStep[];
}) {
  return (
    <section
      id="how-it-works"
      className="landing-reveal mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-2xl text-center">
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

      <div className="mt-20 flex flex-col gap-24">
        {steps.map((step, index) => {
          const reversed = index % 2 === 1;

          return (
            <div
              key={step.title}
              className={`grid items-center gap-10 lg:grid-cols-2 lg:gap-16 ${
                reversed ? "lg:[&>*:first-child]:order-2" : ""
              }`}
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
                      <li
                        key={bullet}
                        className="flex items-start gap-2.5 text-base text-muted-foreground"
                      >
                        <span className="mt-0.5 text-primary font-bold">✓</span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {step.note && (
                  <Link
                    href={step.note.href}
                    className="mt-5 inline-block text-base font-medium text-primary hover:underline"
                  >
                    {step.note.label} →
                  </Link>
                )}

                {step.cta && (
                  <Link href={step.cta.href} className="mt-7 inline-block">
                    <Button className="rounded-full bg-primary px-7 py-5 text-sm font-bold text-primary-foreground hover:bg-[var(--primary-hover)]">
                      {step.cta.label}
                    </Button>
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
    </section>
  );
}
