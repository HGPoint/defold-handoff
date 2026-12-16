import { decipherError } from "utilities/error";
import { describe, expect, it } from "vitest";

describe("decipherError", () => {
  it("explains Figma's component set error", () => {
    const error = new Error("in get_variantProperties: Component set for node has existing errors");
    expect(decipherError(error)).toContain("duplicate sprite names");
  });

  it("keeps other messages", () => {
    const error = new Error("Something else");
    expect(decipherError(error)).toBe("Something else");
  });
});
