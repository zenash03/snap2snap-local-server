import { describe, expect, it } from "vitest";
import {
  createMediaSchema,
  updateEventSchema,
} from "@app/shared/validators";

describe("updateEventSchema", () => {
  it("accepts requireMediaApproval", () => {
    expect(updateEventSchema.parse({ requireMediaApproval: true })).toEqual({
      requireMediaApproval: true,
    });
  });

  it("rejects a non-boolean approval flag", () => {
    expect(() => updateEventSchema.parse({ requireMediaApproval: "yes" })).toThrow();
  });

  it("accepts clearing the cover with null", () => {
    expect(updateEventSchema.parse({ coverImageKey: null })).toEqual({
      coverImageKey: null,
    });
  });
});

describe("createMediaSchema", () => {
  it("requires an upload token", () => {
    expect(() =>
      createMediaSchema.parse({
        key: "events/x/media/a",
        contentType: "image/jpeg",
        fileSize: 10,
      })
    ).toThrow();
  });

  it("accepts a complete register payload", () => {
    const parsed = createMediaSchema.parse({
      key: "events/x/media/a",
      contentType: "image/jpeg",
      fileSize: 10,
      uploadToken: "a".repeat(20),
    });
    expect(parsed.uploadToken).toHaveLength(20);
  });
});
