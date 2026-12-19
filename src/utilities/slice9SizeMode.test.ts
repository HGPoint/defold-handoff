import { describe, expect, it } from "vitest";
import { applySlice9CreatedSizeMode } from "utilities/slice9";

const BORDERS = { x: 10, y: 10, z: 10, w: 10 };
const ZERO_BORDERS = { x: 0, y: 0, z: 0, w: 0 };

describe("applySlice9CreatedSizeMode", () => {
  it("switches to manual size mode when slice 9 is turned on", () => {
    const data = { slice9: BORDERS, size_mode: "SIZE_MODE_AUTO" as SizeMode };
    const result = applySlice9CreatedSizeMode(data, ZERO_BORDERS);
    expect(result.size_mode).toBe("SIZE_MODE_MANUAL");
  });

  it("switches to manual size mode when there were no borders before", () => {
    const data = { slice9: BORDERS, size_mode: "SIZE_MODE_AUTO" as SizeMode };
    const result = applySlice9CreatedSizeMode(data);
    expect(result.size_mode).toBe("SIZE_MODE_MANUAL");
  });

  it("keeps the size mode when slice 9 was already on", () => {
    const data = { slice9: BORDERS, size_mode: "SIZE_MODE_AUTO" as SizeMode };
    const result = applySlice9CreatedSizeMode(data, BORDERS);
    expect(result.size_mode).toBe("SIZE_MODE_AUTO");
  });

  it("keeps the size mode when slice 9 stays off", () => {
    const data = { slice9: ZERO_BORDERS, size_mode: "SIZE_MODE_AUTO" as SizeMode };
    const result = applySlice9CreatedSizeMode(data, ZERO_BORDERS);
    expect(result.size_mode).toBe("SIZE_MODE_AUTO");
  });
});
