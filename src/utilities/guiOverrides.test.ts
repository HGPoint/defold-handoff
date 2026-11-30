import config from "config/config.json";
import { hasGUINodeDataOverrides, isGUINodeOverridesDataKey, parseLayerIDFromGUINodeOverridesDataKey, resolveGUINodeOverriddenKeys, resolveGUINodeOverridesDataKey } from "utilities/guiOverrides";
import { vector4 } from "utilities/math";
import { copyOverrideValue, formatOverrideValue } from "utilities/ui";
import { describe, expect, it } from "vitest";

function createGUINodeData(overrides: Partial<PluginGUINodeData> = {}): PluginGUINodeData {
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    id: "button",
    type: "TYPE_BOX",
    figma_node_id: "1:1",
    figma_node_type: "COMPONENT",
    ...overrides,
  };
}

describe("GUI node overrides", () => {
  it("should round-trip the overrides data key", () => {
    const key = resolveGUINodeOverridesDataKey("I12:34;56:78");
    expect(isGUINodeOverridesDataKey(key)).toBe(true);
    expect(parseLayerIDFromGUINodeOverridesDataKey(key)).toBe("I12:34;56:78");
  });

  it("should ignore identity properties", () => {
    const original = createGUINodeData();
    const instance = createGUINodeData({ id: "button_copy", figma_node_id: "2:2", figma_node_type: "INSTANCE" });
    expect(hasGUINodeDataOverrides(instance, original)).toBe(false);
  });

  it("should detect overridden properties", () => {
    const original = createGUINodeData();
    const instance = createGUINodeData({ pivot: "PIVOT_NW", slice9: vector4(4) });
    expect(resolveGUINodeOverriddenKeys(instance, original).sort()).toEqual([ "pivot", "slice9" ]);
  });

  it("should compare missing properties by their default values", () => {
    const original: Partial<PluginGUINodeData> = { id: "button", type: "TYPE_BOX", skip: false };
    const instance = createGUINodeData();
    expect(hasGUINodeDataOverrides(instance, original)).toBe(false);
  });
});

describe("override values", () => {
  it("should format original values for display", () => {
    expect(formatOverrideValue(vector4(1, 2, 3, 4))).toBe("1, 2, 3, 4");
    expect(formatOverrideValue(true)).toBe("on");
    expect(formatOverrideValue("")).toBe("none");
    expect(formatOverrideValue(2)).toBe("2");
  });

  it("should copy object values on restore", () => {
    const original = vector4(1, 2, 3, 4);
    const restored = copyOverrideValue(original);
    expect(restored).toEqual(original);
    expect(restored).not.toBe(original);
  });
});
