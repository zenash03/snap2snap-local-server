import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SpotlightGroup } from "@/components/marketing/spotlight-group";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";
import { useCases } from "@/lib/use-cases-data";
import { marketingImages } from "@/lib/marketing-images";

const forCardImages = [
  marketingImages.hero,
  marketingImages.gallery,
  marketingImages.shareWithGuests,
  marketingImages.liveSlideshow,
  marketingImages.enjoyMoments,
  marketingImages.comparison,
  marketingImages.createEvent,
  marketingImages.guestPhone,
] as const;

export const metadata: Metadata = {
  title: "Use cases — Snap2Snap",
  description:
    "See how Snap2Snap fits weddings, parties, birthdays, and corporate events.",
};

export default function UseCasesIndexPage() {
  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicHeader />

      <main>
        <section className="relative mx-auto max-w-4xl px-4 pb-10 pt-16 text-center sm:px-6 sm:pt-24 lg:px-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="hero-aurora absolute -left-24 -top-10 size-[24rem] rounded-full bg-brand-purple/30 blur-[110px]" />
            <div className="hero-aurora hero-aurora-alt absolute -right-16 bottom-0 size-[20rem] rounded-full bg-[var(--highlight)]/12 blur-[120px]" />
          </div>
          <div className="hero-in relative inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85">
            <span className="size-1.5 rounded-full bg-[var(--highlight)]" />
            Use cases
          </div>
          <h1 className="relative mx-auto mt-6 max-w-3xl text-[clamp(2.75rem,6vw,4.5rem)] font-semibold leading-[0.98] tracking-[-0.06em] text-white">
            <span className="hero-in block" style={{ ["--d" as string]: "80ms" }}>
              Built for every
            </span>
            <span
              className="hero-in relative mt-1 inline-block font-normal italic text-[var(--highlight)]"
              style={{ ["--d" as string]: "240ms" }}
            >
              kind of gathering.
              <svg
                aria-hidden="true"
                viewBox="0 0 300 20"
                preserveAspectRatio="none"
                className="hero-underline absolute -bottom-2 left-0 h-[0.26em] w-full overflow-visible"
              >
                <path d="M4 14 C 70 4, 150 4, 296 10" pathLength={1} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p
            className="hero-in relative mx-auto mt-7 max-w-xl text-base leading-7 text-white/75 sm:text-lg"
            style={{ ["--d" as string]: "400ms" }}
          >
            Weddings, birthdays, conferences or the yearly family reunion: one
            QR code, and every guest&apos;s photos land in the same album.
          </p>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8 lg:pb-32">
          <SpotlightGroup className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {useCases.map((useCase, index) => {
              const Icon = useCase.icon;
              return (
                <div key={useCase.slug}>
                  <Link
                    href={`/for/${useCase.slug}`}
                    className="spot-card group flex h-full min-h-[320px] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.04]"
                  >
                    <div className="relative h-40 overflow-hidden">
                      <img
                        src={encodeURI(forCardImages[index % forCardImages.length])}
                        alt=""
                        className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-110 motion-reduce:transition-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#120c1d] via-[#120c1d]/20 to-transparent" />
                      <span className="spot-icon absolute bottom-3 left-4 flex size-10 items-center justify-center rounded-2xl bg-[var(--highlight)] text-[var(--highlight-foreground)] shadow-lg">
                        <Icon className="size-5" strokeWidth={2} />
                      </span>
                      <span className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur transition-all duration-300 group-hover:rotate-45 group-hover:opacity-100">
                        <ArrowUpRight className="size-4" />
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--highlight)]">
                        {useCase.navLabel}
                      </div>
                      <div className="mt-2 text-xl font-bold leading-tight text-white">
                        {useCase.headline}
                      </div>
                      <p className="mt-2 text-sm leading-6 text-white/60">{useCase.subheadline}</p>
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-white/80 transition-colors group-hover:text-[var(--highlight)]">
                        Explore
                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </div>
              );
            })}
          </SpotlightGroup>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
