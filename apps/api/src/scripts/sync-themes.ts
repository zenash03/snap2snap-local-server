/**
 * Copies the built-in themes (packages/shared/themes/*.json) into the
 * `event_themes` table. Run with `pnpm themes:sync`; Docker runs it on start.
 *
 * - A theme that isn't in the table yet is inserted as published.
 * - A stored built-in theme is updated only when the file's `version` is
 *   higher, so bump `version` whenever you change a theme file.
 * - The row's status (published/hidden) is never changed here: hiding a
 *   theme in admin survives later syncs.
 * - A custom theme with the same id as a built-in one is left alone.
 */
import "../load-env.js";
import { db } from "@app/shared/db";
import { eventThemes } from "@app/shared/schema";
import { loadBuiltinThemes } from "@app/shared/themes";
import { eq } from "drizzle-orm";

/** JSON with sorted keys: Postgres jsonb doesn't keep key order. */
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

async function main() {
  const themes = loadBuiltinThemes();
  const rows = await db
    .select({
      id: eventThemes.id,
      version: eventThemes.version,
      source: eventThemes.source,
      definition: eventThemes.definition,
    })
    .from(eventThemes);
  const stored = new Map(rows.map((row) => [row.id, row]));

  let added = 0;
  let updated = 0;
  for (const theme of themes) {
    const fields = {
      name: theme.name,
      description: theme.description,
      tier: theme.tier,
      version: theme.version,
      sortOrder: theme.sortOrder,
      definition: theme,
      updatedAt: new Date(),
      updatedBy: null,
    };
    const existing = stored.get(theme.id);
    if (!existing) {
      await db.insert(eventThemes).values({ id: theme.id, source: "builtin", status: "published", ...fields });
      added += 1;
      console.log(`+ ${theme.id} (v${theme.version})`);
    } else if (existing.source !== "builtin") {
      console.warn(`! ${theme.id}: a custom theme already uses this id; skipped`);
    } else if (theme.version > existing.version) {
      await db.update(eventThemes).set(fields).where(eq(eventThemes.id, theme.id));
      updated += 1;
      console.log(`↑ ${theme.id} (v${existing.version} → v${theme.version})`);
    } else if (stableJson(existing.definition) !== stableJson(theme)) {
      console.warn(`! ${theme.id}: the file changed but its version didn't; bump "version" to apply it`);
    }
  }
  console.log(`Themes synced: ${added} added, ${updated} updated, ${themes.length - added - updated} unchanged.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
