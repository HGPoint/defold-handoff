import { describe, expect, it } from "vitest";
import { applySlice9SizeMode } from "utilities/slice9";

const BORDERS = { x: 10, y: 10, z: 10, w: 10 };
const SINGLE_BORDER = { x: 0, y: 10, z: 0, w: 0 };
const ZERO_BORDERS = { x: 0, y: 0, z: 0, w: 0 };

describe("applySlice9SizeMode", () => {
  it.each([ BORDERS, SINGLE_BORDER ])("switches to manual size mode with borders $x, $y, $z, $w", slice9 => {
    const data = { slice9, size_mode: "SIZE_MODE_AUTO" as SizeMode };
    const result = applySlice9SizeMode(data);
    expect(result).toEqual({ slice9, size_mode: "SIZE_MODE_MANUAL" });
  });

  it("keeps the size mode with zero borders", () => {
    const data = { slice9: ZERO_BORDERS, size_mode: "SIZE_MODE_AUTO" as SizeMode };
    const result = applySlice9SizeMode(data);
    expect(result.size_mode).toBe("SIZE_MODE_AUTO");
  });

  it("keeps the size mode without borders", () => {
    const data: { slice9?: Vector4, size_mode?: SizeMode } = { size_mode: "SIZE_MODE_AUTO" };
    const result = applySlice9SizeMode(data);
    expect(result.size_mode).toBe("SIZE_MODE_AUTO");
  });
});
