"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { CLASSIC_THEME, type ThemeDefinition } from "@/lib/event-templates";

let request: Promise<ThemeDefinition[]> | null = null;

/** Loads the published themes once per page load (shared by every picker). */
export function loadEventThemes() {
  request ??= apiFetch<{ themes: ThemeDefinition[] }>("/themes")
    .then((res) => (res.themes.length ? res.themes : [CLASSIC_THEME]))
    .catch(() => {
      request = null; // try again next time
      return [CLASSIC_THEME];
    });
  return request;
}

/** The themes organizers can pick, or null while loading. */
export function useEventThemes() {
  const [themes, setThemes] = useState<ThemeDefinition[] | null>(null);
  useEffect(() => {
    let active = true;
    void loadEventThemes().then((list) => {
      if (active) setThemes(list);
    });
    return () => {
      active = false;
    };
  }, []);
  return themes;
}
