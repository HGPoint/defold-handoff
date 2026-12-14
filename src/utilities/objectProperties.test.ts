import { omitNullProperties } from "utilities/objectProperties";
import { describe, expect, it } from "vitest";

describe("object properties", () => {
  it("should remove null properties and keep every other value", () => {
    const data = { exclude: null, skip: false, screen: true, name: "", size: 0, path: undefined };
    const cleaned = omitNullProperties(data);
    expect(cleaned).toEqual({ skip: false, screen: true, name: "", size: 0, path: undefined });
    expect("exclude" in cleaned).toBe(false);
  });

  it("should let defaults show through where a value was null", () => {
    const defaults = { exclude: false, skip: false };
    const stored = { exclude: null, skip: true };
    const cleaned = omitNullProperties(stored);
    expect({ ...defaults, ...cleaned }).toEqual({ exclude: false, skip: true });
  });
});
