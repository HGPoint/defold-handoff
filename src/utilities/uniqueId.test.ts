import { resolveIndexedId, resolveUniqueId, resolveUniqueName } from "utilities/uniqueId";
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

describe("resolveUniqueName", () => {
  it("asks about each candidate until one is free", () => {
    const takenNames = new Set([ "screen", "screen_1" ]);
    const isNameTaken = (candidateName: string) => takenNames.has(candidateName);
    expect(resolveUniqueName("screen", isNameTaken)).toBe("screen_2");
  });
});
