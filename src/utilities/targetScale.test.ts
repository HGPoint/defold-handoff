import config from "config/config.json";
import { vector4 } from "utilities/math";
import { resolveAtlasImageExportScale, resolveDesignScreenSize, resolveTargetScaleRatio, scaleGameObject, scaleGameObjects, scaleGUINode, scaleGUINodes, scaleSlice9 } from "utilities/targetScale";
import { describe, expect, it } from "vitest";

function createGUINode(overrides: Partial<GUINodeData> = {}): GUINodeData {
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    id: "node",
    type: "TYPE_BOX",
    position: vector4(10, 20, 3, 0),
    scale: vector4(1, 1, 1, 0),
    size: vector4(100, 50, 0, 0),
    size_mode: "SIZE_MODE_AUTO",
    slice9: vector4(4, 4, 4, 4),
    ...overrides,
  } as GUINodeData;
}

function createGameObject(overrides: Partial<GameObjectData> = {}): GameObjectData {
  return {
    id: "object",
    type: "TYPE_EMPTY",
    position: vector4(10, 20, 0.5, 0),
    rotation: vector4(0),
    scale: vector4(1, 1, 1, 0),
    ...overrides,
  } as GameObjectData;
}

describe("resolveTargetScaleRatio", () => {
  it("should divide the target scale by the design scale", () => {
    expect(resolveTargetScaleRatio(1, 2)).toBe(2);
    expect(resolveTargetScaleRatio(3, 1)).toBeCloseTo(1 / 3);
  });

  it("should fall back to 1 for invalid scales", () => {
    expect(resolveTargetScaleRatio(0, 2)).toBe(1);
    expect(resolveTargetScaleRatio(1, -1)).toBe(1);
  });

  it("should convert the target screen size to design units", () => {
    expect(resolveDesignScreenSize(vector4(2272, 1280, 0, 0), 2)).toEqual(vector4(1136, 640, 0, 0));
  });

  it("should export atlas images at the ratio unless the export stays in design units", () => {
    expect(resolveAtlasImageExportScale(2, false)).toBe(2);
    expect(resolveAtlasImageExportScale(2, true)).toBe(1);
  });

  it("should scale every slice 9 border", () => {
    expect(scaleSlice9(vector4(4, 6, 8, 10), 0.5)).toEqual(vector4(2, 3, 4, 5));
  });
});

describe("scaleGUINode", () => {
  it("should scale box position, size and slice 9, keeping depth and the size mode", () => {
    const node = scaleGUINode(createGUINode(), 2);
    expect(node.position).toEqual(vector4(20, 40, 3, 0));
    expect(node.size).toEqual(vector4(200, 100, 0, 0));
    expect(node.size_mode).toBe("SIZE_MODE_AUTO");
    expect(node.slice9).toEqual(vector4(8, 8, 8, 8));
    expect(node.scale).toEqual(vector4(1, 1, 1, 0));
  });

  it("should grow text through its scale", () => {
    const node = scaleGUINode(createGUINode({ type: "TYPE_TEXT", scale: vector4(0.5, 0.5, 1, 0) }), 2);
    expect(node.scale).toEqual(vector4(1, 1, 1, 0));
    expect(node.size).toEqual(vector4(100, 50, 0, 0));
    expect(node.slice9).toEqual(vector4(4, 4, 4, 4));
  });

  it("should only move templates", () => {
    const node = scaleGUINode(createGUINode({ type: "TYPE_TEMPLATE" }), 2);
    expect(node.position).toEqual(vector4(20, 40, 3, 0));
    expect(node.size).toEqual(vector4(100, 50, 0, 0));
  });

  it("should not touch nodes at ratio 1", () => {
    const nodes = [ createGUINode() ];
    expect(scaleGUINodes(nodes, 1)).toBe(nodes);
  });

  it("should not change the original node", () => {
    const original = createGUINode();
    scaleGUINode(original, 2);
    expect(original.position).toEqual(vector4(10, 20, 3, 0));
  });
});

describe("scaleGameObject", () => {
  it("should scale positions of objects and their components, keeping depth", () => {
    const sprite = createGameObject({ type: "TYPE_SPRITE", size: vector4(64, 32, 0, 0), size_mode: "SIZE_MODE_AUTO", slice9: vector4(8, 8, 8, 8) });
    const label = createGameObject({ type: "TYPE_LABEL", scale: vector4(0.25, 0.25, 1, 0) });
    const object = scaleGameObject(createGameObject({ components: [ sprite, label ] }), 0.5);
    expect(object.position).toEqual(vector4(5, 10, 0.5, 0));
    const [ scaledSprite, scaledLabel ] = object.components ?? [];
    expect(scaledSprite.size).toEqual(vector4(32, 16, 0, 0));
    expect(scaledSprite.size_mode).toBe("SIZE_MODE_AUTO");
    expect(scaledSprite.slice9).toEqual(vector4(4, 4, 4, 4));
    expect(scaledLabel.scale).toEqual(vector4(0.125, 0.125, 1, 0));
  });

  it("should not touch objects at ratio 1", () => {
    const objects = [ createGameObject() ];
    expect(scaleGameObjects(objects, 1)).toBe(objects);
  });
});
