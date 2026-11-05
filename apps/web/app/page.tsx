import Link from "next/link";
import Image from "next/image";
import { Camera, MessageSquare, MonitorPlay, Sparkles, Star } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";
import { CountUp } from "@/components/marketing/count-up";
import { ProcessStepsStrip } from "@/components/marketing/process-steps-strip";
import { FeatureHighlight } from "@/components/marketing/feature-highlight";
import { HowItWorksFlow } from "@/components/marketing/how-it-works-flow";
import { AllYouNeedGrid } from "@/components/marketing/all-you-need-grid";
import { ComparisonList } from "@/components/marketing/comparison-list";
import { TestimonialsRow } from "@/components/marketing/testimonials-row";
import { FaqSplit } from "@/components/marketing/faq-split";
import { useCases } from "@/lib/use-cases-data";
import {
  allYouNeedFeatures,
  defaultFaqs,
  defaultTestimonials,
} from "@/lib/marketing-content";
import { getPublicStats } from "@/lib/public-stats";

const processSteps = [
  {
    number: "1",
    title: "Create your event",
    text: "Set up your gallery in under two minutes.",
  },
  {
    number: "2",
    title: "Share your QR code",
    text: "Print it, send it, or display it on a screen.",
  },
  {
    number: "3",
    title: "Watch memories arrive",
    text: "Every guest upload lands in your gallery instantly.",
  },
];

const highlightFeatures = [
  {
    icon: Camera,
    title: "Guest photos & videos",
    text: "Every guest can upload straight from their gallery or camera roll.",
  },
  {
    icon: Sparkles,
    title: "Extremely easy to use",
    text: "No sign-up, no download — just scan a code and start uploading.",
  },
  {
    icon: MessageSquare,
    title: "Text posts & captions",
    text: "Guests can leave a note or caption alongside what they share.",
  },
  {
    icon: MonitorPlay,
    title: "Live slideshow",
    text: "Show uploads on a screen in real time as your event happens.",
  },
];

const howItWorksSteps = [
  {
    title: "Create your event",
    description:
      "Name your event, add a cover, and make the page feel like yours. Done in under two minutes.",
    badge: "Ready in 2 min",
    imageLabel: "Screenshot: event creation form (name, date, cover)",
    imageSrc: "/images/Create your event.webp",
  },
  {
    title: "Share the QR code",
    description:
      "Put it on table cards, invitations, or a screen. Guests scan and upload — no app, no sign-up.",
    imageLabel: "Photo: printed table card + QR code",
    imageSrc: "/images/share with your guest.webp",
  },
  {
    title: "Watch it go live",
    description:
      "Every upload appears instantly on your live slideshow. Show it on a screen as the event happens.",
    badge: "Live updates",
    imageLabel: "Photo/video: TV screen showing live photo wall at an event",
    imageSrc: "/images/Display it all on a live slideshow.webp",
  },
  {
    title: "Keep every moment",
    description:
      "One shared album, ready to download in original quality whenever you are.",
    badge: "It's yours forever",
    cta: { label: "Create your event", href: "/dashboard" },
    imageLabel: "Screenshot: finished gallery with guest uploads",
    imageSrc: "/images/Enjoy all captured moments.webp",
  },
];

const homeUseCases = useCases.filter((useCase) =>
  ["weddings", "parties", "birthdays", "conferences", "corporate", "business"].includes(
    useCase.slug
  )
);

const marqueeItems = [
  "Loved by 10,000+ hosts",
  "No app downloads",
  "Instant live slideshow",
  "Original-quality downloads",
  "Unlimited guests",
  "Beautiful digital albums",
  "Easy table QR codes",
  "Captions & guest guestbook",
];

