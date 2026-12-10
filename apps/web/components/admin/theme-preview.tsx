"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { CameraIcon, HeartIcon, LayoutGridIcon, PlusIcon } from "lucide-react";
import { CollageFrameThumb, ImageFrameThumb } from "@/components/collage-frame-canvas";
import { COLLAGE_SIZES } from "@/lib/collage";
import { FRAME_DESIGNS, resolveFontFamily } from "@/lib/collage-frames";
import {
  framePaletteFor,
  templateCssVars,
  templateFontVar,
  themeToTemplate,
  type EventTemplate,
  type ThemeDefinition,
  type ThemeImageUrls,
} from "@/lib/event-templates";
import { cn } from "@/lib/utils";

const SAMPLE_NAMES = ["Kai", "Nina", "Tom", "Aisha", "Sam", "Leo"];
const MASONRY = ["aspect-[4/5]", "aspect-square", "aspect-[3/4]", "aspect-[4/5]", "aspect-[3/4]", "aspect-square"];

function buttonRadius(template: EventTemplate) {
  if (template.buttons === "square") return `calc(${template.radius} * 0.5)`;
  if (template.buttons === "rounded") return `calc(${template.radius} * 1.4)`;
  return "9999px";
}

/** The sample gallery in the theme's layout. */
function SampleGallery({ template }: { template: EventTemplate }) {
  const { layout, gap, showNames } = template.gallery;
  const gapClass = gap === "tight" ? "gap-1" : gap === "airy" ? "gap-3" : "gap-1.5";
  const tile = (i: number, aspect: string, rounded = true) => (
    <div
      className={cn("relative overflow-hidden", aspect, rounded && "rounded-lg")}
      style={{ background: `linear-gradient(135deg, var(--muted), color-mix(in oklch, var(--primary) 30%, var(--muted)))` }}
    >
      {showNames && layout !== "polaroid" && (
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1.5 pt-4 pb-1 text-[9px] font-semibold text-white">
          {SAMPLE_NAMES[i]}
        </span>
      )}
      <HeartIcon className="absolute right-1 bottom-1 size-3 text-white/80" />
    </div>
  );

  if (layout === "polaroid") {
    return (
      <div className={cn("grid grid-cols-2 px-1", gap === "tight" ? "gap-2" : "gap-3")}>
        {SAMPLE_NAMES.slice(0, 4).map((name, i) => (
          <div
            key={name}
            className={cn("bg-white p-1 pb-0.5 text-[#2A2A2A] shadow", i % 2 ? "rotate-1" : "-rotate-1")}
          >
            {tile(i, "aspect-square", false)}
            <p className="h-4 truncate pt-0.5 font-heading text-[10px]">{showNames ? name : ""}</p>
          </div>
        ))}
      </div>
    );
  }
  if (layout === "grid") {
    return (
      <div className={cn("grid grid-cols-3", gapClass)}>
        {SAMPLE_NAMES.map((name, i) => (
          <div key={name}>{tile(i, "aspect-square")}</div>
        ))}
      </div>
    );
  }
  return (
    <div className={cn("columns-2", gapClass)}>
      {SAMPLE_NAMES.map((name, i) => (
        <div key={name} className={cn("break-inside-avoid", gap === "tight" ? "mb-1" : gap === "airy" ? "mb-3" : "mb-1.5")}>
          {tile(i, MASONRY[i])}
        </div>
      ))}
    </div>
  );
}

/**
 * A phone-sized mock of the guest page and the theme's collage frames,
 * styled only by the theme (its tokens are scoped to this element).
 */
