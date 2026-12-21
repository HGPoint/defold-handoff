import { decipherError, resolveErrorText } from "utilities/error";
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

describe("resolveErrorText", () => {
  it("deciphers errors", () => {
    const error = new Error("in get_variantProperties: Component set for node has existing errors");
    expect(resolveErrorText(error)).toContain("duplicate sprite names");
  });

  it("reads the message of error-like objects", () => {
    expect(resolveErrorText({ message: "Node not found" })).toBe("Node not found");
  });

  it("turns other thrown values into text", () => {
    expect(resolveErrorText("Layer is locked")).toBe("Layer is locked");
    expect(resolveErrorText(undefined)).toBe("undefined");
  });
});

