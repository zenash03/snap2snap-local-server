import type { Metadata } from "next";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";
import { GuidesGrid } from "@/components/guides-grid";
import { guides } from "@/lib/guides-data";

export const metadata: Metadata = {
  title: "Guides — Snap2Snap",
  description:
    "Practical guides for setting up moderation, QR cards, POV mode, privacy, and upload timelines.",
};

export default function GuidesPage() {
  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicHeader />

      <main>
        <section
          aria-labelledby="guides-title"
          className="relative mx-auto flex max-w-4xl flex-col items-center px-5 pb-12 pt-14 text-center sm:px-8 sm:pt-20"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="hero-aurora absolute -left-24 top-0 size-[24rem] rounded-full bg-brand-purple/30 blur-[110px]" />
            <div className="hero-aurora hero-aurora-alt absolute -right-20 top-16 size-[20rem] rounded-full bg-[var(--highlight)]/12 blur-[120px]" />
          </div>
          <div className="hero-in relative mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-[10px] font-semibold tracking-[0.08em] text-foreground sm:text-[11px]">
            <span aria-hidden="true" className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--highlight)] opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[var(--highlight)]" />
            </span>
            Guides
          </div>

          <h1
            id="guides-title"
            className="relative text-[clamp(2.75rem,6.2vw,4.5rem)] font-semibold leading-[0.97] tracking-[-0.065em]"
          >
            <span className="hero-in block" style={{ ["--d" as string]: "80ms" }}>
              Get more out of
            </span>
            <span
              className="hero-in relative mt-1 inline-block font-normal italic tracking-[-0.055em] text-[var(--highlight)]"
              style={{ ["--d" as string]: "260ms" }}
            >
              every event.
              <svg
                aria-hidden="true"
                viewBox="0 0 300 20"
                preserveAspectRatio="none"
                className="hero-underline absolute -bottom-2 left-0 h-[0.28em] w-full overflow-visible"
              >
                <path d="M4 14 C 70 4, 150 4, 296 10" pathLength={1} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
          </h1>

          <p style={{ ["--d" as string]: "420ms" }} className="hero-in relative mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Short, practical guides for setting up moderation, QR cards, POV
            mode, privacy, and upload timelines.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8 lg:pb-32">
          <GuidesGrid guides={guides} />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}