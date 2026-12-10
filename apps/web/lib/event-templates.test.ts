import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isFrameDesign } from "@/lib/collage-frames";
import { COLLAGE_FILTERS } from "@/lib/collage";
import {
  backdropCss,
  THEME_FONTS,
  templateDataAttributes,
  CLASSIC_THEME,
  framePaletteFor,
  suggestedThemeId,
  templateCssVars,
  themeToTemplate,
  type ThemeDefinition,
} from "@/lib/event-templates";

const THEMES_DIR = path.resolve(__dirname, "../../../packages/shared/themes");
const themes: ThemeDefinition[] = readdirSync(THEMES_DIR)
  .filter((file) => file.endsWith(".json") && file !== "theme.schema.json")
  .map((file) => {
    const theme = JSON.parse(readFileSync(path.join(THEMES_DIR, file), "utf8"));
    delete theme.$schema;
    return theme as ThemeDefinition;
  });
const byId = (id: string) => themeToTemplate(themes.find((t) => t.id === id));

describe("theme files on the web side", () => {
  it("bundles the same default theme as classic.json", () => {
    expect(CLASSIC_THEME).toEqual(themes.find((t) => t.id === "classic"));
  });

  it("only uses frame styles the studio can draw", () => {
    for (const theme of themes) {
      for (const frame of theme.collage.frames) {
        if (frame.style === "image") continue;
        expect(isFrameDesign(frame.style)).toBe(true);
      }
    }
  });

  it("bundles every frame image a theme file names", () => {
    const publicDir = path.resolve(__dirname, "../public");
    for (const theme of themes) {
      for (const frame of theme.collage.frames) {
        if (frame.style !== "image") continue;
        for (const image of Object.values(frame.images)) {
          if (!image?.src.startsWith("/")) continue;
          expect(existsSync(path.join(publicDir, image.src)), image.src).toBe(true);
        }
      }
    }
  });

  it("turns image frames into loadable frames and keeps designs separate", () => {
    const elegant = byId("elegant");
    expect(elegant.frames).toEqual(["elegant", "band", "magazine"]);
    expect(elegant.imageFrames).toHaveLength(1);
    expect(elegant.imageFrames[0]).toMatchObject({
      key: "image:0",
      label: "Golden arch",
      background: "#FAF5EC",
    });
    expect(elegant.imageFrames[0].images.story?.url).toBe("/theme-frames/elegant-arch-story.png");
  });

  it("resolves uploaded frame images through the URL map and drops ones it can't load", () => {
    const theme: ThemeDefinition = {
      ...CLASSIC_THEME,
      collage: {
        frames: [
          { style: "band" },
          {
            style: "image",
            label: "Uploaded",
            images: {
              story: { src: "theme-assets/a.png", area: { x: 0.1, y: 0.1, w: 0.8, h: 0.7 } },
              square: { src: "theme-assets/b.png", area: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 } },
            },
          },
          { style: "image", label: "Missing", images: { post: { src: "theme-assets/c.png", area: { x: 0, y: 0, w: 1, h: 1 } } } },
        ],
      },
    };
    const template = themeToTemplate(theme, null, { "theme-assets/a.png": "https://storage.test/a.png?sig=1" });
    expect(template.imageFrames).toEqual([
      {
        key: "image:0",
        label: "Uploaded",
        images: { story: { url: "https://storage.test/a.png?sig=1", area: { x: 0.1, y: 0.1, w: 0.8, h: 0.7 } } },
        background: undefined,
        text: undefined,
      },
    ]);
    expect(themeToTemplate(theme).imageFrames).toEqual([]);
  });

  // The guest page must look exactly as it did when the themes were hard-coded.
  it("produces the same backdrops as before", () => {
    expect(byId("classic").backdrop).toBe(
      "radial-gradient(ellipse at 50% 0%, rgba(100,42,238,0.28), transparent 60%)"
    );
    expect(byId("elegant").backdrop).toBe(
      "radial-gradient(circle at 0% 0%, rgba(176,141,87,0.18), transparent 38%), radial-gradient(circle at 100% 0%, rgba(176,141,87,0.14), transparent 34%)"
    );
    expect(byId("party").backdrop).toBe(
      "radial-gradient(circle at 0% 0%, rgba(255,61,154,0.3), transparent 40%), radial-gradient(circle at 100% 30%, rgba(34,211,238,0.22), transparent 40%)"
    );
    expect(byId("birthday").backdrop).toBe(
      [
        "radial-gradient(circle, rgba(255,90,78,0.35) 0 3px, transparent 4px) 0 0 / 120px 120px",
        "radial-gradient(circle, rgba(255,196,0,0.4) 0 3px, transparent 4px) 40px 60px / 140px 140px",
        "radial-gradient(circle, rgba(56,189,248,0.35) 0 3px, transparent 4px) 80px 20px / 160px 160px",
      ].join(", ")
    );
    expect(byId("minimal").backdrop).toBeUndefined();
    expect(byId("corporate").backdrop).toBe(
      "linear-gradient(rgba(14,27,51,0.035) 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, rgba(14,27,51,0.035) 1px, transparent 1px) 0 0 / 32px 32px"
    );
  });

  it("maps fonts and frames", () => {
    expect(byId("classic").headingFont).toBe("fredoka");
    expect(byId("classic").bodyFont).toBe("nunito-sans");
    expect(byId("elegant").headingFont).toBe("playfair-display");
    expect(byId("minimal").headingFont).toBe("inter");
    expect(byId("elegant").frames).toEqual(["elegant", "band", "magazine"]);
    expect(byId("corporate").frames).toEqual(["header", "band", "magazine"]);
  });
});

