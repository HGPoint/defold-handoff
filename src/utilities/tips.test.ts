import tips from "config/tips.json";
import { resolvePropertyTip } from "utilities/tips";
import type { PropertyTipKey } from "utilities/tips";
import { describe, expect, it } from "vitest";

describe("tips", () => {
  it("should resolve a tip by key", () => {
    const tip = resolvePropertyTip("project.screenSize");
    expect(tip.text).toBe("The Defold display size, at the target scale.");
  });

  it("should resolve a tip with an example", () => {
    const tip = resolvePropertyTip("gameObject.depthFormula");
    expect(tip.example).toBe("layer*10+y*0.001");
  });

  it("should have non-empty text for every tip", () => {
    const keys = Object.keys(tips) as PropertyTipKey[];
    const emptyKeys = keys.filter(key => !resolvePropertyTip(key).text.trim());
    expect(emptyKeys).toEqual([]);
  });
});
