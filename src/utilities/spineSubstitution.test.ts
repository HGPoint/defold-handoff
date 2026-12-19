import config from "config/config.json";
import { SPINE_GUI_NODE_CUSTOM_TYPE } from "config/constants";
import { serializeGUIData } from "utilities/guiSerialization";
import { vector4 } from "utilities/math";
import { calculateGUITextNodeScale } from "utilities/text";
import { formatScale } from "utilities/ui";
import { describe, expect, it } from "vitest";

function createSpineNode(overrides: Partial<GUINodeData> = {}): GUINodeData {
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    type: "TYPE_CUSTOM",
    custom_type: SPINE_GUI_NODE_CUSTOM_TYPE,
    id: "hero",
    position: vector4(10, 20, 0, 0),
    rotation: vector4(0),
    size: vector4(200, 300, 0, 0),
    size_mode: "SIZE_MODE_AUTO",
    texture: "atlas/hero_placeholder",
    slice9: vector4(4),
    pivot: "PIVOT_S",
    replace_spine: true,
    replace_spine_name: "hero",
    replace_spine_path: "",
    replace_spine_default_animation: "idle",
    replace_spine_skin: "",
    ...overrides,
  };
}

async function serializeNode(node: GUINodeData) {
  const guiData: GUIData = {
    name: "test",
    gui: { ...config.guiDefaultValues, background_color: vector4(0) },
    nodes: [ node ],
    size: vector4(100, 100, 0, 0),
    filePath: "",
    asTemplate: false,
    targetScaleRatio: 1,
    spines: { hero: "/assets/spines/hero.spinescene" },
  };
  const { data } = await serializeGUIData(guiData);
  return data;
}

describe("spine substitution", () => {
  it("should serialize the Spine node as a custom Spine node", async () => {
    const data = await serializeNode(createSpineNode());
    expect(data).toContain("type: TYPE_CUSTOM");
    expect(data).toMatch(new RegExp(`custom_type: ${SPINE_GUI_NODE_CUSTOM_TYPE}\\r?\\n`));
    expect(data).toContain("spine_scene: \"hero\"");
    expect(data).toContain("spine_default_animation: \"idle\"");
    expect(data).not.toContain("spine_skin");
  });

  it("should keep the node size, as zero-sized Spine nodes are not rendered", async () => {
    const data = await serializeNode(createSpineNode());
    expect(data).toMatch(/size \{\s*x: 200/);
  });

  it("should omit box-only properties", async () => {
    const data = await serializeNode(createSpineNode());
    expect(data).not.toContain("texture: ");
    expect(data).not.toContain("slice9");
    expect(data).not.toContain("pivot");
  });

  it("should register the Spine scene as a GUI resource", async () => {
    const data = await serializeNode(createSpineNode());
    expect(data).toMatch(/resources\s*\{\s*name: "hero"\s*path: "\/assets\/spines\/hero.spinescene"\s*\}/);
  });
});

describe("text scale", () => {
  it("should compensate the inherited scale factor", () => {
    expect(calculateGUITextNodeScale(vector4(1.5, 1.5, 1.5, 1), 2)).toEqual(vector4(0.75, 0.75, 1, 1));
  });

  it("should format uniform and non-uniform scale", () => {
    expect(formatScale(vector4(0.75, 0.75, 1, 1))).toBe("0.75");
    expect(formatScale(vector4(-0.75, 0.75, 1, 1))).toBe("-0.75 × 0.75");
  });
});
