import type { Guide } from "@/lib/guides-data";
import { GuideCard } from "@/components/guide-card";
import { SpotlightGroup } from "@/components/marketing/spotlight-group";

type RelatedGuidesProps = {
  guides: Guide[];
};

export function RelatedGuides({ guides }: RelatedGuidesProps) {
  if (guides.length === 0) {
    return null;
  }

  return (
    <section className="mt-16 border-t border-border pt-12">
      <h2 className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
        Keep reading
      </h2>

      <SpotlightGroup className="mt-8 grid gap-5 sm:grid-cols-2">
        {guides.map((guide) => (
          <div key={guide.slug}>
            <GuideCard guide={guide} />
          </div>
        ))}
      </SpotlightGroup>
    </section>
  );
}