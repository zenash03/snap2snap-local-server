import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type AllYouNeedItem = {
  icon: LucideIcon;
  title: string;
  text: string;
};

/* ─── Tones ──────────────────────────────────────────────────────────────── */

type Tone = "purple" | "lime" | "subtle" | "orange" | "pink";

const TONES: Record<
  Tone,
  { bg: string; fg: string; muted: string; chipBg: string; chipFg: string }
> = {
  purple: {
    bg: "#642AEE",
    fg: "#FFFFFF",
    muted: "rgba(255,255,255,0.78)",
    chipBg: "rgba(255,255,255,0.16)",
    chipFg: "#FFFFFF",
  },
  lime: {
    bg: "#C2F22C",
    fg: "#101010",
    muted: "rgba(16,16,16,0.68)",
    chipBg: "rgba(16,16,16,0.1)",
    chipFg: "#101010",
  },
  subtle: {
    bg: "#F0EDFF",
    fg: "#101010",
    muted: "rgba(16,16,16,0.62)",
    chipBg: "rgba(100,42,238,0.12)",
    chipFg: "#642AEE",
  },
  orange: {
    bg: "#FF5533",
    fg: "#FFFFFF",
    muted: "rgba(255,255,255,0.8)",
    chipBg: "rgba(255,255,255,0.18)",
    chipFg: "#FFFFFF",
  },
  pink: {
    bg: "#FF3EB5",
    fg: "#FFFFFF",
    muted: "rgba(255,255,255,0.82)",
    chipBg: "rgba(255,255,255,0.18)",
    chipFg: "#FFFFFF",
  },
};

/* ─── Photos ─────────────────────────────────────────────────────────────── */

const GRID_PHOTOS: { src: string; alt: string }[] = [
  {
    src: "/images/guest holding phone at the event.webp",
    alt: "Guest holding phone and uploading a photo at the event",
  },
  {
    src: "/images/share with your guest.webp",
    alt: "Printed QR code table card at a wedding reception",
  },
  {
    src: "/images/Display it all on a live slideshow.webp",
    alt: "Live photo slideshow on a screen at an event",
  },
  {
    src: "/images/Enjoy all captured moments.webp",
    alt: "Shared photo gallery showing captured moments",
  },
];

/* ─── Bento layout ───────────────────────────────────────────────────────────
   Fixed (no shuffle) so server and client render the same markup.
   Desktop (4 columns):

     ┌───────────┬────┬────┐
     │   HERO    │ P1 │ F  │
     │  (2 × 2)  ├────┼────┤
     │           │ F  │ F  │
     ├────┬──────┴────┼────┤
     │ F  │  P2 wide  │ F  │
     ├────┼────┬──────┼────┤
     │ P3 │ F  │  F   │ P4 │
     └────┴────┴──────┴────┘

   Features fill their slots in the order of the `items` prop,
   so put the most important item first: it becomes the hero tile.
   ─────────────────────────────────────────────────────────────────────────── */

type Slot =
  | { kind: "feature"; tone: Tone; span?: string; hero?: boolean }
  | { kind: "photo"; photo: number; span?: string };

const LAYOUT: Slot[] = [
  { kind: "feature", tone: "purple", span: "col-span-2 row-span-2", hero: true },
  { kind: "photo",   photo: 0 },
  { kind: "feature", tone: "lime" },
  { kind: "feature", tone: "orange" },
  { kind: "feature", tone: "subtle" },
  { kind: "feature", tone: "pink" },
  { kind: "photo",   photo: 1, span: "col-span-2" },
  { kind: "feature", tone: "orange" },
  { kind: "photo",   photo: 2 },
  { kind: "feature", tone: "lime" },
  { kind: "feature", tone: "subtle" },
  { kind: "photo",   photo: 3 },
];

/* ─── Tiles ──────────────────────────────────────────────────────────────── */

const TILE = "relative overflow-hidden rounded-[1.5rem] md:rounded-[1.75rem]";

function PhotoTile({ photo, span }: { photo: number; span?: string }) {
  const { src, alt } = GRID_PHOTOS[photo % GRID_PHOTOS.length];

  return (
    <div className={cn(TILE, "group", span)}>
      <img
        src={encodeURI(src)}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-black/5" />
    </div>
  );
}

