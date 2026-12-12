import { packItemsBySize, packItemsCompactly, packItemsInRows, resolveCandidateWidths } from "utilities/atlasPacking";
import { describe, expect, it } from "vitest";

const SPACING = 10;
const MAX_WIDTH = 4096;

function createItems(sizes: [number, number][]): PackingItem[] {
  return sizes.map(([ width, height ], index) => ({ id: `sprite${index}`, width, height }));
}

function createPseudoRandomItems(count: number, seed: number): PackingItem[] {
  let state = seed;
  const next = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  return Array.from({ length: count }, (_, index) => ({
    id: `sprite${index}`,
    width: Math.ceil(8 + next() * 248),
    height: Math.ceil(8 + next() * 248),
  }));
}

function resolvePlacedRectangles(items: PackingItem[], layout: PackingLayout) {
  const sizes = new Map(items.map(item => [ item.id, item ]));
  return layout.placements.map(({ id, x, y }) => ({ x, y, width: sizes.get(id)!.width, height: sizes.get(id)!.height }));
}

function haveSpacingBetween(first: PackingRectangle, second: PackingRectangle, spacing: number) {
  return (
    first.x + first.width + spacing <= second.x ||
    second.x + second.width + spacing <= first.x ||
    first.y + first.height + spacing <= second.y ||
    second.y + second.height + spacing <= first.y
  );
}

function expectValidLayout(items: PackingItem[], layout: PackingLayout) {
  expect(layout.placements).toHaveLength(items.length);
  const rectangles = resolvePlacedRectangles(items, layout);
  rectangles.forEach((rectangle, index) => {
    expect(rectangle.x).toBeGreaterThanOrEqual(0);
    expect(rectangle.y).toBeGreaterThanOrEqual(0);
    expect(rectangle.x + rectangle.width).toBeLessThanOrEqual(layout.width);
    expect(rectangle.y + rectangle.height).toBeLessThanOrEqual(layout.height);
    rectangles.slice(index + 1).forEach(other => {
      expect(haveSpacingBetween(rectangle, other, SPACING)).toBe(true);
    });
  });
}

function calculateUtilization(items: PackingItem[], layout: PackingLayout) {
  const usedArea = items.reduce((total, item) => total + item.width * item.height, 0);
  return usedArea / (layout.width * layout.height);
}

describe("atlas packing by size", () => {
  it("should pack nothing into an empty layout", () => {
    expect(packItemsBySize([], { spacing: SPACING, maxWidth: MAX_WIDTH })).toEqual({ placements: [], width: 0, height: 0 });
  });

  it("should place every sprite without overlaps and with spacing", () => {
    const items = createPseudoRandomItems(60, 7);
    const layout = packItemsBySize(items, { spacing: SPACING, maxWidth: MAX_WIDTH });
    expectValidLayout(items, layout);
  });

  it("should pack equal squares into a tight grid", () => {
    const items = createItems(Array.from({ length: 16 }, () => [ 100, 100 ] as [number, number]));
    const layout = packItemsBySize(items, { spacing: SPACING, maxWidth: MAX_WIDTH });
    expectValidLayout(items, layout);
    expect(layout.width * layout.height).toBeLessThanOrEqual(430 * 430);
  });

  it("should fill gaps next to large sprites with small ones", () => {
    const items = createItems([ [ 300, 300 ], [ 140, 140 ], [ 140, 140 ], [ 70, 70 ], [ 70, 70 ], [ 70, 70 ], [ 70, 70 ] ]);
    const layout = packItemsBySize(items, { spacing: SPACING, maxWidth: MAX_WIDTH });
    expectValidLayout(items, layout);
    expect(Math.max(layout.width, layout.height)).toBeLessThanOrEqual(450);
  });

  it("should keep a high area utilization for mixed sprite sizes", () => {
    const items = createPseudoRandomItems(120, 42);
    const layout = packItemsBySize(items, { spacing: SPACING, maxWidth: MAX_WIDTH });
    expectValidLayout(items, layout);
    expect(calculateUtilization(items, layout)).toBeGreaterThan(0.75);
  });

  it("should never use a width narrower than the widest sprite", () => {
    const items = createItems([ [ 500, 20 ], [ 20, 20 ] ]);
    expect(Math.min(...resolveCandidateWidths(items, SPACING, 100))).toBe(500);
    const layout = packItemsBySize(items, { spacing: SPACING, maxWidth: 100 });
    expectValidLayout(items, layout);
  });
});

describe("atlas packing in rows", () => {
  it("should keep the order and wrap rows at the width", () => {
    const items = createItems([ [ 100, 50 ], [ 100, 80 ], [ 100, 50 ] ]);
    const layout = packItemsInRows(items, { spacing: SPACING, maxWidth: 220 });
    expectValidLayout(items, layout);
    expect(layout.placements).toEqual([
      { id: "sprite0", x: 0, y: 0 },
      { id: "sprite1", x: 110, y: 0 },
      { id: "sprite2", x: 0, y: 90 },
    ]);
  });

  it("should place sprites wider than the row width on their own row", () => {
    const items = createItems([ [ 50, 50 ], [ 400, 50 ], [ 50, 50 ] ]);
    const layout = packItemsInRows(items, { spacing: SPACING, maxWidth: 200 });
    expectValidLayout(items, layout);
  });
});

function createPseudoRandomAtlasItems(count: number, seed: number): PackingItem[] {
  let state = seed;
  const next = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  return Array.from({ length: count }, (_, index) => ({
    id: `atlas${index}`,
    width: Math.round(64 * Math.pow(32, next())),
    height: Math.round(64 * Math.pow(32, next())),
  }));
}

describe("compact packing", () => {
  it("should pack nothing into an empty layout", () => {
    expect(packItemsCompactly([], { spacing: SPACING, maxWidth: MAX_WIDTH })).toEqual({ placements: [], width: 0, height: 0 });
  });

  it("should place every item without overlaps and with spacing", () => {
    const items = createPseudoRandomAtlasItems(24, 3);
    const layout = packItemsCompactly(items, { spacing: SPACING, maxWidth: 100000 });
    expectValidLayout(items, layout);
  });

  it("should leave less empty area than packing by size for a few large items of mixed sizes", () => {
    const seeds = [ 1, 2, 3, 4 ];
    seeds.forEach(seed => {
      const items = createPseudoRandomAtlasItems(16, seed);
      const options = { spacing: SPACING, maxWidth: 100000 };
      const sizeLayout = packItemsBySize(items, options);
      const compactLayout = packItemsCompactly(items, options);
      expect(compactLayout.width * compactLayout.height).toBeLessThanOrEqual(sizeLayout.width * sizeLayout.height);
    });
  });

  it("should pack equal squares into a full grid", () => {
    const items = createItems(Array.from({ length: 9 }, () => [ 100, 100 ] as [number, number]));
    const layout = packItemsCompactly(items, { spacing: SPACING, maxWidth: MAX_WIDTH });
    expectValidLayout(items, layout);
    expect(layout).toMatchObject({ width: 320, height: 320 });
  });

  it("should never be wider than the maximum width, unless an item is", () => {
    const items = createItems([ [ 300, 100 ], [ 100, 100 ], [ 100, 100 ], [ 100, 100 ] ]);
    const layout = packItemsCompactly(items, { spacing: SPACING, maxWidth: 320 });
    expectValidLayout(items, layout);
    expect(layout.width).toBeLessThanOrEqual(320);
  });
});
