import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Camera, Check, Images, MessageSquare, MonitorPlay, QrCode, Sparkles, Star, Upload } from "lucide-react";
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
import { LandingHowItWorks } from "@/components/landing-page/landing-how-it-works";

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
    <div className="landing-shell min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicHeader />

      <main>
        {/* ─── HERO — full-bleed, dark/purple, editorial collage ─── */}
        <section
          id="top"
          aria-labelledby="hero-title"
          className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-14 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14 lg:pb-24 lg:pt-16"
        >
          {/* ── Left: copy ── */}
          <div className="relative z-[1]">

            {/* Eyebrow pill */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[10px] font-semibold tracking-[0.08em] text-white/85 sm:text-[11px]">
              <span aria-hidden="true" className="size-2 rounded-full bg-[var(--highlight)]" />
              Free to start · no guest app required
            </div>

            {/* Headline */}
            <h1
              id="hero-title"
              className="max-w-[12ch] text-[clamp(2.75rem,6.2vw,4.5rem)] font-semibold leading-[0.97] tracking-[-0.065em] text-white"
            >
              Every guest&apos;s photos,
              <span className="mt-1 block font-normal italic tracking-[-0.055em] text-[var(--highlight)]">
                in one album.
              </span>
            </h1>

            {/* Description */}
            <p className="mt-6 max-w-[31rem] text-base leading-7 text-white/75 sm:text-lg sm:leading-8">
              Guests scan a QR code and upload from their phone. Nothing to
              install, nothing to sign up for. You get one shared album and a
              live slideshow.
            </p>

            {/* CTAs */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href={"/login"}
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--highlight)] px-6 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
              >
                Create your event
                <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
              >
                How it works ↓
              </a>
            </div>

            {/* Assurances */}
            <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-white/75">
              {[
                "No need Install App",
                "Original-quality files",
                "One-time pricing, no subscription",
              ].map((assurance) => (
                <li key={assurance} className="inline-flex items-center gap-1.5">
                  <Check aria-hidden="true" className="size-3.5 text-[var(--highlight)]" />
                  {assurance}
                </li>
              ))}
            </ul>
          </div>

          {/* ── Right: single photo with overlays ── */}
          <div className="relative mx-auto w-full max-w-[640px] lg:ml-auto">
            {/* Decorative blobs */}
            <div aria-hidden="true" className="absolute -right-5 -top-5 size-24 rounded-full bg-[#642AEE]/45 sm:-right-7 sm:-top-7 sm:size-36" />
            <div aria-hidden="true" className="absolute -bottom-6 -left-5 size-28 rounded-full border border-[var(--highlight)]/45 sm:-bottom-8 sm:-left-8 sm:size-40" />

            {/* Photo card */}
            <div className="relative aspect-[0.96] overflow-hidden rounded-[2rem] bg-[#302837] shadow-[0_30px_80px_-28px_rgba(0,0,0,0.75)] sm:aspect-[1.12] sm:rounded-[2.5rem]">
              <Image
                src="/images/Event photo sharing made easy.webp"
                alt="Guest gallery on a phone — photos from a real event"
                fill
                priority
                sizes="(max-width: 768px) 100vw, 54vw"
                className="object-cover"
              />

              {/* Gradient scrim */}
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#101010]/75 via-transparent to-[#101010]/15" />

              {/* Top floating badge — guest flow steps */}
              <div
                role="group"
                aria-label="How guests join"
                className="absolute left-3 right-3 top-3 rounded-2xl border border-white/20 bg-[#16111d]/85 p-3 text-white shadow-lg backdrop-blur-md sm:left-5 sm:right-auto sm:top-5 sm:w-[18rem]"
              >
                <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-white/65">
                  How guests join
                </p>
                <div className="flex items-center justify-between gap-1.5">
                  {[
                    { Icon: QrCode, label: "Scan QR" },
                    { Icon: Upload, label: "Upload" },
                    { Icon: Images, label: "Gallery" },
                  ].map(({ Icon, label }) => (
                    <span key={label} className="inline-flex items-center gap-1.5 text-[10px] font-semibold sm:text-xs">
                      <Icon aria-hidden="true" className="size-3.5 text-[var(--highlight)]" />
                      {label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Bottom caption overlay */}
              <div className="absolute bottom-5 left-5 right-5 text-white sm:bottom-7 sm:left-7 sm:right-7">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75">
                  Shared album
                </p>
                <p className="mt-2 max-w-[18rem] text-2xl font-medium leading-tight tracking-[-0.04em] sm:text-3xl">
                  Every angle, from every guest.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="landing-marquee-mask overflow-hidden border-b border-white/10 bg-background py-5">
            <div className="flex w-max landing-marquee">
              {[1, 2].map((copy) => (
                <div key={copy} className="flex shrink-0 items-center gap-12 px-6">
                  {marqueeItems.map((item, i) => (
                    <div
                      key={`m${copy}-${i}`}
                      className="flex items-center gap-2.5 text-[13px] font-bold uppercase tracking-wider text-white/70"
                    >
                      <Star className="h-3 w-3 fill-[var(--highlight)] text-[var(--highlight)]" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <LandingHowItWorks />

        <AllYouNeedGrid
          variant="bento"
          heading="All you need for a perfect event"
          subtext="From digital albums to QR code templates — we've got it all covered."
          items={allYouNeedFeatures}
          occasions={homeUseCases}  
        />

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
        <div className="hidden">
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
        </div>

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
