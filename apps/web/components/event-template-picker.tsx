"use client";

import { CheckIcon, SparklesIcon } from "lucide-react";
import { useMemo } from "react";
import { templateFontVar, themeToTemplate, type EventTemplate } from "@/lib/event-templates";
import { useEventThemes } from "@/lib/use-event-themes";
import { cn } from "@/lib/utils";

/** A tiny mock of the guest page in a template's colours and heading font. */
export function EventTemplatePreview({
  template,
  eventName,
  className,
}: {
  template: EventTemplate;
  eventName?: string;
  className?: string;
}) {
  const c = template.colors;
  const buttonRadius = template.buttons === "square" ? 2 : template.buttons === "rounded" ? 4 : 9999;
  const polaroid = template.gallery.layout === "polaroid";
  return (
    <div
      aria-hidden
      className={cn("flex aspect-[4/3] flex-col items-center justify-center gap-1.5 px-2", className)}
      style={{
        background: template.backdrop ? `${template.backdrop}, ${c.background}` : c.background,
        color: c.foreground,
      }}
    >
      <span
        className="max-w-full truncate text-[13px] leading-tight font-bold"
        style={{ fontFamily: templateFontVar(template.headingFont), fontSynthesis: "none" }}
      >
        {eventName?.trim() || "Your event"}
      </span>
      <span className="h-1 w-10 rounded-full" style={{ background: c.muted, opacity: 0.45 }} />
      <span className="mt-0.5 flex gap-1">
        <span className="h-3.5 w-9" style={{ background: c.accent, borderRadius: buttonRadius }} />
        <span
          className="h-3.5 w-7 border"
          style={{ background: c.surface, borderColor: c.border, borderRadius: buttonRadius }}
        />
      </span>
      <span className={cn("mt-1 grid w-4/5 grid-cols-3", polaroid ? "gap-1" : "gap-0.5")}>
        {[0, 1, 2].map((i) =>
          polaroid ? (
            <span key={i} className="bg-white p-[2px] pb-[5px] shadow-sm" style={{ rotate: `${(i - 1) * 3}deg` }}>
              <span className="block aspect-square" style={{ background: c.soft }} />
            </span>
          ) : (
            <span
              key={i}
              className="aspect-square"
              style={{ background: c.soft, borderRadius: template.radius === "0.3rem" ? 1 : 3 }}
            />
          )
        )}
      </span>
    </div>
  );
}

export function EventTemplatePicker({
  value,
  onChange,
  eventName,
  paidActive = true,
  className,
}: {
  value: string;
  onChange: (id: string) => void;
  eventName?: string;
  /**
   * Whether the event's plan covers paid themes. When false they can still be
   * picked (and are saved), but carry a Premium badge: guests see them once
   * the event is on Premium or Pro.
   */
  paidActive?: boolean;
  className?: string;
}) {
  const themes = useEventThemes();
  const templates = useMemo(() => themes?.map((theme) => themeToTemplate(theme)) ?? null, [themes]);
  const gridClass = cn("grid grid-cols-2 gap-2.5 sm:grid-cols-3", className);

  if (!templates) {
    return (
      <div aria-busy aria-label="Loading designs" className={gridClass}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-border">
            <div className="aspect-[4/3] animate-pulse bg-muted" />
            <div className="space-y-1.5 border-t border-border bg-card px-2.5 py-2">
              <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-2.5 w-full animate-pulse rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label="Design template" className={gridClass}>
      {templates.map((template) => {
        const selected = template.id === value;
        const needsPlan = !paidActive && template.tier === "paid";
        return (
          <button
            key={template.id}
            type="button"
            role="radio"
            aria-checked={selected}
            title={needsPlan ? "Guests see this design once the event is on Premium or Pro" : undefined}
            onClick={() => onChange(template.id)}
            className={cn(
              "group relative overflow-hidden rounded-xl border text-left transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? "border-primary ring-2 ring-primary" : "border-border",
              !selected && "hover:shadow-md"
            )}
          >
            <EventTemplatePreview template={template} eventName={eventName} />
            <div className="border-t border-border bg-card px-2.5 py-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-xs font-semibold text-foreground">{template.name}</span>
                {needsPlan && (
                  <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    <SparklesIcon className="size-2.5" />
                    Premium
                  </span>
                )}
              </div>
              <div className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                {template.description}
              </div>
            </div>
            {selected && (
              <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <CheckIcon className="size-3.5" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
