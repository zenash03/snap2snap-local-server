import Link from "next/link";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { AssetPlaceholder } from "./asset-placeholder";

export type Testimonial = {
  quote: string;
  name: string;
  location: string;
  photoLabel?: string;
  photoSrc?: string;
};

export function TestimonialsRow({
  heading,
  subtext,
  testimonials,
  readMore,
  className,
}: {
  heading: string;
  subtext: string;
  testimonials: Testimonial[];
  readMore?: { label: string; href: string };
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
          <p className="mt-5 flex flex-wrap items-center justify-center gap-2 text-base text-muted-foreground">
            <span className="flex text-primary">
              {Array.from({ length: 5 }).map((_, index) => (
                <Star key={index} className="h-5 w-5 fill-current" />
              ))}
            </span>
            {subtext}
            {readMore && (
              <Link
                href={readMore.href}
                className="font-medium text-primary hover:underline"
              >
                {readMore.label}
              </Link>
            )}
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-3">
          {testimonials.map((testimonial) => (
            <div
              key={testimonial.name}
              className="flex h-full flex-col justify-between rounded-[2rem] border border-border bg-card p-8"
            >
              <div>
                <div className="flex text-primary">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-5 text-base leading-7 text-foreground/85">
                  &ldquo;{testimonial.quote}&rdquo;
                </p>
              </div>

              <div className="mt-7">
                {(testimonial.photoSrc || testimonial.photoLabel) && (
                  <AssetPlaceholder
                    label={testimonial.photoLabel ?? testimonial.name}
                    src={testimonial.photoSrc}
                    className="mb-5 min-h-[140px]"
                  />
                )}
                <div className="text-sm font-bold text-foreground">
                  {testimonial.name}
                </div>
                <div className="text-sm text-muted-foreground">
                  {testimonial.location}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
