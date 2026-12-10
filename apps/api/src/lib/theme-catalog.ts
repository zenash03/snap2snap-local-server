import { db } from "@app/shared/db";
import { eventThemes } from "@app/shared/schema";
import {
  DEFAULT_THEME_ID,
  loadBuiltinThemes,
  validateTheme,
  type ThemeDefinition,
} from "@app/shared/themes";
import { canUseFeature, type PlanSubject } from "./event-limits.js";

export type ThemeStatus = "published" | "hidden" | "draft";

export type CatalogTheme = {
  definition: ThemeDefinition;
  status: ThemeStatus;
  source: "builtin" | "custom";
};

/** How long a loaded catalog is reused before the database is read again. */
const CACHE_MS = 30_000;

let builtins: Map<string, CatalogTheme> | null = null;
let cached: { themes: Map<string, CatalogTheme>; loadedAt: number } | null = null;
let lastErrorAt = 0;

function logOnce(message: string, error?: unknown) {
  if (Date.now() - lastErrorAt > 60_000) {
    lastErrorAt = Date.now();
    console.error(message, error ?? "");
  }
}

/** The themes bundled with the code: the fallback when the table is empty or unreachable. */
function builtinCatalog() {
  if (!builtins) {
    builtins = new Map(
      loadBuiltinThemes().map((definition) => [
        definition.id,
        { definition, status: "published" as const, source: "builtin" as const },
      ])
    );
  }
  return builtins;
}

function asStatus(value: string): ThemeStatus {
  return value === "hidden" || value === "draft" ? value : "published";
}

/**
 * Loads the theme catalog: built-in themes, overlaid by the rows of
 * `event_themes` (so admins can hide a built-in or add custom ones).
 * Rows that no longer pass validation are skipped rather than served.
 */
export async function loadThemeCatalog({ fresh = false } = {}) {
  if (!fresh && cached && Date.now() - cached.loadedAt < CACHE_MS) return cached.themes;

  const themes = new Map(builtinCatalog());
  try {
    const rows = await db
      .select({
        id: eventThemes.id,
        status: eventThemes.status,
        source: eventThemes.source,
        definition: eventThemes.definition,
      })
      .from(eventThemes);
    for (const row of rows) {
      const result = validateTheme(row.definition);
      if (!result.ok || result.theme.id !== row.id) {
        logOnce(`Skipping invalid theme "${row.id}"`, result.ok ? "id mismatch" : result.errors);
        continue;
      }
      themes.set(row.id, {
        definition: result.theme,
        status: asStatus(row.status),
        source: row.source === "custom" ? "custom" : "builtin",
      });
    }
  } catch (error) {
    logOnce("Failed to load event themes; using the built-in ones", error);
  }
  // The default theme can never disappear: every event falls back to it.
  const fallback = builtinCatalog().get(DEFAULT_THEME_ID)!;
  const stored = themes.get(DEFAULT_THEME_ID);
  if (!stored || stored.status !== "published") themes.set(DEFAULT_THEME_ID, fallback);

  cached = { themes, loadedAt: Date.now() };
  return themes;
}

/** Drops the cached catalog (after a sync or an admin edit). */
export function invalidateThemeCatalog() {
  cached = null;
}

function sortThemes(list: ThemeDefinition[]) {
  return list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

/** Themes organizers can pick, in display order. */
export async function publishedThemes() {
  const themes = await loadThemeCatalog();
  return sortThemes(
    [...themes.values()].filter((t) => t.status === "published").map((t) => t.definition)
  );
}

/** A published theme by id, or undefined when it doesn't exist or is hidden. */
export async function findPublishedTheme(id: string) {
  const theme = (await loadThemeCatalog()).get(id);
  return theme?.status === "published" ? theme.definition : undefined;
}

/** Whether a theme needs Premium/Pro. Unknown ids count as paid. */
export function themeRequiresPlan(theme: ThemeDefinition | undefined) {
  return !theme || theme.tier === "paid";
}

/**
 * The theme guests actually see for an event. Falls back to the default
 * theme when the stored one is missing or hidden, or when it's a paid theme
 * and the event isn't on a paid plan (the choice is kept for later).
 */
export async function resolveEventTheme(
  event: PlanSubject & { template?: string | null }
): Promise<ThemeDefinition> {
  const themes = await loadThemeCatalog();
  const fallback = themes.get(DEFAULT_THEME_ID)!.definition;
  const stored = event.template ? themes.get(event.template) : undefined;
  if (!stored || stored.status !== "published") return fallback;
  if (stored.definition.tier === "paid" && !canUseFeature(event, "customization")) return fallback;
  return stored.definition;
}
