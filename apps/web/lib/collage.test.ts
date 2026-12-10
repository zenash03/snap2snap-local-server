import { describe, expect, it } from "vitest";
import {
  COLLAGE_FILTERS,
  COLLAGE_LAYOUTS,
  applyFilterOps,
  cellRects,
  collageFileName,
  collageLayout,
  coverRect,
  filterCss,
  panPlacement,
  photoArea,
  imageFrameIndex,
  prefersDarkText,
  threadsShareUrl,
  zoomPlacement,
} from "./collage";

describe("collage layouts", () => {
  it("every layout tiles the unit square without gaps or overlaps", () => {
    for (const layout of COLLAGE_LAYOUTS) {
      const area = layout.cells.reduce((sum, c) => sum + c.w * c.h, 0);
      expect(area, layout.id).toBeCloseTo(1, 6);
      for (const c of layout.cells) {
        expect(c.x + c.w, layout.id).toBeLessThanOrEqual(1 + 1e-9);
        expect(c.y + c.h, layout.id).toBeLessThanOrEqual(1 + 1e-9);
      }
    }
  });

  it("falls back to the first layout for an unknown id", () => {
    expect(collageLayout("nope").id).toBe(COLLAGE_LAYOUTS[0].id);
  });

  it("puts exactly `spacing` between neighbours and around the edge", () => {
    const rects = cellRects({
      width: 1000,
      height: 1000,
      layout: collageLayout("split-cols"),
      spacing: 20,
      frameStyle: "clean",
    });
    expect(rects[0]).toEqual({ x: 20, y: 20, w: 470, h: 960 });
    expect(rects[1]).toEqual({ x: 510, y: 20, w: 470, h: 960 });
    expect(rects[1].x - (rects[0].x + rects[0].w)).toBe(20);
  });

  it("with no spacing the cells fill the whole canvas", () => {
    const rects = cellRects({
      width: 1080,
      height: 1920,
      layout: collageLayout("single"),
      spacing: 0,
      frameStyle: "clean",
    });
    expect(rects[0]).toEqual({ x: 0, y: 0, w: 1080, h: 1920 });
  });

  it("leaves room for the polaroid caption strip", () => {
    const area = photoArea({
      width: 1000,
      height: 1000,
      layout: collageLayout("single"),
      spacing: 0,
      frameStyle: "polaroid",
    });
    expect(area.x).toBe(40);
    expect(area.y).toBe(40);
    expect(area.y + area.h).toBe(1000 - 130);
  });

  it("puts photos in an image frame's window, inset by the border", () => {
    const input = {
      width: 1000,
      height: 2000,
      layout: collageLayout("single"),
      spacing: 10,
      frameStyle: "image:0" as const,
      imageArea: { x: 0.1, y: 0.05, w: 0.8, h: 0.5 },
    };
    expect(photoArea(input)).toEqual({ x: 110, y: 110, w: 780, h: 980 });
    // Without a window it falls back to the plain layout.
    expect(photoArea({ ...input, imageArea: null })).toEqual({ x: 10, y: 10, w: 980, h: 1980 });
    expect(imageFrameIndex("image:3")).toBe(3);
    expect(imageFrameIndex("clean")).toBe(-1);
  });
});

describe("coverRect", () => {
  it("covers the cell and centres the image at zoom 1", () => {
    // 2:1 image into a square cell: height fits, width overflows.
    expect(coverRect(200, 100, 100, 100)).toEqual({ x: -50, y: -0, w: 200, h: 100 });
  });

  it("offset -1/1 shows the left/right edge", () => {
    expect(coverRect(200, 100, 100, 100, { zoom: 1, offsetX: -1, offsetY: 0 }).x).toBeCloseTo(0);
    expect(coverRect(200, 100, 100, 100, { zoom: 1, offsetX: 1, offsetY: 0 }).x).toBeCloseTo(-100);
  });

  it("zoom scales up around the chosen point", () => {
    const rect = coverRect(100, 100, 100, 100, { zoom: 2, offsetX: 0, offsetY: 0 });
    expect(rect).toEqual({ x: -50, y: -50, w: 200, h: 200 });
  });
});

describe("panPlacement / zoomPlacement", () => {
  it("dragging right moves the image right (reveals its left side)", () => {
    const placement = panPlacement({ zoom: 1, offsetX: 0, offsetY: 0 }, 25, 0, 200, 100, 100, 100);
    expect(placement.offsetX).toBeCloseTo(-0.5);
    expect(coverRect(200, 100, 100, 100, placement).x).toBeCloseTo(-25);
  });

  it("does not pan along an axis with no overflow and clamps the rest", () => {
    const placement = panPlacement({ zoom: 1, offsetX: 0, offsetY: 0 }, -1000, 50, 200, 100, 100, 100);
    expect(placement.offsetX).toBe(1);
    expect(placement.offsetY).toBe(0);
  });

  it("clamps zoom", () => {
    expect(zoomPlacement({ zoom: 1, offsetX: 0, offsetY: 0 }, 10).zoom).toBe(4);
    expect(zoomPlacement({ zoom: 2, offsetX: 0, offsetY: 0 }, 0.2).zoom).toBe(1);
  });
});

describe("filters", () => {
  it("builds the CSS filter string", () => {
    expect(filterCss(COLLAGE_FILTERS[0])).toBe("none");
    expect(filterCss(COLLAGE_FILTERS.find((f) => f.id === "vivid")!)).toBe("contrast(1.1) saturate(1.35)");
  });

  it("grayscale makes channels equal", () => {
    const px = applyFilterOps([200, 100, 50, 255], [{ kind: "grayscale", amount: 1 }]);
    expect(px[0]).toBeCloseTo(px[1], 0);
    expect(px[1]).toBeCloseTo(px[2], 0);
    expect(px[3]).toBe(255);
  });

  it("brightness and contrast follow the CSS definitions and clamp", () => {
    expect(applyFilterOps([100, 200, 250, 255], [{ kind: "brightness", amount: 1.5 }]).slice(0, 3)).toEqual([150, 255, 255]);
    const contrast = applyFilterOps([0, 127.5, 255, 255], [{ kind: "contrast", amount: 0.5 }]);
    expect(contrast.slice(0, 3)).toEqual([63.75, 127.5, 191.25]);
  });

  it("saturate(1) and the original filter leave pixels unchanged", () => {
    const px = applyFilterOps([12, 34, 56, 255], [{ kind: "saturate", amount: 1 }]);
    expect(px[0]).toBeCloseTo(12, 5);
    expect(px[1]).toBeCloseTo(34, 5);
    expect(px[2]).toBeCloseTo(56, 5);
  });
});

describe("helpers", () => {
  it("picks readable text colours", () => {
    expect(prefersDarkText("#ffffff")).toBe(true);
    expect(prefersDarkText("#0b0913")).toBe(false);
    expect(prefersDarkText("#c6f432")).toBe(true);
  });

  it("builds a Threads intent URL", () => {
    expect(threadsShareUrl("hi there")).toBe("https://www.threads.net/intent/post?text=hi%20there");
  });

  it("makes a safe file name", () => {
    expect(collageFileName("Anna & Ben's Wedding!", new Date("2026-12-10T09:08:07Z"))).toBe(
      "anna-ben-s-wedding-collage-20261210090807.jpg"
    );
  });
});
