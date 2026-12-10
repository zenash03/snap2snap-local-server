/**
 * Admin: event themes. Built-in themes (from the repo's JSON files) can be
 * published or hidden; custom themes are created, edited and deleted here.
 * To change a built-in theme's design, duplicate it as a custom theme or
 * edit its JSON file (the sync would overwrite edits made here otherwise).
 */
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { jwt } from "hono/jwt";
import { zValidator } from "@hono/zod-validator";
import { count, eq } from "drizzle-orm";
import { db } from "@app/shared/db";
import { events, eventThemes } from "@app/shared/schema";
import { DEFAULT_THEME_ID, validateTheme, type ThemeDefinition } from "@app/shared/themes";
import {
  adminThemeCreateSchema,
  adminThemeDefinitionSchema,
  adminThemeStatusUpdateSchema,
} from "@app/shared/validators";
import { requireAdmin } from "../lib/admin-auth.js";
import { invalidateThemeCatalog, loadThemeCatalog, type ThemeStatus } from "../lib/theme-catalog.js";
import {
  FrameImageError,
  prepareFrameImage,
  storeFrameImage,
  THEME_ASSET_MAX_BYTES,
  themeImageUrls,
} from "../lib/theme-assets.js";
import { getSignedReadUrl } from "../lib/r2.js";

const JWT_SECRET = process.env.JWT_SECRET || "";
const authenticate = jwt({ secret: JWT_SECRET, alg: "HS256" });


/** How many events have each theme saved. */
async function eventCounts() {
  const rows = await db
    .select({ template: events.template, total: count() })
    .from(events)
    .groupBy(events.template);
  return new Map(rows.map((row) => [row.template, Number(row.total)]));
}

async function storedRow(id: string) {
  const [row] = await db
    .select({
      id: eventThemes.id,
      source: eventThemes.source,
      status: eventThemes.status,
      version: eventThemes.version,
      updatedAt: eventThemes.updatedAt,
    })
    .from(eventThemes)
    .where(eq(eventThemes.id, id));
  return row;
}

function rowFields(theme: ThemeDefinition) {
  return {
    name: theme.name,
    description: theme.description,
    tier: theme.tier,
    version: theme.version,
    sortOrder: theme.sortOrder,
    definition: theme,
  };
}

async function themeDetail(id: string) {
  const entry = (await loadThemeCatalog({ fresh: true })).get(id);
  if (!entry) return null;
  const row = await storedRow(id);
  const counts = await eventCounts();
  return {
    id,
    status: entry.status,
    source: entry.source,
    isDefault: id === DEFAULT_THEME_ID,
    eventCount: counts.get(id) ?? 0,
    updatedAt: row?.updatedAt ?? null,
    definition: entry.definition,
    imageUrls: await themeImageUrls(entry.definition),
  };
}

