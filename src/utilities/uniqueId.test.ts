import { resolveIndexedId, resolveUniqueId } from "utilities/uniqueId";
import { describe, expect, it } from "vitest";

describe("resolveIndexedId", () => {
  it("appends the index", () => {
    expect(resolveIndexedId("button", 2)).toBe("button_2");
  });
});

describe("resolveUniqueId", () => {
  it("keeps a free id", () => {
    const usedIds = new Set([ "label" ]);
    expect(resolveUniqueId("button", usedIds)).toBe("button");
  });

  it("appends the lowest free index to a taken id", () => {
    const usedIds = new Set([ "button", "button_1" ]);
    expect(resolveUniqueId("button", usedIds)).toBe("button_2");
  });
});