export default async function LandingPage() {
  const stats = await getPublicStats();

  return (
    <div className="landing-shell min-h-screen overflow-hidden bg-background text-foreground">
      <PublicHeader />

      <main>
        {/* ─── HERO — full-bleed, dark/purple, editorial collage ─── */}
        <section
          className="landing-brand-block relative overflow-hidden bg-gradient-to-br from-[#642AEE] via-[#5A23DB] to-[#3D15A0] px-6 py-16 text-white sm:px-12 sm:py-20 lg:px-24 lg:py-28"
          aria-label="Hero"
        >
          {/* Decorative glows */}
          <div className="pointer-events-none absolute -right-32 -top-32 h-[600px] w-[600px] rounded-full bg-[#C2F22C]/8 blur-[120px]" />
          <div className="pointer-events-none absolute -left-32 bottom-0 h-[500px] w-[500px] rounded-full bg-black/30 blur-[100px]" />

          <div className="relative z-10 mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            {/* Left: copy */}
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-semibold text-white/90">
                <span className="flex text-[var(--highlight)]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </span>
                Loved by hosts everywhere
              </div>

              <h1 className="mt-6 text-[clamp(3rem,8vw+1rem,7rem)] font-black leading-[0.9] tracking-[-0.05em] text-white">
                Easily collect photos from every guest at{" "}
                <span className="text-[var(--highlight)]">your event.</span>
              </h1>

              <p className="mt-7 max-w-xl text-base leading-7 text-[var(--brand-surface-muted)] sm:text-lg">
                Gather every photo and video from your guests into a stunning
                digital album, ready to share in a live slideshow — no apps,
                no hassle, so simple even grandma will use it.
              </p>

              <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                {/* Primary CTA — buttonVariants avoids the <Link><Button> nesting issue */}
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "w-full rounded-full bg-[var(--highlight)] px-8 py-5 text-sm font-bold text-[var(--highlight-foreground)] shadow-lg transition-transform hover:scale-105 hover:bg-[var(--highlight-hover)] active:scale-100 sm:w-auto"
                  )}
                >
                  Create your event
                  <span className="ml-2">↗</span>
                </Link>

                {/* Secondary — plain text link, not a button */}
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold text-white/80 transition-colors hover:text-[var(--highlight)]"
                >
                  How it works
                  <span className="text-[var(--highlight)]">↓</span>
                </a>
              </div>

              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[var(--brand-surface-muted)]">
                <span className="flex items-center gap-1.5">
                  <span className="font-bold text-[var(--highlight)]">✓</span> No guest app
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="font-bold text-[var(--highlight)]">✓</span> Original-quality files
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="font-bold text-[var(--highlight)]">✓</span> One-time event pricing
                </span>
              </div>
            </div>

            {/* Right: photo collage — steep angles, polaroid borders */}
            <div className="relative h-[440px] w-full sm:h-[500px] lg:h-[560px]">
              {/* Center phone — floats vertically */}
              <div className="landing-float absolute left-1/2 top-1/2 z-10 w-[52%] max-w-[220px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[2rem] border-4 border-white shadow-2xl">
                <Image
                  src="/images/Hero Sections.webp"
                  alt="Guest upload app on phone"
                  width={440}
                  height={880}
                  priority
                  className="h-auto w-full object-cover"
                />
              </div>

              {/* Top-left: QR card, steep left lean */}
              <div className="landing-float landing-float-delay absolute left-[2%] top-[6%] z-20 w-[40%] max-w-[160px] -rotate-[18deg] overflow-hidden rounded-2xl border-4 border-white shadow-xl transition-transform duration-500 hover:rotate-0 hover:scale-105">
                <Image
                  src="/images/share with your guest.webp"
                  alt="QR code table card"
                  width={320}
                  height={320}
                  className="aspect-square h-auto w-full object-cover"
                />
              </div>

              {/* Top-right: gallery view, steep right lean */}
              <div className="absolute right-[2%] top-[4%] z-20 w-[40%] max-w-[150px] rotate-[22deg] overflow-hidden rounded-2xl border-4 border-white shadow-xl transition-transform duration-500 hover:rotate-0 hover:scale-105">
                <Image
                  src="/images/Enjoy all captured moments.webp"
                  alt="Photo gallery view"
                  width={300}
                  height={300}
                  className="aspect-square h-auto w-full object-cover"
                />
              </div>

              {/* Bottom-right: slideshow, moderate right lean */}
              <div className="landing-float absolute bottom-[6%] right-[0%] z-20 w-[48%] max-w-[190px] rotate-[14deg] overflow-hidden rounded-2xl border-4 border-white shadow-xl transition-transform duration-500 hover:rotate-0 hover:scale-105">
                <Image
                  src="/images/Display it all on a live slideshow.webp"
                  alt="Live event slideshow on TV"
                  width={380}
                  height={285}
                  className="aspect-[4/3] h-auto w-full object-cover"
                />
              </div>

              {/* Bottom-left: creation form, steep left lean */}
              <div className="absolute bottom-[8%] left-[3%] z-20 w-[38%] max-w-[145px] -rotate-[12deg] overflow-hidden rounded-2xl border-4 border-white/80 shadow-lg transition-transform duration-500 hover:rotate-0 hover:scale-105">
                <Image
                  src="/images/Create your event.webp"
                  alt="Event creation form"
                  width={290}
                  height={290}
                  className="aspect-square h-auto w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ─── MARQUEE — dark bg, keeps existing token classes ─── */}
        <div className="landing-marquee-mask overflow-hidden border-b border-white/10 bg-background py-5">
          <div className="flex w-max landing-marquee">
            {[1, 2].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center gap-12 px-6">
                {marqueeItems.map((item, i) => (
                  <div
                    key={`m${copy}-${i}`}
                    className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-white/50"
                  >
                    <Star className="h-3 w-3 fill-[var(--highlight)] text-[var(--highlight)]" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* ─── PROCESS STEPS — light section ─── */}
        <ProcessStepsStrip
          steps={processSteps}
          className="landing-section-light"
        />

        {/* ─── FEATURE HIGHLIGHT — light section ─── */}
        <FeatureHighlight
          heading="Event photo sharing made easy"
          subtext="Collect & share photos and videos with your guests in a breeze — setup is a breeze, and sharing is even easier."
          features={highlightFeatures}
          mockupLabel="Screenshot: shared gallery view with a grid of guest uploads"
          mockupSrc="/images/Event photo sharing made easy.webp"
          className="landing-section-light"
        />

        {/* ─── HOW IT WORKS — staggered card row, dark bg ─── */}
        <HowItWorksFlow
          heading="Hassle-free for you and your guests."
          subtext="From setup to the final download, here's the whole flow."
          steps={howItWorksSteps}
          variant="cards"
        />

        {/* ─── ALL YOU NEED — light section, bento grid ─── */}
        <AllYouNeedGrid
          heading="All you need for a perfect event"
          subtext="From digital albums to QR code templates — we've got it all covered."
          items={allYouNeedFeatures}
          className="landing-section-light"
          variant="bento"
        />

        {/* ─── FOR ANY OCCASION — editorial rows, dark bg ─── */}
        <section className="landing-reveal mx-auto max-w-5xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-white/40">
              For any occasion
            </div>
            <h2 className="mt-4 text-[clamp(2rem,4vw+1rem,3.75rem)] font-black leading-[1.05] tracking-tight text-white">
              Weddings, parties, conferences.{" "}
              <span className="text-[var(--highlight)]">Bring them on.</span>
            </h2>
          </div>

          <div className="mt-14 divide-y divide-white/10">
            {homeUseCases.map((useCase) => (
              <Link
                key={useCase.slug}
                href={`/for/${useCase.slug}`}
                className="group relative block py-10 md:py-12"
                aria-label={`Learn more about ${useCase.navLabel}`}
              >
                {/* Lime underline expands on hover */}
                <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-[var(--highlight)] transition-[width] duration-500 ease-out group-hover:w-full" />

                <div className="flex items-end justify-between gap-6">
                  <div>
                    <h3 className="text-[clamp(2.5rem,5vw+0.5rem,5rem)] font-black leading-none tracking-[-0.04em] text-white transition-colors duration-300 group-hover:text-[var(--highlight)]">
                      {useCase.navLabel}
                    </h3>
                    <p className="mt-2 text-base text-white/50 transition-colors duration-300 group-hover:text-white/70">
                      {useCase.subheadline}
                    </p>
                  </div>

                  <div className="shrink-0 translate-x-[-8px] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
                    <span className="text-3xl font-black text-[var(--highlight)]">→</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ─── STATS / CTA BANNER — full-bleed purple, no SocialProofPan ─── */}
        <section
          className="landing-reveal landing-brand-block bg-brand-surface px-6 py-20 text-white sm:px-12 sm:py-28 lg:px-24 lg:py-32"
          aria-label="Stats and CTA"
        >
          <div className="mx-auto max-w-5xl">
            {/* Big headline */}
            <div className="text-center">
              <h2 className="text-[clamp(2rem,5vw+0.5rem,4.5rem)] font-black leading-[0.95] tracking-[-0.04em] text-white">
                Every moment,{" "}
                <span className="text-[var(--highlight)]">captured.</span>
              </h2>
              <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-[var(--brand-surface-muted)]">
                From tiny backyard parties to grand celebrations — Snap2Snap
                collects every photo your guests take.
              </p>
            </div>

            {/* Three stat tiles */}
            <div className="mt-14 grid gap-6 sm:grid-cols-3">
              {[
                { value: stats.totalMedia, label: "moments snapped" },
                { value: stats.totalEvents, label: "events created" },
                { value: stats.totalHosts, label: "happy hosts" },
              ].map(({ value, label }) => (
                <div
                  key={label}
                  className="rounded-[2rem] border border-white/10 bg-white/5 px-6 py-8 text-center backdrop-blur-sm"
                >
                  <div className="text-[clamp(2.25rem,4vw,3.5rem)] font-black leading-none text-white">
                    <CountUp value={value} />
                    <span className="text-[var(--highlight)]">+</span>
                  </div>
                  <div className="mt-3 text-sm font-medium text-[var(--brand-surface-muted)]">
                    {label}
                  </div>
                </div>
              ))}
            </div>

            {/* CTAs */}
            <div className="mt-12 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "rounded-full bg-[var(--highlight)] px-8 py-5 text-sm font-bold text-[var(--highlight-foreground)] shadow-lg transition-transform hover:scale-105 hover:bg-[var(--highlight-hover)]"
                )}
              >
                Create your event
                <span className="ml-2">↗</span>
              </Link>
              <Link
                href="/pricing"
                className="py-3 px-4 text-sm font-semibold text-[var(--brand-surface-muted)] transition-colors hover:text-white"
              >
                See pricing →
              </Link>
            </div>
          </div>
        </section>

        {/* ─── TESTIMONIALS — light section ─── */}
        <TestimonialsRow
          heading="Don't just take our word for it"
          subtext="Trusted by thousands of hosts worldwide"
          testimonials={defaultTestimonials}
          className="landing-section-light"
        />

        {/* ─── COMPARISON — dark bg ─── */}
        <ComparisonList
          heading="We take event photo sharing"
          emphasis="seriously"
          subtext="Don't settle for less — ensure a seamless and easy photo experience for you and your guests."
          collageLabel="Photo collage: mix of guest-uploaded event photos"
          collageSrc="/images/We take event photo sharing seriously.webp"
          oursLabel="Snap2Snap"
          oursPoints={[
            "Effortless and smooth experience",
            "Beautifully designed digital albums",
            "Fast, live uploads",
            "Unlimited guests & participants",
            "Extensive customization options",
            "Set up and go — pay only for what you use",
          ]}
          othersPoints={[
            "Complex and tedious user interface",
            "Dated design with a generic look",
            "No live slideshow",
            "Limited guests & participants",
            "Limited or no customization",
            "Locked into a monthly plan",
          ]}
          cta={{ label: "Create your event", href: "/dashboard" }}
        />

        {/* ─── FAQ — dark bg ─── */}
        <FaqSplit
          heading="Questions?"
          note="Everything you need to know about the product. Can't find the answer you're looking for? Reach out through the chat bubble in the corner."
          faqs={defaultFaqs}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
