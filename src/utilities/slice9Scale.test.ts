import { vector4 } from "utilities/math";
import { areScalesEqual, measureSlice9Scale, reconcileSlice9, scaleSlice9 } from "utilities/slice9Scale";
import { describe, expect, it } from "vitest";

describe("slice 9 scale", () => {
  it("should draw the borders at the scale", () => {
    expect(scaleSlice9(vector4(8, 6, 8, 6), 2)).toEqual(vector4(16, 12, 16, 12));
  });

  it("should measure a uniform scale of the corner frames", () => {
    expect(measureSlice9Scale(vector4(16, 12, 16, 12), vector4(8, 6, 8, 6))).toBe(2);
    expect(measureSlice9Scale(vector4(12, 9, 12, 9), vector4(8, 6, 8, 6))).toBe(1.5);
  });

  it("should tolerate rounded frame sizes", () => {
    expect(measureSlice9Scale(vector4(10.5, 7.49, 0, 0), vector4(7, 5, 0, 0))).toBe(1.5);
  });

  it("should not measure a scale when the borders changed", () => {
    expect(measureSlice9Scale(vector4(16, 6, 8, 6), vector4(8, 6, 8, 6))).toBeNull();
    expect(measureSlice9Scale(vector4(8, 6, 8, 0), vector4(8, 6, 8, 6))).toBeNull();
    expect(measureSlice9Scale(vector4(8, 6, 8, 6), vector4(0, 0, 0, 0))).toBeNull();
  });

  it("should keep the borders and take the scale from a scaled placeholder", () => {
    const reconciled = reconcileSlice9(vector4(16, 12, 16, 12), vector4(8, 6, 8, 6), 1);
    expect(reconciled).toEqual({ slice9: vector4(8, 6, 8, 6), scale: 2 });
  });

  it("should read the borders at the expected scale when nothing is stored", () => {
    const reconciled = reconcileSlice9(vector4(16, 12, 16, 12), null, 2);
    expect(reconciled).toEqual({ slice9: vector4(8, 6, 8, 6), scale: 2 });
  });

  it("should compare scales within the tolerance", () => {
    expect(areScalesEqual(2, 2.01)).toBe(true);
    expect(areScalesEqual(2, 2.1)).toBe(false);
  });

  it("should read changed borders at the expected scale", () => {
    const reconciled = reconcileSlice9(vector4(20, 12, 16, 12), vector4(8, 6, 8, 6), 2);
    expect(reconciled).toEqual({ slice9: vector4(10, 6, 8, 6), scale: 2 });
  });
});
