import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  DEFAULT_THEME_ID,
  loadBuiltinThemes,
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
    expect(builtins.map((t) => t.id)).toEqual([
      "classic",
      "elegant",
      "party",
      "birthday",
      "minimal",
      "corporate",
    ]);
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

  it("rejects unknown keys, fonts and frame styles", () => {
    const results = [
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

describe("contrastRatio", () => {
  it("matches the WCAG extremes", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });
});
