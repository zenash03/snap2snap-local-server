import { describe, expect, it } from "vitest";
import { cellRects, collageLayout, photoArea } from "@/lib/collage";
import { FRAME_DESIGNS, frameInsets, isFrameDesign, type FrameDesignId } from "@/lib/collage-frames";
import {
  EVENT_TEMPLATE_IDS,
  EVENT_TEMPLATES,
  eventTemplate,
  isEventTemplateId,
  templateCssVars,
  templateForCategory,
} from "@/lib/event-templates";

const DESIGNS = Object.keys(FRAME_DESIGNS) as FrameDesignId[];

describe("frame designs", () => {
  it.each(DESIGNS)("%s leaves a photo area inside the canvas", (id) => {
    for (const [w, h] of [
      [1080, 1920],
      [1080, 1350],
      [1080, 1080],
    ]) {
      const inset = frameInsets(id, w, h, 16);
      for (const value of Object.values(inset)) expect(value).toBeGreaterThanOrEqual(0);
      const area = photoArea({ width: w, height: h, layout: collageLayout("grid-4"), spacing: 16, frameStyle: id });
      expect(area.x).toBe(inset.left);
      expect(area.y).toBe(inset.top);
      expect(area.x + area.w).toBe(w - inset.right);
      expect(area.y + area.h).toBe(h - inset.bottom);
      // Photos keep most of the canvas.
      expect((area.w * area.h) / (w * h)).toBeGreaterThan(0.55);
    }
  });

  it("keeps cells inside the framed area", () => {
    const input = { width: 1080, height: 1920, layout: collageLayout("grid-6"), spacing: 12, frameStyle: "elegant" as const };
    const area = photoArea(input);
    for (const rect of cellRects(input)) {
      expect(rect.x).toBeGreaterThanOrEqual(area.x - 0.001);
      expect(rect.y).toBeGreaterThanOrEqual(area.y - 0.001);
      expect(rect.x + rect.w).toBeLessThanOrEqual(area.x + area.w + 0.001);
      expect(rect.y + rect.h).toBeLessThanOrEqual(area.y + area.h + 0.001);
    }
  });

  it("tells designs apart from the built-in styles", () => {
    expect(isFrameDesign("band")).toBe(true);
    expect(isFrameDesign("clean")).toBe(false);
    expect(isFrameDesign("polaroid")).toBe(false);
    expect(isFrameDesign("event")).toBe(false);
  });
});

describe("event templates", () => {
  it("defines every template id once, each with known frames", () => {
    expect(EVENT_TEMPLATES.map((t) => t.id)).toEqual([...EVENT_TEMPLATE_IDS]);
    for (const template of EVENT_TEMPLATES) {
      expect(template.frames.length).toBeGreaterThan(0);
      for (const frame of template.frames) expect(isFrameDesign(frame)).toBe(true);
    }
  });

  it("falls back to classic for unknown ids", () => {
    expect(eventTemplate("nope").id).toBe("classic");
    expect(eventTemplate(undefined).id).toBe("classic");
    expect(isEventTemplateId("elegant")).toBe(true);
    expect(isEventTemplateId("nope")).toBe(false);
  });

  it("keeps the old light/dark setting for the classic template only", () => {
    expect(eventTemplate("classic", "light").mode).toBe("light");
    expect(eventTemplate("classic", "dark").mode).toBe("dark");
    expect(eventTemplate("party", "light").mode).toBe("dark");
  });

  it("suggests a template per category", () => {
    expect(templateForCategory("wedding")).toBe("elegant");
    expect(templateForCategory("birthday")).toBe("birthday");
    expect(templateForCategory("conference")).toBe("corporate");
    expect(templateForCategory(null)).toBe("classic");
  });

  it("never points the heading font variable at itself", () => {
    for (const template of EVENT_TEMPLATES) {
      const vars = templateCssVars(template);
      expect(vars["--font-heading"]).not.toBe("var(--font-heading)");
      expect(vars["--primary"]).toBe(template.colors.accent);
    }
  });
});
