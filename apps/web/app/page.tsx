import Link from "next/link";
import Image from "next/image";
import { Camera, MessageSquare, MonitorPlay, Play, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";
import { AssetPlaceholder } from "@/components/marketing/asset-placeholder";
import { SocialProofPan } from "@/components/marketing/social-proof-pan";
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
      "Name your event, add a cover, and make the page feel like yours.",
    imageLabel: "Screenshot: event creation form (name, date, cover)",
    imageSrc: "/images/Create your event.webp",
  },
  {
    title: "Share it with your guests",
    description:
      "Guests can easily join or send photos and videos to your digital gallery by scanning the unique QR code, or using the shared URL — before, during, and after your event.",
    bullets: [
      "Share a link through email, SMS, chat apps",
      "Share a QR code on printed cards or signs",
      "No app downloads, no registrations needed",
    ],
    imageLabel: "Photo: printed table card + QR code",
    imageSrc: "/images/share with your guest.webp",
  },
  {
    title: "Display it all on a live slideshow",
    description:
      "Bring the gallery to life on a screen at your event — new uploads appear automatically as guests add them.",
    note: { label: "See real examples from other hosts", href: "/stories" },
    imageLabel: "Photo/video: TV screen showing live photo wall at an event",
    imageSrc: "/images/Display it all on a live slideshow.webp",
  },
  {
    title: "Enjoy all captured moments",
    description:
      "Every guest moment is captured in one shared album, organized and ready to relive.",
    bullets: [
      "Every moment is captured in one shared gallery",
      "Download everything in a single click, in original quality",
    ],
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

export default function LandingPage() {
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

  return (
    <div className="landing-shell min-h-screen overflow-hidden bg-background text-foreground">
      <PublicHeader />

      <main className="space-y-16 py-6 sm:py-8 lg:py-12">
        {/* Rounded Purple Hero Block */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <section className="landing-brand-block relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#642AEE] via-[#5A23DB] to-[#481AB0] px-6 py-14 text-white sm:px-12 sm:py-20 lg:px-16 lg:py-24 grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            {/* Decorative background subtle glow */}
            <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#C2F22C]/10 blur-3xl pointer-events-none" />
            <div className="absolute -left-24 -bottom-24 h-96 w-96 rounded-full bg-black/20 blur-3xl pointer-events-none" />

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs text-white/95">
                <span className="flex text-[var(--highlight)]">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </span>
                Loved by hosts everywhere
              </div>

              <h1 className="mt-6 max-w-2xl text-4xl font-extrabold tracking-[-0.04em] leading-[0.92] sm:text-5xl lg:text-[4.75rem] text-white">
                Easily collect photos from every guest at <span className="text-[var(--highlight)] font-black">your event.</span>
              </h1>

              <p className="mt-7 max-w-xl text-base leading-7 text-[var(--brand-surface-muted)] sm:text-lg">
                Gather every photo and video from your guests into a stunning
                digital album, ready to share in a live slideshow — no apps,
                no hassle, so simple even grandma will use it.
              </p>

              <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                <Link href="/dashboard" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className="w-full rounded-full bg-[var(--highlight)] text-[var(--highlight-foreground)] hover:bg-[var(--highlight-hover)] px-8 py-5 text-sm font-bold shadow-lg transition-transform hover:scale-105 active:scale-100 sm:w-auto"
                  >
                    Create your event
                    <span className="ml-2">↗</span>
                  </Button>
                </Link>

                <a
                  href="#how-it-works"
                  className="w-full sm:w-auto inline-flex items-center justify-center py-3 px-6 text-sm font-semibold text-white hover:text-[var(--highlight)] transition-colors"
                >
                  <Play className="mr-2 h-4 w-4 fill-current text-[var(--highlight)]" />
                  Watch how it works
                </a>
              </div>

              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[var(--brand-surface-muted)] font-medium">
                <span className="flex items-center gap-1.5">
                  <span className="text-[var(--highlight)] font-bold">✓</span> No guest app
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[var(--highlight)] font-bold">✓</span> Original-quality files
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[var(--highlight)] font-bold">✓</span> One-time event pricing
                </span>
              </div>
            </div>

            {/* Scattered visual thumbnails overlapping/floating */}
            <div className="relative h-[420px] w-full flex items-center justify-center sm:h-[480px] lg:h-[520px]">
              {/* Main Phone Mockup */}
              <div className="relative w-[65%] max-w-[260px] z-10 rounded-[2.25rem] overflow-hidden shadow-2xl border-4 border-white/10 landing-float bg-[#101010]">
                <Image
                  src="/images/Hero Sections.webp"
                  alt="Phone showing guest photo upload app"
                  width={520}
                  height={1040}
                  priority
                  className="w-full h-auto object-cover"
                />
              </div>

              {/* Floating Thumbnail 1: Table cards / QR Code */}
              <div className="absolute left-[5%] top-[12%] w-[42%] max-w-[160px] z-20 rounded-2xl overflow-hidden shadow-xl border border-white/10 -rotate-[8deg] landing-float landing-float-delay hover:rotate-0 hover:scale-105 transition-all duration-300">
                <Image
                  src="/images/share with your guest.webp"
                  alt="Printed QR code card on table"
                  width={320}
                  height={320}
                  className="w-full h-auto object-cover aspect-square"
                />
              </div>

              {/* Floating Thumbnail 2: Live slideshow */}
              <div className="absolute right-[5%] bottom-[12%] w-[48%] max-w-[180px] z-20 rounded-2xl overflow-hidden shadow-xl border border-white/10 rotate-[6deg] landing-float hover:rotate-0 hover:scale-105 transition-all duration-300">
                <Image
                  src="/images/Display it all on a live slideshow.webp"
                  alt="TV screen showing live event photo wall"
                  width={400}
                  height={300}
                  className="w-full h-auto object-cover aspect-[4/3]"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Slow horizontal marquee scrolling row */}
        <div className="landing-marquee-mask overflow-hidden border-y border-border py-4 bg-card/30">
          <div className="flex w-max landing-marquee">
            {/* First copy */}
            <div className="flex shrink-0 items-center gap-12 px-6">
              {marqueeItems.map((item, i) => (
                <div
                  key={`m1-${i}`}
                  className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground/85"
                >
                  <Star className="h-3 w-3 fill-primary text-primary" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            {/* Second copy */}
            <div className="flex shrink-0 items-center gap-12 px-6">
              {marqueeItems.map((item, i) => (
                <div
                  key={`m2-${i}`}
                  className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-muted-foreground/85"
                >
                  <Star className="h-3 w-3 fill-primary text-primary" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <ProcessStepsStrip steps={processSteps} />

        <FeatureHighlight
          heading="Event photo sharing made easy"
          subtext="Collect & share photos and videos with your guests in a breeze — setup is a breeze, and sharing is even easier."
          features={highlightFeatures}
          mockupLabel="Screenshot: shared gallery view with a grid of guest uploads"
          mockupSrc="/images/Event photo sharing made easy.webp"
        />

        <HowItWorksFlow
          heading="Hassle-free for you and your guests."
          subtext="From setup to the final download, here's the whole flow."
          steps={howItWorksSteps}
        />

        <AllYouNeedGrid
          heading="All you need for a perfect event"
          subtext="From digital albums to QR code templates — we've got it all covered."
          items={allYouNeedFeatures}
        />

        <section className="landing-reveal mx-auto max-w-5xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
              For any occasion
            </div>
            <h2 className="mt-4 text-3xl leading-tight sm:text-4xl">
              Event photo sharing for any occasion
            </h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">
              From intimate weddings to grand conferences, we&apos;ve got
              every moment covered.
            </p>
          </div>

          <div className="mt-14 divide-y divide-border border-y border-border">
            {homeUseCases.map((useCase) => {
              const Icon = useCase.icon;

              return (
                <Link
                  key={useCase.slug}
                  href={`/for/${useCase.slug}`}
                  className="group block py-8 md:py-10 transition-colors hover:bg-card/30 relative"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-4">
                    <div className="flex items-center gap-5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                        <Icon className="h-6 w-6" strokeWidth={1.5} />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                          {useCase.navLabel}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {useCase.subheadline}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end md:self-auto">
                      <span className="text-sm font-bold tracking-tight text-primary opacity-0 -translate-x-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-0">
                        Explore
                      </span>
                      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-105">
                        <span className="text-xl transition-transform duration-300 group-hover:translate-x-0.5">
                          →
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="landing-reveal px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="landing-brand-block mx-auto max-w-5xl rounded-[2.5rem] bg-brand-surface px-6 py-16 text-center text-white sm:px-10 sm:py-20 relative overflow-hidden">
            <h2 className="text-3xl leading-tight sm:text-4xl font-extrabold tracking-tight">
              <CountUp value={42006007} /> moments snapped &amp; shared by{" "}
              <CountUp value={1444522} /> unforgettable events
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-[var(--brand-surface-muted)]">
              From tiny backyard parties to intimate weddings — every moment,
              captured.
            </p>

            <SocialProofPan />

            <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link href="/dashboard">
                <Button
                  size="lg"
                  className="rounded-full bg-[var(--highlight)] text-[var(--highlight-foreground)] hover:bg-[var(--highlight-hover)] px-7 py-5 text-sm font-bold shadow-lg transition-transform hover:scale-105"
                >
                  Create your event
                  <span className="ml-2">↗</span>
                </Button>
              </Link>
              <Link
                href="/pricing"
                className="text-sm font-semibold text-[var(--brand-surface-muted)] hover:text-white transition-colors py-2 px-4"
              >
                More photos &amp; pricing →
              </Link>
            </div>
          </div>
        </section>

        <TestimonialsRow
          heading="Don't just take our word for it"
          subtext="Trusted by thousands of hosts worldwide"
          testimonials={defaultTestimonials}
        />

        <ComparisonList
          heading="We take event photo sharing"
          emphasis="seriously"
          subtext="Don't settle for less — ensure a seamless and easy photo experience for you and your guests."
          collageLabel="Photo collage: mix of guest-uploaded event photos"
          collageSrc="/images/We take event photo sharing seriously.webp"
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
