import config from "config/config.json";
import { vector4 } from "utilities/math";
import { calculatePSDNodeWorldTransforms, convertPSDLayerPosition } from "utilities/psdConversion";
import { describe, expect, it } from "vitest";

const RECTANGLE_LAYER = { type: "RECTANGLE" } as unknown as ExportableLayer;
const CANVAS_SIZE = vector4(100, 100, 0, 0);

/**
 * Creates a textured GUI node.
 * @param overrides - Properties to change.
 * @returns GUI node.
 */
function createTexturedNode(overrides: Partial<GUINodeData> = {}): GUINodeData {
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    id: "node",
    position: vector4(0),
    rotation: vector4(0),
    scale: vector4(1),
    size: vector4(10, 4, 0, 0),
    pivot: "PIVOT_CENTER",
    texture: "atlas/image",
    texture_size: vector4(10, 4, 0, 0),
    exportable_layer: RECTANGLE_LAYER,
    exportable_layer_id: "1:1",
    exportable_layer_name: "image",
    ...overrides,
  } as GUINodeData;
}

/**
 * Places one node among others on the canvas.
 * @param node - Node to place.
 * @param nodes - All nodes.
 * @returns Top-left position.
 */
function placeNode(node: GUINodeData, nodes: GUINodeData[]) {
  const worldTransforms = calculatePSDNodeWorldTransforms(nodes);
  return convertPSDLayerPosition(node, worldTransforms, CANVAS_SIZE);
}

describe("PSD layer position", () => {
  it("should center an unrotated node on its position", () => {
    const node = createTexturedNode({ position: vector4(10, 20, 0, 0) });
    const position = placeNode(node, [ node ]);
    expect(position.x).toBeCloseTo(55, 6);
    expect(position.y).toBeCloseTo(28, 6);
  });

  it("should hang a north-pivoted node below its position", () => {
    const node = createTexturedNode({ pivot: "PIVOT_N" });
    const position = placeNode(node, [ node ]);
    expect(position.x).toBeCloseTo(45, 6);
    expect(position.y).toBeCloseTo(50, 6);
  });

  it("should place a child through its parent's rotation and use the rotated box", () => {
    const parent = createTexturedNode({ id: "parent", texture: undefined, rotation: vector4(0, 0, 90, 0) });
    const child = createTexturedNode({ id: "child", parent: "parent", position: vector4(20, 0, 0, 0) });
    const position = placeNode(child, [ parent, child ]);
    expect(position.x).toBeCloseTo(48, 6);
    expect(position.y).toBeCloseTo(25, 6);
  });

  it("should place a child through its parent's flip and scale", () => {
    const parent = createTexturedNode({ id: "parent", texture: undefined, scale: vector4(-2, 2, 1, 1) });
    const child = createTexturedNode({ id: "child", parent: "parent", position: vector4(10, 0, 0, 0) });
    const position = placeNode(child, [ parent, child ]);
    expect(position.x).toBeCloseTo(20, 6);
    expect(position.y).toBeCloseTo(46, 6);
  });
});
