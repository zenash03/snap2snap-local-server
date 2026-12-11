import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";
import { FeatureHighlight } from "@/components/marketing/feature-highlight";
import { UseCaseHero } from "@/components/marketing/use-case-hero";
import { LandingHowItWorks } from "@/components/landing-page/landing-how-it-works";
import { AllYouNeedGrid } from "@/components/marketing/all-you-need-grid";
import { HighlightBanner } from "@/components/marketing/highlight-banner";
import { ComparisonList } from "@/components/marketing/comparison-list";
import { TestimonialsRow } from "@/components/marketing/testimonials-row";
import { FaqSplit } from "@/components/marketing/faq-split";
import {
  allYouNeedFeatures,
  defaultFaqs,
  defaultTestimonials,
  highlightIconRotation,
} from "@/lib/marketing-content";
import { marketingImages } from "@/lib/marketing-images";
import { useCases, type UseCase } from "@/lib/use-cases-data";
import { useCaseShowcase } from "@/lib/use-case-showcase";

export function UseCasePage({ useCase }: { useCase: UseCase }) {
  const Icon = useCase.icon;
  const labelLower = useCase.navLabel.toLowerCase();

  const highlightFeatures = useCase.features.map((feature, index) => ({
    icon: highlightIconRotation[index % highlightIconRotation.length],
    title: feature.title,
    text: feature.text,
  }));

  const showcase = useCaseShowcase(useCase.slug);
  const otherOccasions = useCases.filter((other) => other.slug !== useCase.slug);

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
          imageAlt={`Guests sharing photos at a ${labelLower} event`}
        />

        <FeatureHighlight
          heading={`All your ${labelLower} photos. None of the work.`}
          subtext={useCase.description}
          features={highlightFeatures}
          mockupLabel={`Shared gallery for a ${labelLower} event`}
          mockupSrc={marketingImages.gallery}
        />

        <LandingHowItWorks
          eventName={showcase.eventName}
          heading={
            <>
              Hassle-free {labelLower} photos{" "}
              <span className="text-[var(--highlight)]">for you and your guests.</span>
            </>
          }
          subtext="Four quick steps from your first click to a full album. Guests just scan and upload."
        />

        <AllYouNeedGrid
          variant="bento"
          heading={`Everything you need for perfect ${labelLower}`}
          subtext={`${useCase.navLabel} photo sharing with a digital album, live slideshow, QR code templates, and more — it's all here.`}
          items={allYouNeedFeatures}
          occasions={otherOccasions}
        />

        <HighlightBanner
          heading={`${useCase.navLabel} you'll never forget`}
          bullets={[
            "Live slideshow that updates in real time",
            "Every moment captured in a beautiful digital album",
            "No app required for guests",
          ]}
          cta={{ label: `Create your ${labelLower} event`, href: "/dashboard" }}
          secondaryCta={{ label: "See host stories", href: "/stories" }}
          mediaLabel={`Live slideshow on a screen at a ${labelLower} event`}
          mediaSrc={marketingImages.liveSlideshow}
        />

        <ComparisonList
          heading={`We take ${labelLower} photo sharing`}
          emphasis="seriously"
          subtext="Don't settle for less — ensure a seamless and easy photo experience for you and your guests."
          collageLabel={`Guest-uploaded photos from ${labelLower} events`}
          collageSrc={marketingImages.comparison}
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
          cta={{ label: `Collect your ${labelLower} photos`, href: "/dashboard" }}
        />

        <TestimonialsRow
          heading={`Hear it from hosts like you`}
          subtext="What hosts say after their event."
          readMore={{ label: "Read host stories", href: "/stories" }}
          testimonials={defaultTestimonials}
          className="landing-section-light"
        />

        <FaqSplit
          heading="Frequently asked questions"
          note={`Still have questions about ${labelLower} photo sharing? Reach out through the chat bubble in the corner.`}
          faqs={defaultFaqs}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
