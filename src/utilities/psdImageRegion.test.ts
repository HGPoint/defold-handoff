import { vector4 } from "utilities/math";
import { calculatePSDImageOffset, intersectPSDRects, resolvePSDVisibleRegion } from "utilities/psdImageRegion";
import { describe, expect, it } from "vitest";

const WINDOW: Rect = { x: 0, y: 0, width: 720, height: 1520 };

describe("intersectPSDRects", () => {
  it("keeps the overlap", () => {
    expect(intersectPSDRects({ x: -50, y: 10, width: 820, height: 100 }, WINDOW)).toEqual({ x: 0, y: 10, width: 720, height: 100 });
  });
  it("returns null without overlap", () => {
    expect(intersectPSDRects({ x: 800, y: 0, width: 10, height: 10 }, WINDOW)).toBeNull();
  });
});

describe("resolvePSDVisibleRegion", () => {
  it("clips by every ancestor", () => {
    const inner: Rect = { x: 100, y: 0, width: 1000, height: 1520 };
    expect(resolvePSDVisibleRegion({ x: -72, y: 0, width: 864, height: 368 }, [ inner, WINDOW ])).toEqual({ x: 100, y: 0, width: 620, height: 368 });
  });
  it("keeps unclipped bounds", () => {
    const bounds: Rect = { x: 10, y: 20, width: 30, height: 40 };
    expect(resolvePSDVisibleRegion(bounds, [])).toEqual(bounds);
  });
  it("is null for an invisible layer", () => {
    expect(resolvePSDVisibleRegion(null, [ WINDOW ])).toBeNull();
  });
});

describe("calculatePSDImageOffset", () => {
  it("moves a clipped image to the visible part of its node", () => {
    const node: Rect = { x: -50, y: 100, width: 820, height: 844 };
    const visible: Rect = { x: 0, y: 100, width: 720, height: 844 };
    expect(calculatePSDImageOffset(visible, node)).toEqual(vector4(50, 0, 0, 0));
  });
});
