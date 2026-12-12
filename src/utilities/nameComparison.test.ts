import { compareNames, compareNamesNaturally } from "utilities/nameComparison";
import { describe, expect, it } from "vitest";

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

describe("compareNames", () => {
  it("should ignore case when names differ in more than case", () => {
    const names = [ "button", "Arrow", "close", "Banner" ];
    expect([ ...names ].sort(compareNames)).toEqual([ "Arrow", "Banner", "button", "close" ]);
  });

  it("should order names that differ only in case by their exact text", () => {
    expect([ "ui", "UI" ].sort(compareNames)).toEqual([ "UI", "ui" ]);
    expect([ "UI", "ui" ].sort(compareNames)).toEqual([ "UI", "ui" ]);
    expect(compareNames("ui", "ui")).toBe(0);
  });
});
