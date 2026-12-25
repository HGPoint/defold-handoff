import config from "config/config.json";
import { getPluginData } from "utilities/figma";
import { describe, expect, it } from "vitest";

const DEFOLD_BLEND_MODES = [ "BLEND_MODE_ALPHA", "BLEND_MODE_ADD", "BLEND_MODE_MULT", "BLEND_MODE_SCREEN" ];

function createLayer(data: Record<string, unknown> | boolean): FrameNode {
  const value = JSON.stringify(data);
  return { getPluginData: () => value } as unknown as FrameNode;
}

describe("blend modes in plugin data", () => {
  it("should offer only names Defold knows", () => {
    expect(Object.values(config.blendModes)).toEqual(DEFOLD_BLEND_MODES);
  });

  it("should correct the old Multiply name and keep other settings", () => {
    const layer = createLayer({ id: "glow", blend_mode: "BLEND_MODE_MULTIPLY" });
    const correctedData = { id: "glow", blend_mode: "BLEND_MODE_MULT" };
    expect(getPluginData(layer, "defoldGUINode")).toEqual(correctedData);
    expect(getPluginData(layer, "defoldGameObject")).toEqual(correctedData);
  });

  it("should leave other data unchanged", () => {
    const data = { blend_mode: "BLEND_MODE_ADD" };
    const dataWithoutBlendMode = { id: "glow" };
    expect(getPluginData(createLayer(data), "defoldGUINode")).toEqual(data);
    expect(getPluginData(createLayer(dataWithoutBlendMode), "defoldGUINode")).toEqual(dataWithoutBlendMode);
  });

  it("should read the Slice 9 flag, which is not an object", () => {
    expect(getPluginData(createLayer(true), "defoldSlice9")).toBe(true);
  });
});
