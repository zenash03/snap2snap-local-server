import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  DEFAULT_THEME_ID,
  loadBuiltinThemes,
  themeFrameImageSources,
  validateTheme,
  type ThemeDefinition,
} from "@app/shared/themes";

const builtins = loadBuiltinThemes();
const classic = builtins.find((t) => t.id === DEFAULT_THEME_ID)!;

function withChanges(changes: Record<string, unknown>) {
  return { ...structuredClone(classic), ...changes };
}

describe("built-in theme files", () => {
  it("all pass validation, with classic first and free", () => {
    expect(builtins[0].id).toBe("classic");
    expect(builtins.map((t) => t.id)).toEqual(
      expect.arrayContaining(["elegant", "garden", "party", "retro", "birthday", "minimal", "corporate"])
    );
    expect(classic.tier).toBe("free");
    expect(builtins.filter((t) => t.id !== "classic").every((t) => t.tier === "paid")).toBe(true);
  });

  it("rejects a file whose name doesn't match its id", () => {
    expect(() => loadBuiltinThemes({ "wrong.json": classic, "classic.json": classic })).toThrow(
      /file name must match/
    );
  });

  it("requires the default theme", () => {
    const elegant = builtins.find((t) => t.id === "elegant")!;
    expect(() => loadBuiltinThemes({ "elegant.json": elegant })).toThrow(/must include "classic"/);
  });
});

describe("validateTheme", () => {
  it("accepts a valid theme", () => {
    expect(validateTheme(classic).ok).toBe(true);
  });

  it("rejects unknown keys, fonts, frame styles, filters and layouts", () => {
    const results = [
      validateTheme(withChanges({ collage: { defaultFilter: "sepia", frames: [{ style: "band" }] } })),
      validateTheme(withChanges({ gallery: { layout: "carousel" } })),
      validateTheme(withChanges({ backdrop: { type: "gradient", colors: ["#000000"], opacity: 0.5 } })),
      validateTheme(withChanges({ sparkles: true })),
      validateTheme(withChanges({ fonts: { heading: "comic-sans", body: "nunito-sans" } })),
      validateTheme(withChanges({ collage: { frames: [{ style: "hearts" }] } })),
    ];
    for (const result of results) expect(result.ok).toBe(false);
  });

  it("rejects bad colours with the field named", () => {
    const result = validateTheme(withChanges({ colors: { ...classic.colors, accent: "lime" } }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join()).toContain("colors.accent");
  });

  it("rejects text that is too hard to read", () => {
    const result = validateTheme(
      withChanges({ colors: { ...classic.colors, foreground: "#2A2A2A" } }) as ThemeDefinition
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join()).toMatch(/foreground on background/);
  });
});

it("fills in gallery and camera defaults", () => {
  const result = validateTheme(withChanges({ gallery: {}, camera: {} }));
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.theme.gallery).toEqual({ layout: "masonry", gap: "normal", showNames: true });
    expect(result.theme.camera).toEqual({ shutter: "accent" });
  }
});

it("reports contrast problems alongside structure errors", () => {
  const result = validateTheme(withChanges({ sparkle: true, colors: { ...classic.colors, foreground: "#1A1A1A" } }));
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.errors.join()).toMatch(/sparkle/);
    expect(result.errors.join()).toMatch(/foreground on background/);
  }
});

describe("contrastRatio", () => {
  it("matches the WCAG extremes", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });
});

describe("image frames", () => {
  const area = { x: 0.1, y: 0.1, w: 0.8, h: 0.7 };
  const frame = (changes: Record<string, unknown>) =>
    withChanges({
      collage: {
        frames: [{ style: "image", label: "Arch", images: { story: { src: "/theme-frames/arch.png", area } }, ...changes }],
      },
    });

  it("accepts bundled and uploaded images, and lists their sources", () => {
    const result = validateTheme(
      frame({
        images: { story: { src: "/theme-frames/arch.png", area }, post: { src: "theme-assets/4f1c-9a.png", area } },
        text: { y: 0.88, color: "#5C4524", size: 0.04 },
      })
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(themeFrameImageSources(result.theme)).toEqual(["/theme-frames/arch.png", "theme-assets/4f1c-9a.png"]);
      const text = (result.theme.collage.frames[0] as { text?: unknown }).text;
      expect(text).toEqual({ y: 0.88, color: "#5C4524", size: 0.04, font: "heading", date: true });
    }
  });

  it("rejects outside links, missing images and windows that don't fit", () => {
    const results = [
      validateTheme(frame({ images: { story: { src: "https://example.com/a.png", area } } })),
      validateTheme(frame({ images: { story: { src: "/theme-frames/../secret.png", area } } })),
      validateTheme(frame({ images: {} })),
      validateTheme(frame({ images: { story: { src: "/theme-frames/a.png", area: { x: 0.5, y: 0, w: 0.8, h: 1 } } } })),
      validateTheme(frame({ label: undefined })),
      validateTheme(frame({ images: { wide: { src: "/theme-frames/a.png", area } } })),
    ];
    for (const result of results) expect(result.ok).toBe(false);
  });
});
