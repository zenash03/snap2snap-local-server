import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadBuiltinThemes } from "@app/shared/themes";

const rows: unknown[] = [];
let failQuery = false;

vi.mock("@app/shared/db", () => ({
  db: {
    select: () => ({
      from: async () => {
        if (failQuery) throw new Error("relation does not exist");
        return rows;
      },
    }),
  },
}));

const {
  findPublishedTheme,
  invalidateThemeCatalog,
  publishedThemes,
  resolveEventTheme,
} = await import("./theme-catalog.js");

const builtins = loadBuiltinThemes();
const byId = (id: string) => builtins.find((t) => t.id === id)!;
const elegant = byId("elegant");
const party = byId("party");
const classic = byId("classic");
const free = { plan: "free", paymentStatus: "free" };
const pro = { plan: "pro", paymentStatus: "paid" };

beforeEach(() => {
  rows.length = 0;
  failQuery = false;
  invalidateThemeCatalog();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("theme catalog", () => {
  it("serves the built-in themes when the table is empty or unreachable", async () => {
    expect((await publishedThemes()).map((t) => t.id)).toEqual(builtins.map((t) => t.id));
    invalidateThemeCatalog();
    failQuery = true;
    expect((await publishedThemes()).length).toBe(builtins.length);
  });

  it("lets stored rows add, change and hide themes", async () => {
    rows.push(
      { id: "elegant", status: "published", source: "builtin", definition: { ...elegant, name: "Gold" } },
      { id: "party", status: "hidden", source: "builtin", definition: party },
      {
        id: "garden",
        status: "published",
        source: "custom",
        definition: { ...elegant, id: "garden", name: "Garden", sortOrder: 15 },
      }
    );
    const ids = (await publishedThemes()).map((t) => t.id);
    expect(ids).toContain("garden");
    expect(ids).not.toContain("party");
    expect((await findPublishedTheme("elegant"))?.name).toBe("Gold");
    expect(await findPublishedTheme("party")).toBeUndefined();
  });

  it("skips stored rows that fail validation", async () => {
    rows.push({ id: "broken", status: "published", source: "custom", definition: { id: "broken" } });
    expect(await findPublishedTheme("broken")).toBeUndefined();
  });

  it("never loses the default theme", async () => {
    rows.push({ id: "classic", status: "hidden", source: "builtin", definition: classic });
    expect((await findPublishedTheme("classic"))?.id).toBe("classic");
  });
});

describe("resolveEventTheme", () => {
  it("keeps a hidden theme for events that already use it", async () => {
    rows.push({ id: "party", status: "hidden", source: "builtin", definition: party });
    expect((await resolveEventTheme({ ...pro, template: "party" })).id).toBe("party");
    expect(await findPublishedTheme("party")).toBeUndefined();
  });

  it("gives paid themes to paid Premium and Pro events only", async () => {
    expect((await resolveEventTheme({ ...free, template: "elegant" })).id).toBe("classic");
    expect((await resolveEventTheme({ ...pro, template: "elegant" })).id).toBe("elegant");
    expect((await resolveEventTheme({ plan: "premium", paymentStatus: "paid", template: "party" })).id).toBe(
      "party"
    );
  });

  it("falls back while a paid plan is unpaid or refunded", async () => {
    for (const paymentStatus of ["pending", "refunded"]) {
      expect((await resolveEventTheme({ plan: "pro", paymentStatus, template: "elegant" })).id).toBe("classic");
    }
  });

  it("gives free themes to every plan", async () => {
    rows.push({
      id: "sunny",
      status: "published",
      source: "custom",
      definition: { ...elegant, id: "sunny", tier: "free" },
    });
    expect((await resolveEventTheme({ ...free, template: "sunny" })).id).toBe("sunny");
  });

  it("falls back when the theme is missing or a draft", async () => {
    rows.push({ id: "party", status: "draft", source: "builtin", definition: party });
    expect((await resolveEventTheme({ ...pro, template: "nope" })).id).toBe("classic");
    expect((await resolveEventTheme({ ...pro, template: "party" })).id).toBe("classic");
    expect((await resolveEventTheme({ ...pro, template: null })).id).toBe("classic");
  });
});
