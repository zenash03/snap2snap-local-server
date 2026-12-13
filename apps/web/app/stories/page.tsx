import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";
import { WallOfLove } from "@/components/wall-of-love";

export const metadata: Metadata = {
  title: "Wall of Love — Snap2Snap",
  description:
    "Real reviews from hosts who used Snap2Snap to collect guest photos and videos at their events.",
};

export default function StoriesPage() {
  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicHeader />

      <main>
        <WallOfLove />

        {/* ─── CTA BANNER ─── */}
        <section
          className="bg-brand-surface px-6 py-20 text-white sm:px-12 sm:py-28 lg:px-24"
          aria-label="Create your event"
        >
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-[clamp(2rem,5vw+0.5rem,4.5rem)] font-black leading-[0.95] tracking-[-0.04em] text-white">
              Your event could be{" "}
              <span className="text-[var(--highlight)]">the next story.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-[var(--brand-surface-muted)]">
              Create your gallery, share the QR code, and let every guest
              add their view.
            </p>
            <div className="mt-10 flex justify-center">
              <Link
                href="/dashboard"
                className="btn-shine group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--highlight)] px-8 text-sm font-bold text-[var(--highlight-foreground)] shadow-lg transition-transform hover:scale-105 hover:bg-[var(--highlight-hover)]"
              >
                Create your event
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform group-hover:translate-x-1"
                />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
} 