export function ThemePreview({
  theme,
  imageUrls,
  eventName = "Anna & Ben's Wedding",
}: {
  theme: ThemeDefinition;
  /** Loadable URLs for uploaded frame images. */
  imageUrls?: ThemeImageUrls | null;
  eventName?: string;
}) {
  const [lightAlbum, setLightAlbum] = useState(false);
  const template = useMemo(
    () => themeToTemplate(theme, lightAlbum ? "light" : "dark", imageUrls),
    [theme, lightAlbum, imageUrls]
  );
  const c = template.colors;
  const style: CSSProperties = {
    ...(templateCssVars(template) as CSSProperties),
    background: template.backdrop ? `${template.backdrop}, ${c.background}` : c.background,
    color: c.foreground,
    colorScheme: template.mode,
    fontFamily: templateFontVar(template.bodyFont),
    fontSynthesisWeight: "none",
  } as CSSProperties;
  const fonts = {
    heading: resolveFontFamily(`--ff-${template.headingFont}`, "serif"),
    body: resolveFontFamily(`--ff-${template.bodyFont}`, "sans-serif"),
  };
  const radius = buttonRadius(template);

  return (
    <div className="space-y-4">
      {theme.lightVariant && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={lightAlbum} onChange={(e) => setLightAlbum(e.target.checked)} />
          Show the light variant (album background set to light)
        </label>
      )}

      <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-[2rem] border-8 border-neutral-900 shadow-xl">
        <div style={style} className="h-[560px] space-y-3 overflow-y-auto px-3.5 pt-5 pb-4">
          <div className="text-center">
            <div className="font-heading text-2xl leading-tight font-bold">{eventName}</div>
            <div className="mt-1 text-xs text-muted-foreground">Saturday, 12 June 2027</div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-border rounded-2xl border border-border bg-card py-2.5 text-center">
            <div>
              <div className="font-heading text-lg font-bold">24</div>
              <div className="text-[10px] text-muted-foreground">Moments</div>
            </div>
            <div>
              <div className="font-heading text-lg font-bold">Open</div>
              <div className="text-[10px] text-muted-foreground">Uploads</div>
            </div>
          </div>
          <div className="flex gap-2">
            <span
              className="flex h-9 flex-1 items-center justify-center gap-1 bg-primary text-xs font-bold text-primary-foreground"
              style={{ borderRadius: radius }}
            >
              <PlusIcon className="size-3.5" /> Add photos
            </span>
            <span
              className="flex h-9 flex-1 items-center justify-center gap-1 border border-border bg-card text-xs font-bold"
              style={{ borderRadius: radius }}
            >
              <LayoutGridIcon className="size-3.5" /> Collage
            </span>
          </div>
          <SampleGallery template={template} />
          <div className="flex items-center justify-center gap-2 pt-1 text-[10px] text-muted-foreground">
            Camera shutter
            <span
              className="flex size-7 items-center justify-center rounded-full border-2 p-0.5"
              style={{
                borderColor:
                  template.shutter === "white"
                    ? `color-mix(in oklch, ${c.foreground} 75%, transparent)`
                    : `color-mix(in oklch, ${c.accent} 50%, transparent)`,
              }}
            >
              <span
                className="block size-full rounded-full"
                style={{ background: template.shutter === "white" ? "#fff" : c.accent }}
              />
            </span>
            <CameraIcon className="size-3.5" />
          </div>
        </div>
      </div>

      <div>
        <div className="mb-2 text-xs font-medium text-muted-foreground">
          Collage frames · starts with the {template.defaultFilter} filter
        </div>
        <div className="flex flex-wrap gap-3 rounded-xl bg-neutral-950 p-3">
          {template.frames.map((id) => (
            <div key={id} className="flex flex-col items-center gap-1 text-[11px] text-white/80">
              <CollageFrameThumb
                id={id}
                palette={framePaletteFor(template, id)}
                fonts={fonts}
                title={eventName}
                subtitle="12 June 2027"
                tagline={template.frameOptions[id]?.tagline}
                width={72}
              />
              {template.frameOptions[id]?.label ?? FRAME_DESIGNS[id].label}
            </div>
          ))}
          {template.imageFrames.map((frame) =>
            COLLAGE_SIZES.filter((size) => frame.images[size.id]).map((size) => {
              const image = frame.images[size.id]!;
              return (
                <div key={`${frame.key}-${size.id}`} className="flex flex-col items-center gap-1 text-[11px] text-white/80">
                  <ImageFrameThumb
                    url={image.url}
                    area={image.area}
                    aspect={size.height / size.width}
                    background={frame.background}
                    width={72}
                  />
                  {frame.label} · {size.label}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
