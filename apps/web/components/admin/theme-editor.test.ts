import { describe, expect, it } from "vitest";
import { addFrameImageToJson } from "@/components/admin/theme-editor";

const area = { x: 0.1, y: 0.1, w: 0.8, h: 0.7 };
const upload = (size: "story" | "post" | "square", src = `theme-assets/${size}.png`) => ({ src, url: null, size, area });
const json = (frames: unknown[]) => JSON.stringify({ id: "x", collage: { frames } });

describe("addFrameImageToJson", () => {
  it("adds a new image frame when none can take the size", () => {
    const result = addFrameImageToJson(json([{ style: "band" }]), upload("story"));
    expect("text" in result && JSON.parse(result.text).collage.frames[1]).toEqual({
      style: "image",
      label: "Photo frame",
      images: { story: { src: "theme-assets/story.png", area } },
    });
  });

  it("fills the missing size of the last image frame", () => {
    const start = json([{ style: "image", label: "Arch", images: { story: { src: "theme-assets/s.png", area } } }]);
    const result = addFrameImageToJson(start, upload("square"));
    const frames = "text" in result ? JSON.parse(result.text).collage.frames : [];
    expect(frames).toHaveLength(1);
    expect(Object.keys(frames[0].images)).toEqual(["story", "square"]);
  });

  it("refuses broken JSON and full frame lists", () => {
    expect(addFrameImageToJson("{", upload("story"))).toHaveProperty("error");
    expect(addFrameImageToJson(json(Array(8).fill({ style: "band" })), upload("post"))).toHaveProperty("error");
  });
});
