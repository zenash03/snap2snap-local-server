import type { LucideIcon } from "lucide-react";

export type AllYouNeedItem = {
  icon: LucideIcon;
  title: string;
  text: string;
};

export function AllYouNeedGrid({
  heading,
  subtext,
  items,
}: {
  heading: string;
  subtext: string;
  items: AllYouNeedItem[];
}) {
  return (
    <section className="landing-reveal mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-[clamp(2rem,4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight">
          {heading}
        </h2>
        <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">
          {subtext}
        </p>
      </div>

      <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.title}
              className="rounded-[2rem] border border-border bg-card p-8 shadow-sm transition duration-300 hover:-translate-y-1.5 hover:shadow-lg"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <Icon className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <h3 className="mt-6 text-base font-bold text-foreground">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm leading-6 text-muted-foreground">
                {item.text}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
