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
    <div className="guide-page-shell min-h-screen overflow-hidden text-foreground">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden opacity-60">
        <div className="absolute -left-48 -top-48 h-[34rem] w-[34rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -right-48 top-40 h-[34rem] w-[34rem] rounded-full bg-brand-ivory-white blur-3xl" />
      </div>

      <PublicHeader />

      <main>
        <section className="mx-auto max-w-4xl px-4 pb-14 pt-20 text-center sm:px-6 sm:pt-28 lg:px-8">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Guides
          </div>
          <h1 className="mx-auto mt-5 max-w-3xl text-5xl leading-[0.98] sm:text-6xl">
            Get more out of
            <span className="block text-muted-foreground">every event.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            Short, practical guides for setting up moderation, QR cards, POV
            mode, privacy, and upload timelines.
          </p>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <GuidesGrid guides={guides} />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}