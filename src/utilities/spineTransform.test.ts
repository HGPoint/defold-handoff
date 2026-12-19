import config from "config/config.json";
import { vector4 } from "utilities/math";
import { calculateWorldTransforms, createNodeLocalTransform, transformNodePoint } from "utilities/nodeTransform";
import { convertSpineBoneTransformations, convertSpineSkinImageAttachmentPosition, convertSpineSkinMeshAttachmentGeometry } from "utilities/spineConversion";
import { calculateSpineBoneToRootTransforms, transformSpineImageAttachment, transformSpineMeshVertices } from "utilities/spineTransform";
import { describe, expect, it } from "vitest";

const RECTANGLE_LAYER = { type: "RECTANGLE" } as unknown as ExportableLayer;

/**
 * Creates a textured GUI node.
 * @param overrides - Properties to change.
 * @returns GUI node.
 */
function createTexturedNode(overrides: Partial<GUINodeData> = {}) {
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
    slice9: vector4(0),
    exportable_layer: RECTANGLE_LAYER,
    ...overrides,
  } as GUINodeData & { texture: string, texture_size: Vector4, exportable_layer: ExportableLayer };
}

describe("spine bones", () => {
  it("should carry the node's rotation and flips", () => {
    const node = createTexturedNode({ position: vector4(5, 6, 0, 0), rotation: vector4(0, 0, 30, 0), scale: vector4(-1, 2, 1, 1) });
    const bone = convertSpineBoneTransformations(node);
    expect(bone).toEqual({ x: 5, y: 6, rotation: 30, scaleX: -1, scaleY: 2 });
  });

  it("should leave out default rotation and scale", () => {
    const node = createTexturedNode({ position: vector4(5, 6, 0, 0) });
    const bone = convertSpineBoneTransformations(node);
    expect(bone).toEqual({ x: 5, y: 6 });
  });
});

describe("spine attachments", () => {
  it("should put the image below a north pivot", () => {
    const node = createTexturedNode({ pivot: "PIVOT_N" });
    const position = convertSpineSkinImageAttachmentPosition(node);
    expect(position.x).toBeCloseTo(0, 6);
    expect(position.y).toBeCloseTo(-2, 6);
  });

  it("should put the image left of an east pivot", () => {
    const node = createTexturedNode({ pivot: "PIVOT_E" });
    const position = convertSpineSkinImageAttachmentPosition(node);
    expect(position.x).toBeCloseTo(-5, 6);
    expect(position.y).toBeCloseTo(0, 6);
  });

  it("should build the mesh around the node center, not the pivot", () => {
    const node = createTexturedNode({ pivot: "PIVOT_SW", slice9: vector4(1, 1, 1, 1) });
    const { vertices } = convertSpineSkinMeshAttachmentGeometry(node);
    const xValues = vertices.filter((_, index) => index % 2 === 0);
    const yValues = vertices.filter((_, index) => index % 2 === 1);
    expect(Math.min(...xValues)).toBe(0);
    expect(Math.max(...xValues)).toBe(10);
    expect(Math.min(...yValues)).toBe(0);
    expect(Math.max(...yValues)).toBe(4);
  });
});

describe("moving attachments to the root bone", () => {
  const bones: SpineBoneData[] = [
    { name: "root" },
    { name: "arm", parent: "root", x: 10, rotation: 90, scaleX: -1 },
    { name: "hand", parent: "arm", x: 4, y: 1, rotation: 30, scaleY: 2 },
  ];

  it("should keep where an image attachment is drawn", () => {
    const attachment: SpineAttachmentData = { path: "image", x: 3, y: 1, scaleX: 0.5, scaleY: 0.5, width: 10, height: 4 };
    const boneToRootTransforms = calculateSpineBoneToRootTransforms(bones, bones[0]);
    const movedAttachment = transformSpineImageAttachment(attachment, boneToRootTransforms.hand);
    const boneNodes = bones.map(({ name, parent, x = 0, y = 0, rotation = 0, scaleX = 1, scaleY = 1 }) => ({ name, parent, local: createNodeLocalTransform(vector4(x, y, 0, 0), rotation, vector4(scaleX, scaleY, 1, 1)) }));
    const worldTransforms = calculateWorldTransforms(boneNodes);
    const corner = vector4(5, 2, 0, 0);
    const attachmentTransform = createNodeLocalTransform(vector4(3, 1, 0, 0), 0, vector4(0.5, 0.5, 1, 1));
    const cornerInBone = transformNodePoint(attachmentTransform, corner);
    const originalCorner = transformNodePoint(worldTransforms.hand, cornerInBone);
    const movedTransform = createNodeLocalTransform(vector4(movedAttachment.x ?? 0, movedAttachment.y ?? 0, 0, 0), movedAttachment.rotation ?? 0, vector4(movedAttachment.scaleX ?? 1, movedAttachment.scaleY ?? 1, 1, 1));
    const movedCorner = transformNodePoint(movedTransform, corner);
    expect(movedCorner.x).toBeCloseTo(originalCorner.x, 2);
    expect(movedCorner.y).toBeCloseTo(originalCorner.y, 2);
  });

  it("should move mesh vertices through the bone's rotation and flip", () => {
    const boneToRootTransforms = calculateSpineBoneToRootTransforms(bones, bones[0]);
    const vertices = transformSpineMeshVertices([ 3, 1 ], boneToRootTransforms.arm);
    expect(vertices[0]).toBeCloseTo(9, 3);
    expect(vertices[1]).toBeCloseTo(-3, 3);
  });

  it("should express attachments in the root bone's own space when it is transformed", () => {
    const movedRoot: SpineBoneData[] = [ { name: "root", x: 100, rotation: 90 }, { name: "child", parent: "root", x: 5 } ];
    const boneToRootTransforms = calculateSpineBoneToRootTransforms(movedRoot, movedRoot[0]);
    const vertices = transformSpineMeshVertices([ 0, 0 ], boneToRootTransforms.child);
    expect(vertices[0]).toBeCloseTo(5, 3);
    expect(vertices[1]).toBeCloseTo(0, 3);
  });
});