describe("themeToTemplate", () => {
  it("uses the default theme when there is none", () => {
    expect(themeToTemplate(null).id).toBe("classic");
    expect(themeToTemplate(undefined).mode).toBe("dark");
  });

  it("keeps the old light/dark setting for themes with a light variant only", () => {
    const light = themeToTemplate(CLASSIC_THEME, "light");
    expect(light.mode).toBe("light");
    expect(light.colors.accent).toBe("#642AEE");
    expect(light.backdrop).toBeUndefined();
    expect(themeToTemplate(CLASSIC_THEME, "dark").mode).toBe("dark");
    expect(byId("party").mode).toBe("dark");
    expect(themeToTemplate(themes.find((t) => t.id === "party"), "light").mode).toBe("dark");
  });

  it("applies per-frame labels, colours and taglines", () => {
    const template = themeToTemplate({
      ...CLASSIC_THEME,
      collage: {
        frames: [
          { style: "magazine", label: "Cover", tagline: "Vol. 1", colors: { accent: "#FF0000" } },
          { style: "band" },
        ],
      },
    });
    expect(template.frames).toEqual(["magazine", "band"]);
    expect(template.frameOptions.magazine).toEqual({ label: "Cover", tagline: "Vol. 1", colors: { accent: "#FF0000" } });
    expect(framePaletteFor(template, "magazine").accent).toBe("#FF0000");
    expect(framePaletteFor(template, "band").accent).toBe(CLASSIC_THEME.colors.accent);
  });

  it("points the font tokens at the fixed --ff-* font variables", () => {
    for (const theme of themes) {
      const template = themeToTemplate(theme);
      const vars = templateCssVars(template);
      expect(vars["--font-heading"]).toBe(`var(--ff-${theme.fonts.heading})`);
      expect(vars["--font-body"]).toBe(`var(--ff-${theme.fonts.body})`);
      expect(vars["--primary"]).toBe(template.colors.accent);
    }
  });

  it("keeps today's look when a theme leaves the new settings out", () => {
    const template = themeToTemplate(CLASSIC_THEME);
    expect(template.radius).toBe("0.625rem");
    expect(template.buttons).toBeNull();
    expect(template.gallery).toEqual({ layout: "masonry", gap: "normal", showNames: true });
    expect(template.shutter).toBe("accent");
    expect(template.defaultFilter).toBe("original");
    expect(templateDataAttributes(template)).toEqual({ "data-guest-theme": "classic", "data-guest-shutter": "accent" });
  });

  it("reads shape, gallery, camera and filter settings", () => {
    const template = byId("minimal");
    expect(template.radius).toBe("0.3rem");
    expect(template.buttons).toBe("square");
    expect(template.gallery).toEqual({ layout: "grid", gap: "tight", showNames: false });
    expect(template.shutter).toBe("white");
    expect(templateDataAttributes(template)["data-guest-buttons"]).toBe("square");
    expect(byId("elegant").defaultFilter).toBe("golden");
  });
});

describe("lists shared with the theme schema", () => {
  const schema = JSON.parse(readFileSync(path.join(THEMES_DIR, "theme.schema.json"), "utf8"));
  const props = schema.definitions.EventTheme.properties;

  it("loads every font a theme may name", () => {
    expect([...THEME_FONTS]).toEqual(props.fonts.properties.heading.enum);
    const fontsFile = readFileSync(path.resolve(__dirname, "../app/fonts.ts"), "utf8");
    for (const font of THEME_FONTS) expect(fontsFile).toContain(`"--ff-${font}"`);
  });

  it("offers every filter a theme may pick", () => {
    expect(COLLAGE_FILTERS.map((f) => f.id)).toEqual(props.collage.properties.defaultFilter.enum);
  });
});

describe("backdropCss", () => {
  it("draws gradients and dots", () => {
    expect(backdropCss({ type: "gradient", colors: ["#000000", "#FFFFFF"], angle: 90, opacity: 0.5 })).toBe(
      "linear-gradient(90deg, rgba(0,0,0,0.5), rgba(255,255,255,0.5))"
    );
    expect(backdropCss({ type: "dots", color: "#FF0000", opacity: 0.2, size: 20 })).toBe(
      "radial-gradient(circle, rgba(255,0,0,0.2) 0 1.5px, transparent 2px) 0 0 / 20px 20px"
    );
  });

  it("cycles confetti positions past the built-in layout", () => {
    const css = backdropCss({
      type: "confetti",
      dots: Array.from({ length: 6 }, () => ({ color: "#000000", opacity: 0.5 })),
    });
    expect(css?.split("radial-gradient").length).toBe(7);
  });
});

describe("suggestedThemeId", () => {
  const sorted = [...themes].sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));

  it("picks the first theme suggested for the category, in display order", () => {
    expect(suggestedThemeId(sorted, "wedding")).toBe("elegant");
    expect(suggestedThemeId(sorted, "party")).toBe("party");
    expect(suggestedThemeId(sorted, "birthday")).toBe("birthday");
    expect(suggestedThemeId(sorted, "conference")).toBe("corporate");
  });

  it("falls back to the default theme", () => {
    expect(suggestedThemeId(sorted, "other")).toBe("classic");
    expect(suggestedThemeId(sorted, null)).toBe("classic");
    expect(suggestedThemeId([], "wedding")).toBe("classic");
  });
});
