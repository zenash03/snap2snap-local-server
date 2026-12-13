import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { GuideArticleLayout } from "@/components/guide-article-layout";
import { GuideComments } from "@/components/guide-comments";
import { PublicHeader } from "@/components/public-header";
import { RelatedGuides } from "@/components/related-guides";
import { SiteFooter } from "@/components/site-footer";
import { getGuideBySlug, getRelatedGuides, guides } from "@/lib/guides-data";

type GuidePageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return guides.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: GuidePageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);

  if (!guide) {
    return { title: "Guide not found — Snap2Snap" };
  }

  return {
    title: `${guide.title} — Snap2Snap`,
    description: guide.excerpt,
  };
}

export default async function GuidePage({ params }: GuidePageProps) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);

  if (!guide) {
    notFound();
  }

  const relatedGuides = getRelatedGuides(slug);

  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicHeader />

      <main>
        <div className="mx-auto max-w-6xl px-5 pt-10 sm:px-8 sm:pt-14">
          <Link
            href="/guides"
            className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft
              aria-hidden="true"
              className="size-3.5 transition-transform group-hover:-translate-x-0.5"
            />
            All guides
          </Link>
        </div>

        <GuideArticleLayout guide={guide}>
          <GuideComments guideSlug={guide.slug} />
          <RelatedGuides guides={relatedGuides} />
        </GuideArticleLayout>

        {/* ─── CTA BANNER ─── */}
        <section
          className="bg-brand-surface px-6 py-20 text-white sm:px-12 sm:py-24 lg:px-24"
          aria-label="Create your event"
        >
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-[clamp(2rem,5vw+0.5rem,4rem)] font-black leading-[0.95] tracking-[-0.04em] text-white">
              Ready to try it{" "}
              <span className="text-[var(--highlight)]">on your event?</span>
            </h2>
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