export const adminThemeRoutes = new Hono()
  .use("*", async (c, next) => {
    try {
      await authenticate(c, next);
    } catch (error) {
      if (error instanceof HTTPException) return c.json({ error: "Unauthorized" }, 401);
      throw error;
    }
  })
  .get("/", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const catalog = await loadThemeCatalog({ fresh: true });
    const counts = await eventCounts();
    const themes = [...catalog.values()]
      .sort(
        (a, b) =>
          a.definition.sortOrder - b.definition.sortOrder ||
          a.definition.name.localeCompare(b.definition.name)
      )
      .map(async (entry) => ({
        id: entry.definition.id,
        name: entry.definition.name,
        description: entry.definition.description,
        tier: entry.definition.tier,
        version: entry.definition.version,
        status: entry.status,
        source: entry.source,
        isDefault: entry.definition.id === DEFAULT_THEME_ID,
        eventCount: counts.get(entry.definition.id) ?? 0,
        definition: entry.definition,
        imageUrls: await themeImageUrls(entry.definition),
      }));
    return c.json({ themes: await Promise.all(themes) });
  })
  .post("/validate", zValidator("json", adminThemeDefinitionSchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;
    const result = validateTheme(c.req.valid("json").definition);
    return c.json(
      result.ok
        ? { ok: true, theme: result.theme, imageUrls: await themeImageUrls(result.theme) }
        : { ok: false, errors: result.errors }
    );
  })
  /**
   * Upload a frame image (raw PNG body). Checks its size, finds the
   * transparent photo window and stores it; returns the src to put in a
   * theme's image frame, with the window it found.
   */
  .post("/assets", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const body = Buffer.from(await c.req.arrayBuffer());
    if (!body.length) return c.json({ error: "Choose a PNG to upload" }, 400);
    if (body.length > THEME_ASSET_MAX_BYTES) return c.json({ error: "The image is over 5 MB. Export it smaller." }, 413);
    try {
      const { png, info } = await prepareFrameImage(body);
      const src = await storeFrameImage(png);
      return c.json({ src, url: await getSignedReadUrl(src), ...info }, 201);
    } catch (error) {
      if (error instanceof FrameImageError) return c.json({ error: error.message }, 400);
      throw error;
    }
  })
  .get("/:id", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;
    const theme = await themeDetail(c.req.param("id"));
    if (!theme) return c.json({ error: "Theme not found" }, 404);
    return c.json({ theme });
  })
  .post("/", zValidator("json", adminThemeCreateSchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const body = c.req.valid("json");
    const result = validateTheme(body.definition);
    if (!result.ok) return c.json({ error: "The theme has problems", errors: result.errors }, 400);

    const theme = result.theme;
    const catalog = await loadThemeCatalog({ fresh: true });
    if (catalog.has(theme.id) || (await storedRow(theme.id))) {
      return c.json({ error: `A theme with the id "${theme.id}" already exists` }, 409);
    }

    await db.insert(eventThemes).values({
      id: theme.id,
      source: "custom",
      status: body.status,
      updatedBy: auth.admin.id,
      ...rowFields(theme),
    });
    invalidateThemeCatalog();
    return c.json({ theme: await themeDetail(theme.id) }, 201);
  })
  .put("/:id", zValidator("json", adminThemeDefinitionSchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    const row = await storedRow(id);
    if (!row) return c.json({ error: "Theme not found" }, 404);
    if (row.source !== "custom") {
      return c.json(
        { error: "Built-in themes are edited in their JSON file. Duplicate this theme to change it here." },
        400
      );
    }

    const result = validateTheme(c.req.valid("json").definition);
    if (!result.ok) return c.json({ error: "The theme has problems", errors: result.errors }, 400);
    if (result.theme.id !== id) return c.json({ error: "The id can't be changed" }, 400);

    // Every save is a new version, so caches and exports can tell them apart.
    const theme = { ...result.theme, version: Math.max(result.theme.version, row.version + 1) };
    await db
      .update(eventThemes)
      .set({ ...rowFields(theme), updatedAt: new Date(), updatedBy: auth.admin.id })
      .where(eq(eventThemes.id, id));
    invalidateThemeCatalog();
    return c.json({ theme: await themeDetail(id) });
  })
  .patch("/:id/status", zValidator("json", adminThemeStatusUpdateSchema), async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    const { status } = c.req.valid("json");
    if (id === DEFAULT_THEME_ID && status !== "published") {
      return c.json({ error: "The default theme can't be hidden: every event falls back to it" }, 400);
    }

    const entry = (await loadThemeCatalog({ fresh: true })).get(id);
    if (!entry) return c.json({ error: "Theme not found" }, 404);

    if (await storedRow(id)) {
      await db
        .update(eventThemes)
        .set({ status, updatedAt: new Date(), updatedBy: auth.admin.id })
        .where(eq(eventThemes.id, id));
    } else {
      // A built-in theme that hasn't been synced yet: store it with the new status.
      await db.insert(eventThemes).values({
        id,
        source: "builtin",
        status: status as ThemeStatus,
        updatedBy: auth.admin.id,
        ...rowFields(entry.definition),
      });
    }
    invalidateThemeCatalog();
    return c.json({ theme: await themeDetail(id) });
  })
  .delete("/:id", async (c) => {
    const auth = await requireAdmin(c);
    if (!auth.ok) return auth.error;

    const id = c.req.param("id");
    const row = await storedRow(id);
    if (!row) return c.json({ error: "Theme not found" }, 404);
    if (row.source !== "custom") {
      return c.json({ error: "Built-in themes can't be deleted. Hide it instead." }, 400);
    }
    const used = (await eventCounts()).get(id) ?? 0;
    if (used > 0) {
      return c.json(
        { error: `${used} event${used === 1 ? " uses" : "s use"} this theme. Hide it instead: they keep it, but it's no longer offered.` },
        409
      );
    }
    await db.delete(eventThemes).where(eq(eventThemes.id, id));
    invalidateThemeCatalog();
    return c.json({ ok: true });
  });
