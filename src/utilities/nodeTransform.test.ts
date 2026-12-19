import { vector4 } from "utilities/math";
import { calculateTransformedHalfBounds, calculateWorldTransforms, createNodeLocalTransform, decomposeNodeTransform, transformNodePoint } from "utilities/nodeTransform";
import { describe, expect, it } from "vitest";

/**
 * Checks that two transforms are equal within rounding.
 * @param actual - Actual transform.
 * @param expected - Expected transform.
 */
function expectTransformsClose(actual: TransformMatrix, expected: TransformMatrix) {
  actual.forEach((row, rowIndex) => {
    row.forEach((value, columnIndex) => {
      expect(value).toBeCloseTo(expected[rowIndex][columnIndex], 6);
    });
  });
}

describe("node transform decomposition", () => {
  const angles = [ 0, 30, 90, 135, 180, -45, -90 ];
  const scales = [ vector4(1, 1, 1, 1), vector4(2, 0.5, 1, 1), vector4(-1, 1, 1, 1), vector4(1, -3, 1, 1), vector4(-2, -2, 1, 1) ];

  it("should rebuild the same transform for every rotation and scale", () => {
    angles.forEach(angle => {
      scales.forEach(scale => {
        const position = vector4(12, -7, 0, 0);
        const transform = createNodeLocalTransform(position, angle, scale);
        const { position: decomposedPosition, rotation, scale: decomposedScale } = decomposeNodeTransform(transform);
        const rebuiltTransform = createNodeLocalTransform(decomposedPosition, rotation, decomposedScale);
        expectTransformsClose(rebuiltTransform, transform);
      });
    });
  });

  it("should keep a plain horizontal flip as a flip", () => {
    const transform = createNodeLocalTransform(vector4(0), 0, vector4(-1, 1, 1, 1));
    const { rotation, scale } = decomposeNodeTransform(transform);
    expect(rotation).toBe(0);
    expect(scale.x).toBeCloseTo(-1, 6);
    expect(scale.y).toBeCloseTo(1, 6);
  });
});

describe("world transforms", () => {
  it("should apply the parent's rotation and scale to the child", () => {
    const parent = { name: "parent", local: createNodeLocalTransform(vector4(10, 0, 0, 0), 90, vector4(2, 2, 1, 1)) };
    const child = { name: "child", parent: "parent", local: createNodeLocalTransform(vector4(5, 0, 0, 0), 0, vector4(1)) };
    const worldTransforms = calculateWorldTransforms([ child, parent ]);
    const childOrigin = transformNodePoint(worldTransforms.child, vector4(0));
    expect(childOrigin.x).toBeCloseTo(10, 6);
    expect(childOrigin.y).toBeCloseTo(10, 6);
  });

  it("should apply the parent's flip to the child", () => {
    const parent = { name: "parent", local: createNodeLocalTransform(vector4(0), 0, vector4(-1, 1, 1, 1)) };
    const child = { name: "child", parent: "parent", local: createNodeLocalTransform(vector4(5, 3, 0, 0), 0, vector4(1)) };
    const worldTransforms = calculateWorldTransforms([ parent, child ]);
    const childOrigin = transformNodePoint(worldTransforms.child, vector4(0));
    expect(childOrigin.x).toBeCloseTo(-5, 6);
    expect(childOrigin.y).toBeCloseTo(3, 6);
  });

  it("should treat a missing parent or a cycle as the root", () => {
    const orphan = { name: "orphan", parent: "missing", local: createNodeLocalTransform(vector4(1, 2, 0, 0), 0, vector4(1)) };
    const first = { name: "first", parent: "second", local: createNodeLocalTransform(vector4(1, 0, 0, 0), 0, vector4(1)) };
    const second = { name: "second", parent: "first", local: createNodeLocalTransform(vector4(0, 1, 0, 0), 0, vector4(1)) };
    const worldTransforms = calculateWorldTransforms([ orphan, first, second ]);
    expect(worldTransforms.orphan[0][2]).toBe(1);
    expect(worldTransforms.orphan[1][2]).toBe(2);
    expect(worldTransforms.first).toBeDefined();
    expect(worldTransforms.second).toBeDefined();
  });
});

describe("transformed bounds", () => {
  it("should swap width and height at 90 degrees", () => {
    const transform = createNodeLocalTransform(vector4(0), 90, vector4(1));
    const halfBounds = calculateTransformedHalfBounds(transform, vector4(10, 4, 0, 0));
    expect(halfBounds.x).toBeCloseTo(2, 6);
    expect(halfBounds.y).toBeCloseTo(5, 6);
  });

  it("should grow with scale and ignore flips", () => {
    const transform = createNodeLocalTransform(vector4(0), 0, vector4(-2, 3, 1, 1));
    const halfBounds = calculateTransformedHalfBounds(transform, vector4(10, 4, 0, 0));
    expect(halfBounds.x).toBeCloseTo(10, 6);
    expect(halfBounds.y).toBeCloseTo(6, 6);
  });
});
