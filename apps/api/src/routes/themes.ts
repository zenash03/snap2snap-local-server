import { Hono } from "hono";
import { publishedThemes } from "../lib/theme-catalog.js";

/** Themes organizers can pick for an event (public: the definitions hold no secrets). */
export const themeRoutes = new Hono().get("/", async (c) => {
  const themes = await publishedThemes();
  c.header("Cache-Control", "public, max-age=60");
  return c.json({ themes });
});
