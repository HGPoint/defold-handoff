import { MINIMUM_PANEL_HEIGHT } from "config/constants";
import { limitPanelHeight } from "utilities/panelHeight";
import { describe, expect, it } from "vitest";

describe("limitPanelHeight", () => {
  it("should keep a height that fits, as a whole number", () => {
    expect(limitPanelHeight(700.4, 1000)).toBe(700);
  });

  it("should leave room for the title bar", () => {
    expect(limitPanelHeight(1200, 1000)).toBe(940);
  });

  it("should not go below the minimum, even on a tiny canvas", () => {
    expect(limitPanelHeight(10, 1000)).toBe(MINIMUM_PANEL_HEIGHT);
    expect(limitPanelHeight(600, 100)).toBe(MINIMUM_PANEL_HEIGHT);
  });
});
