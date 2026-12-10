import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isFrameDesign } from "@/lib/collage-frames";
import {
  backdropCss,
  CLASSIC_THEME,
  framePaletteFor,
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
      for (const frame of theme.collage.frames) expect(isFrameDesign(frame.style)).toBe(true);
    }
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

  it("maps fonts and frames as before", () => {
    expect(byId("classic").headingFont).toBe("heading");
    expect(byId("elegant").headingFont).toBe("display");
    expect(byId("minimal").headingFont).toBe("body");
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

  it("never points the heading font variable at itself", () => {
    for (const theme of themes) {
      const template = themeToTemplate(theme);
      const vars = templateCssVars(template);
      expect(vars["--font-heading"]).not.toBe("var(--font-heading)");
      expect(vars["--primary"]).toBe(template.colors.accent);
    }
  });
});

describe("backdropCss", () => {
  it("cycles confetti positions past the built-in layout", () => {
    const css = backdropCss({
      type: "confetti",
      dots: Array.from({ length: 6 }, () => ({ color: "#000000", opacity: 0.5 })),
    });
    expect(css?.split("radial-gradient").length).toBe(7);
  });
});
