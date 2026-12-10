"use client";

import { CheckIcon, LockIcon } from "lucide-react";
import {
  EVENT_TEMPLATES,
  templateFontVar,
  type EventTemplate,
  type EventTemplateId,
} from "@/lib/event-templates";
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
        style={{ fontFamily: templateFontVar(template.headingFont) }}
      >
        {eventName?.trim() || "Your event"}
      </span>
      <span className="h-1 w-10 rounded-full" style={{ background: c.muted, opacity: 0.45 }} />
      <span className="mt-0.5 flex gap-1">
        <span className="h-3.5 w-9 rounded-full" style={{ background: c.accent }} />
        <span className="h-3.5 w-7 rounded-full border" style={{ background: c.surface, borderColor: c.border }} />
      </span>
      <span className="mt-1 grid w-4/5 grid-cols-3 gap-0.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="aspect-square rounded-[3px]" style={{ background: c.soft }} />
        ))}
      </span>
    </div>
  );
}

/** Templates every plan may use; the rest need Premium or Pro. */
export const FREE_TEMPLATE_IDS: readonly EventTemplateId[] = ["classic"];

export function EventTemplatePicker({
  value,
  onChange,
  eventName,
  locked = false,
  className,
}: {
  value: EventTemplateId;
  onChange: (id: EventTemplateId) => void;
  eventName?: string;
  /** When true, only the free templates can be picked; the others show as Premium. */
  locked?: boolean;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label="Design template" className={cn("grid grid-cols-2 gap-2.5 sm:grid-cols-3", className)}>
      {EVENT_TEMPLATES.map((template) => {
        const selected = template.id === value;
        const unavailable = locked && !FREE_TEMPLATE_IDS.includes(template.id);
        return (
          <button
            key={template.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-disabled={unavailable || undefined}
            title={unavailable ? "Available on Premium and Pro" : undefined}
            onClick={() => {
              if (!unavailable) onChange(template.id);
            }}
            className={cn(
              "group relative overflow-hidden rounded-xl border text-left transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? "border-primary ring-2 ring-primary" : "border-border",
              unavailable ? "cursor-not-allowed" : !selected && "hover:shadow-md"
            )}
          >
            <EventTemplatePreview
              template={template}
              eventName={eventName}
              className={unavailable ? "opacity-60 saturate-50" : undefined}
            />
            <div className="border-t border-border bg-card px-2.5 py-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-xs font-semibold text-foreground">{template.name}</span>
                {unavailable && (
                  <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    <LockIcon className="size-2.5" />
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