function FeatureTile({
  item,
  tone,
  span,
  hero,
}: {
  item: AllYouNeedItem;
  tone: Tone;
  span?: string;
  hero?: boolean;
}) {
  const { bg, fg, muted, chipBg, chipFg } = TONES[tone];
  const Icon = item.icon;

  return (
    <div
      className={cn(
        TILE,
        "flex flex-col justify-between",
        hero ? "p-6 md:p-9" : "p-5 md:p-7",
        span,
      )}
      style={{ backgroundColor: bg }}
    >
      <div
        className={cn(
          "relative flex items-center justify-center",
          hero
            ? "h-14 w-14 rounded-2xl md:h-16 md:w-16"
            : "h-11 w-11 rounded-xl md:h-12 md:w-12 md:rounded-2xl",
        )}
        style={{ backgroundColor: chipBg }}
      >
        <Icon
          className={hero ? "h-7 w-7 md:h-8 md:w-8" : "h-5 w-5 md:h-6 md:w-6"}
          strokeWidth={1.75}
          style={{ color: chipFg }}
        />
      </div>

      <div className="relative">
        <h3
          className={cn(
            "text-balance font-bold leading-tight tracking-tight",
            hero ? "text-2xl md:text-4xl" : "text-xl md:text-2xl",
          )}
          style={{ color: fg }}
        >
          {item.title}
        </h3>
        <p
          className={cn(
            "mt-2 text-pretty",
            hero
              ? "max-w-sm text-sm leading-6 md:mt-3 md:text-base md:leading-7"
              : "text-sm leading-6 md:text-[15px] md:leading-6",
          )}
          style={{ color: muted }}
        >
          {item.text}
        </p>
      </div>
    </div>
  );
}

/* ─── Bento grid ─────────────────────────────────────────────────────────── */

function BentoGrid({ items }: { items: AllYouNeedItem[] }) {
  let featureIdx = 0;

  return (
    <div className="grid auto-rows-[12.5rem] grid-flow-dense grid-cols-2 gap-3 md:auto-rows-[14rem] md:grid-cols-4 md:gap-4 lg:auto-rows-[16rem]">
      {LAYOUT.map((slot, i) => {
        if (slot.kind === "photo") {
          return <PhotoTile key={`photo-${i}`} photo={slot.photo} span={slot.span} />;
        }

        const item = items[featureIdx++];
        if (!item) return null;

        return (
          <FeatureTile
            key={`feat-${i}`}
            item={item}
            tone={slot.tone}
            span={slot.span}
            hero={slot.hero}
          />
        );
      })}
    </div>
  );
}

/* ─── Classic card grid (shared pages) ───────────────────────────────────── */

function ClassicCards({ items }: { items: AllYouNeedItem[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.title}
            className="rounded-[1.75rem] border border-border bg-card p-7 transition-shadow duration-300 hover:shadow-lg motion-reduce:transition-none"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
              <Icon className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h3 className="mt-6 text-balance text-lg font-bold tracking-tight text-foreground">
              {item.title}
            </h3>
            <p className="mt-2 text-pretty text-sm leading-6 text-muted-foreground">
              {item.text}
            </p>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Public component ───────────────────────────────────────────────────── */

export function AllYouNeedGrid({
  heading,
  subtext,
  items,
  className,
  variant = "classic",
}: {
  heading: string;
  subtext: string;
  items: AllYouNeedItem[];
  className?: string;
  /** "bento" = mixed photo + feature grid (landing)
   *  "classic" = uniform icon cards (default, shared pages) */
  variant?: "classic" | "bento";
}) {
  return (
    <div className={cn(className)}>
      <section className="landing-reveal mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance text-[clamp(2rem,4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight">
            {heading}
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            {subtext}
          </p>
        </div>

        <div className="mt-12 sm:mt-14">
          {variant === "bento" ? (
            <BentoGrid items={items} />
          ) : (
            <ClassicCards items={items} />
          )}
        </div>
      </section>
    </div>
  );
}
