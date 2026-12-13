import { AssetPlaceholder } from "./asset-placeholder";
import { SpotlightGroup } from "./spotlight-group";

export type FeatureImageItem = {
  title: string;
  text: string;
  imageLabel: string;
  imageSrc?: string;
};

export function FeatureImageGrid({
  heading,
  emphasis,
  subtext,
  items,
}: {
  heading: string;
  emphasis?: string;
  subtext: string;
  items: FeatureImageItem[];
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
      <div data-reveal className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl leading-tight sm:text-4xl">
          {heading} {emphasis && <span className="text-primary">{emphasis}</span>}
        </h2>
        <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">
          {subtext}
        </p>
      </div>

      <SpotlightGroup className="mt-14 grid gap-5 sm:grid-cols-2">
        {items.map((item, index) => (
          <div key={item.title}>
          <div className="spot-card group h-full overflow-hidden rounded-[1.75rem] border border-border bg-card p-6">
            <span className="font-heading text-xs font-bold text-primary dark:text-[var(--highlight)]">0{index + 1}</span>
            <h3 className="text-base font-bold text-foreground">
              {item.title}
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {item.text}
            </p>
            {item.imageSrc ? (
              <div className="mt-5 h-[180px] overflow-hidden rounded-[1.25rem]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={encodeURI(item.imageSrc)}
                  alt={item.imageLabel}
                  className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-110 motion-reduce:transition-none"
                />
              </div>
            ) : (
              <AssetPlaceholder label={item.imageLabel} className="mt-5 min-h-[140px]" />
            )}
          </div>
          </div>
        ))}
      </SpotlightGroup>
    </section>
  );
}
