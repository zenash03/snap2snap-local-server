import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("./r2.js", () => ({ r2: { send: vi.fn() }, R2_BUCKET: "test", getSignedReadUrl: vi.fn() }));

const { FrameImageError, frameSizeFor, prepareFrameImage, transparentBounds } = await import("./theme-assets.js");

/** A frame PNG: opaque paper with a transparent rectangle cut out. */
async function framePng(width: number, height: number, hole: { x: number; y: number; w: number; h: number } | null) {
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const inHole = hole && x >= hole.x && x < hole.x + hole.w && y >= hole.y && y < hole.y + hole.h;
      pixels.set([250, 245, 236, inHole ? 0 : 255], i);
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

describe("frame images", () => {
  it("matches collage sizes by shape", () => {
    expect(frameSizeFor(1080, 1920)).toBe("story");
    expect(frameSizeFor(2160, 2700)).toBe("post");
    expect(frameSizeFor(800, 800)).toBe("square");
    expect(frameSizeFor(1000, 1500)).toBeNull();
  });

  it("finds the bounding box of transparent pixels", () => {
    const alpha = new Uint8Array(100).fill(255);
    for (let y = 2; y < 6; y++) for (let x = 3; x < 8; x++) alpha[y * 10 + x] = 0;
    expect(transparentBounds(alpha, 10, 10)).toEqual({ x: 0.3, y: 0.2, w: 0.5, h: 0.4 });
    expect(transparentBounds(new Uint8Array(4).fill(255), 2, 2)).toBeNull();
  });

  it("detects the window and normalises the image to the collage size", async () => {
    const png = await framePng(540, 960, { x: 54, y: 96, w: 432, h: 576 });
    const { png: out, info } = await prepareFrameImage(png);
    expect(info).toEqual({ size: "story", width: 1080, height: 1920, area: { x: 0.1, y: 0.1, w: 0.8, h: 0.6 } });
    const meta = await sharp(out).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["png", 1080, 1920]);
  });

  it("explains what's wrong with unusable images", async () => {
    await expect(prepareFrameImage(Buffer.from("nope"))).rejects.toBeInstanceOf(FrameImageError);
    await expect(prepareFrameImage(await framePng(540, 800, { x: 0, y: 0, w: 100, h: 100 }))).rejects.toThrow(/1080×1920/);
    await expect(prepareFrameImage(await framePng(540, 540, null))).rejects.toThrow(/see-through/);
    await expect(prepareFrameImage(await framePng(540, 540, { x: 0, y: 0, w: 50, h: 50 }))).rejects.toThrow(/too small/);
    const jpeg = await sharp({ create: { width: 600, height: 600, channels: 3, background: "#fff" } }).jpeg().toBuffer();
    await expect(prepareFrameImage(jpeg)).rejects.toThrow(/PNG/);
  });
});
