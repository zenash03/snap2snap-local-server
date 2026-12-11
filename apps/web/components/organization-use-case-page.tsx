import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";
import { UseCaseHero } from "@/components/marketing/use-case-hero";
import { LandingHowItWorks } from "@/components/landing-page/landing-how-it-works";
import { TrustLogos } from "@/components/marketing/trust-logos";
import { FeatureImageGrid } from "@/components/marketing/feature-image-grid";
import { AllYouNeedGrid } from "@/components/marketing/all-you-need-grid";
import { TestimonialsRow } from "@/components/marketing/testimonials-row";
import { FaqSplit } from "@/components/marketing/faq-split";
import {
  defaultFaqs,
  defaultTestimonials,
  organizationFeatures,
} from "@/lib/marketing-content";
import { marketingImages } from "@/lib/marketing-images";
import type { UseCase } from "@/lib/use-cases-data";
import { useCaseShowcase } from "@/lib/use-case-showcase";

export function OrganizationUseCasePage({ useCase }: { useCase: UseCase }) {
  const Icon = useCase.icon;
  const labelLower = useCase.navLabel.toLowerCase();

  const whyFeatures = [
    {
      title: "Increase your brand visibility",
      text: `Display your gallery on screens or a live photo wall, with your logo, colors, and sponsors built right into the ${labelLower}.`,
      imageLabel: `Photo: branded live photo wall at a ${labelLower}`,
      imageSrc: marketingImages.liveSlideshow,
    },
    {
      title: "Engage your attendees",
      text: "Let people take part in the moment instead of just watching it — every upload keeps the room engaged.",
      imageLabel: "Photo: attendees uploading photos on their phones",
      imageSrc: marketingImages.guestPhone,
    },
    {
      title: "Go viral on social",
      text: "Guests can share any photo or video straight to social media, extending your event's reach for free.",
      imageLabel: "Photo/graphic: social share icons over an event photo",
      imageSrc: marketingImages.shareWithGuests,
    },
    {
      title: "Get real event content",
      text: "Every angle captured by the people who were actually there, ready to reuse in your own marketing.",
      imageLabel: "Photo collage: guest-uploaded content from a past event",
      imageSrc: marketingImages.comparison,
    },
  ];

  const showcase = useCaseShowcase(useCase.slug);

  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-background text-foreground">
      <PublicHeader />

      <main>
        <UseCaseHero
          icon={Icon}
          eyebrow={useCase.heroLabel}
          headline={useCase.headline}
          subheadline={useCase.subheadline}
          showcase={showcase}
          imageSrc={marketingImages.hero}
          imageAlt={`Attendees sharing photos at a ${labelLower} event`}
          cta={{ label: "Create your event", href: "/dashboard" }}
          assurances={["No app for attendees", "Your branding", "Free to start"]}
        />

        <TrustLogos
          label="Trusted by event teams everywhere"
          imageSrc={marketingImages.socialProof}
        />

        <FeatureImageGrid
          heading={`Why run your ${labelLower} on`}
          emphasis="Snap2Snap?"
          subtext="That's your chance to create a unique experience for your attendees and get more value out of every session."
          items={whyFeatures}
        />

        <LandingHowItWorks
          eventName={showcase.eventName}
          heading={
            <>
              Hassle-free for you{" "}
              <span className="text-[var(--highlight)]">and your attendees.</span>
            </>
          }
          subtext="Four quick steps from your first click to a full album. Attendees just scan and upload."
        />

        <AllYouNeedGrid
          heading={`What makes it great for ${labelLower}?`}
          subtext="Everything you need to run an engaging, well-branded event gallery."
          items={organizationFeatures}
        />

        <TestimonialsRow
          heading="Helping event organizers everywhere"
          subtext={`Teams that run ${labelLower} trust it to capture every moment.`}
          readMore={{ label: "Read host stories", href: "/stories" }}
          testimonials={defaultTestimonials}
          className="landing-section-light"
        />

        <div className="mx-auto max-w-7xl px-4 pb-8 text-center sm:px-6 lg:px-8">
          <Link
            href="/dashboard"
            className="btn-shine group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--highlight)] px-7 text-sm font-bold text-[var(--highlight-foreground)] transition-colors hover:bg-[var(--highlight-hover)]"
          >
            Create your event too
            <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        <FaqSplit
          heading="Frequently asked questions"
          note={`Still have questions about running a ${labelLower} gallery? Reach out through the chat bubble in the corner.`}
          faqs={defaultFaqs}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
