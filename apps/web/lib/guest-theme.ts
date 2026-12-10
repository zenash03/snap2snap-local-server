"use client";

import { useEffect } from "react";
import type { EventTemplate } from "@/lib/event-templates";
import { templateCssVars, templateDataAttributes } from "@/lib/event-templates";

/**
 * One place for the look of the guest pages (event page, upload popup,
 * camera, "My uploads"). Every class reads the design tokens, which the
 * event's template sets (see lib/event-templates.ts), so one set of classes
 * serves every template in light and dark.
 *
 * `light` is kept for callers that still pass it; the template decides now.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function guestTheme(_light?: boolean) {
  return {
    page: "text-foreground",
    muted: "text-muted-foreground",
    surface: "border-border bg-card",
    soft: "border-border bg-muted/60",
    divide: "divide-border",
    line: "border-border",
    tileBtn: "border-border bg-card text-foreground hover:bg-muted",
    // guest-cta: lets a theme reshape the main buttons (globals.css).
    cta: "guest-cta bg-primary text-primary-foreground hover:bg-primary/90",
    dialog: "border-border bg-card text-foreground",
    input:
      "border-input bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/20",
    progress: "bg-primary",
  };
}

export type GuestTheme = ReturnType<typeof guestTheme>;

/**
 * Puts the template's tokens and data attributes on <html> while the guest
 * page is open, so dialogs and menus (rendered into <body>) match the page.
 */
export function useGuestTemplateOnRoot(template: EventTemplate | null) {
  useEffect(() => {
    if (!template) return;
    const root = document.documentElement;
    const vars = templateCssVars(template);
    const attributes = templateDataAttributes(template);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    for (const [name, value] of Object.entries(attributes)) root.setAttribute(name, value);
    root.style.setProperty("color-scheme", template.mode);
    return () => {
      for (const name of Object.keys(vars)) root.style.removeProperty(name);
      for (const name of Object.keys(attributes)) root.removeAttribute(name);
      root.style.removeProperty("color-scheme");
    };
  }, [template]);
}
