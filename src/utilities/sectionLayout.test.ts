import { packItemsInOrder } from "utilities/atlasPacking";
import { compareNamesNaturally, resolveSectionSize } from "utilities/sectionLayout";
import { describe, expect, it } from "vitest";

function item(id: string, width: number, height: number): PackingItem {
  return { id, width, height };
}

describe("compareNamesNaturally", () => {
  it("should order numbers by value and ignore case", () => {
    const names = [ "atlas10", "Atlas2", "atlas1", "buttons" ];
    expect([ ...names ].sort(compareNamesNaturally)).toEqual([ "atlas1", "Atlas2", "atlas10", "buttons" ]);
  });

  it("should put shorter prefixes first and keep equal names equal", () => {
    expect(compareNamesNaturally("ui", "ui_icons")).toBeLessThan(0);
    expect(compareNamesNaturally("UI", "ui")).toBe(0);
    expect(compareNamesNaturally("icons_9", "icons_09b")).toBeLessThan(0);
  });
});

function haveNoOverlaps(items: PackingItem[], layout: PackingLayout) {
  const sizes = new Map(items.map(entry => [ entry.id, entry ]));
  const rectangles = layout.placements.map(({ id, x, y }) => ({ x, y, width: sizes.get(id)!.width, height: sizes.get(id)!.height }));
  return rectangles.every((first, index) => rectangles.every((second, otherIndex) => otherIndex === index ||
    first.x + first.width <= second.x || second.x + second.width <= first.x ||
    first.y + first.height <= second.y || second.y + second.height <= first.y));
}

describe("packItemsInOrder", () => {
  it("should start with the first item at the top left and fill gaps beside large items", () => {
    const items = [ item("big", 300, 300), item("small1", 100, 100), item("small2", 100, 100), item("small3", 100, 100) ];
    const layout = packItemsInOrder(items, { spacing: 0, maxWidth: 10000 });
    expect(layout.placements[0]).toEqual({ id: "big", x: 0, y: 0 });
    expect(haveNoOverlaps(items, layout)).toBe(true);
    expect(Math.max(layout.width, layout.height)).toBeLessThanOrEqual(400);
  });

  it("should handle no items", () => {
    expect(packItemsInOrder([], { spacing: 10, maxWidth: 100 })).toEqual({ placements: [], width: 0, height: 0 });
  });
});

describe("resolveSectionSize", () => {
  it("should fit the atlases with padding", () => {
    expect(resolveSectionSize({ placements: [], width: 300, height: 200 }, 50, { right: 0, bottom: 0 })).toEqual({ width: 400, height: 300 });
  });

  it("should not cut off other layers of the section", () => {
    expect(resolveSectionSize({ placements: [], width: 300, height: 200 }, 50, { right: 600, bottom: 100 })).toEqual({ width: 650, height: 300 });
  });
});
