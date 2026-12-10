import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { BentoSpotlight } from "./bento-spotlight";
import {
  AlbumWallVisual,
  FeatureMiniStyles,
  FeatureMiniVisual,
  type FeatureVisualKind,
} from "./feature-mini-visuals";

export type AllYouNeedItem = {
  icon: LucideIcon;
  title: string;
  text: string;
  /** Bento only: the small animation shown on the tile. */
  visual?: FeatureVisualKind;
};

export type Occasion = {
  slug: string;
  navLabel: string;
  subheadline: string;
  /** optional photo for this occasion; falls back to the shared GRID_PHOTOS */
  imageSrc?: string;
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
     │   HERO    │ O1 │ F  │
     │  (2 × 2)  ├────┼────┤
     │           │ F  │ F  │
     ├────┬──────┴────┼────┤
     │ F  │ O2 (wide) │ F  │
     ├────┼────┬──────┼────┤
     │ O3 │ F  │  F   │ O4 │
     └────┴────┴──────┴────┘

   F  = feature tile, filled in the order of `items`.
   O# = occasion tile, filled in the order of `occasions`.
        If there are fewer occasions than slots, the spare slots
        show a plain photo instead.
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

/** Lift on hover; the spotlight follows the pointer (see BentoSpotlight). */
const HOVER =
  "transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(.22,.8,.24,1)] hover:-translate-y-1.5 hover:shadow-[0_24px_50px_-24px_rgba(0,0,0,0.65)] motion-reduce:transition-none motion-reduce:hover:translate-y-0";

function Spotlight({ strength = 0.22 }: { strength?: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      style={{
        background: `radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,${strength}), transparent 65%)`,
      }}
    />
  );
}

function PhotoTile({ photo, span }: { photo: number; span?: string }) {
  const { src, alt } = GRID_PHOTOS[photo % GRID_PHOTOS.length];

  return (
    <div data-tile className={cn(TILE, HOVER, "group", span)}>
      <img
        src={encodeURI(src)}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10" />
      <Spotlight strength={0.15} />
    </div>
  );
}

function OccasionTile({
  occasion,
  photo,
  span,
}: {
  occasion: Occasion;
  photo: number;
  span?: string;
}) {
  const src = occasion.imageSrc ?? GRID_PHOTOS[photo % GRID_PHOTOS.length].src;

  return (
    <Link
      data-tile
      href={`/for/${occasion.slug}`}
      aria-label={`Learn more about ${occasion.navLabel}`}
      className={cn(
        TILE,
        HOVER,
        "group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950",
        span,
      )}
    >
      <img
        src={encodeURI(src)}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/5" />
      <Spotlight strength={0.15} />
      <span className="absolute left-4 top-4 z-[2] hidden rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white ring-1 ring-white/25 backdrop-blur-md md:left-6 md:top-6 md:inline-block">
        Made for {occasion.navLabel.toLowerCase()}
      </span>

      <div className="absolute inset-x-0 bottom-0 z-[2] flex items-end justify-between gap-3 p-4 md:p-6">
        <div className="min-w-0">
          <h3 className="text-balance text-2xl font-black leading-none tracking-[-0.04em] text-white md:text-[clamp(1.75rem,2.4vw,2.75rem)]">
            {occasion.navLabel}
          </h3>
          <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/75 md:text-sm md:leading-6">
            {occasion.subheadline}
          </p>
        </div>

        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-neutral-950 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none md:size-10"
        >
          <ArrowUpRight className="size-4 md:size-5" strokeWidth={2} />
        </span>
      </div>
    </Link>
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
  const isDigitalAlbum = hero && (item.visual === "album" || item.title === "Digital album");

  return (
    <div
      data-tile
      className={cn(
        TILE,
        HOVER,
        "group flex flex-col justify-between",
        hero ? "p-6 md:p-9" : "p-5 md:p-7",
        span,
      )}
      style={{ backgroundColor: bg }}
    >
      {/* Subtle noise texture overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      <Spotlight />

      {/* Hero: guest photos drifting by; other tiles: a small animation */}
      {isDigitalAlbum ? (
        <AlbumWallVisual />
      ) : (
        item.visual && <FeatureMiniVisual kind={item.visual} fg={fg} />
      )}

      <div
        className={cn(
          "relative flex items-center justify-center transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transition-none",
          hero ? "h-14 w-14 rounded-2xl md:h-16 md:w-16" : "h-11 w-11 rounded-xl md:h-12 md:w-12 md:rounded-2xl",
          // the photo wall takes the hero tile's top
          isDigitalAlbum && "invisible",
        )}
        style={{ backgroundColor: chipBg }}
      >
        <Icon
          className={hero ? "h-7 w-7 md:h-8 md:w-8" : "h-5 w-5 md:h-6 md:w-6"}
          strokeWidth={1.75}
          style={{ color: chipFg }}
        />
      </div>

      <div className="relative z-[2]">
        {/* Small eyebrow label for the hero tile */}
        {isDigitalAlbum && (
          <span
            className="mb-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest"
            style={{ backgroundColor: chipBg, color: chipFg }}
          >
            <span className="size-1.5 rounded-full bg-current opacity-80" />
            Digital album
          </span>
        )}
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

function BentoGrid({
  items,
  occasions,
}: {
  items: AllYouNeedItem[];
  occasions: readonly Occasion[];
}) {
  let featureIdx = 0;

  return (
    <BentoSpotlight className="grid auto-rows-[12.5rem] grid-flow-dense grid-cols-2 gap-3 md:auto-rows-[14rem] md:grid-cols-4 md:gap-4 lg:auto-rows-[16rem]">
      <FeatureMiniStyles />
      {LAYOUT.map((slot, i) => {
        if (slot.kind === "photo") {
          const occasion = occasions[slot.photo];

          return occasion ? (
            <OccasionTile
              key={`occasion-${occasion.slug}`}
              occasion={occasion}
              photo={slot.photo}
              span={slot.span}
            />
          ) : (
            <PhotoTile key={`photo-${i}`} photo={slot.photo} span={slot.span} />
          );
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
    </BentoSpotlight>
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
  occasions = [],
  className,
  variant = "classic",
}: {
  heading: string;
  subtext: string;
  items: AllYouNeedItem[];
  /** bento only: occasion links shown in the photo tiles (max 4 by default layout) */
  occasions?: readonly Occasion[];
  className?: string;
  /** "bento" = feature tiles + occasion photo tiles (landing)
   *  "classic" = uniform icon cards (default, shared pages) */
  variant?: "classic" | "bento";
}) {
  return (
    <div className={cn(className)}>
      <section className="landing-reveal mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          {variant === "bento" && (
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--highlight)]/30 bg-[var(--highlight)]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--highlight)]">
              <span className="size-1.5 rounded-full bg-[var(--highlight)]" />
              Everything included
            </p>
          )}
          <h2 className="text-balance text-[clamp(2rem,4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight">
            {heading}
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            {subtext}
          </p>
        </div>

        <div className="mt-12 sm:mt-14">
          {variant === "bento" ? (
            <BentoGrid items={items} occasions={occasions} />
          ) : (
            <ClassicCards items={items} />
          )}
        </div>
      </section>
    </div>
  );
}