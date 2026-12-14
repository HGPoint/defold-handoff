import { convertRotationToQuaternion, wrapDegrees } from "utilities/math";
import { applyRotationAndScale, calculateFigmaPivotPoint, calculatePivotOffset, calculatePivotPreservingShift, calculateRelativeTransform, calculateTransformedCenter, convertFigmaPointToCenteredPosition, decomposeTransform, invertTransform, multiplyTransforms, normalizeDegrees, rotateVector, transformPoint } from "utilities/transform";
import { describe, expect, it } from "vitest";
import { vector4 } from "utilities/math";

/**
 * Creates a Figma-like transform for the layer rotated by the given degrees (counterclockwise) and placed at the given point.
 */
function createFigmaTransform(degrees: number, x: number, y: number, flipX = false): TransformMatrix {
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const rotation: TransformMatrix = [
    [ cosine, sine, x ],
    [ -sine, cosine, y ],
  ];
  if (!flipX) {
    return rotation;
  }
  const flip: TransformMatrix = [
    [ -1, 0, 0 ],
    [ 0, 1, 0 ],
  ];
  return multiplyTransforms(rotation, flip);
}

function expectTransformCloseTo(actual: TransformMatrix, expected: TransformMatrix) {
  actual.forEach((row, rowIndex) => {
    row.forEach((value, columnIndex) => {
      expect(value).toBeCloseTo(expected[rowIndex][columnIndex]);
    });
  });
}

describe("transform", () => {
  it("should invert a transform", () => {
    const transform = createFigmaTransform(37, 120, -45);
    const product = multiplyTransforms(transform, invertTransform(transform));
    expectTransformCloseTo(product, [ [ 1, 0, 0 ], [ 0, 1, 0 ] ]);
  });

  it("should resolve the child transform relative to a rotated parent", () => {
    const parentTransform = createFigmaTransform(30, 100, 50);
    const localTransform = createFigmaTransform(15, 20, 10);
    const childAbsoluteTransform = multiplyTransforms(parentTransform, localTransform);
    const relativeTransform = calculateRelativeTransform(parentTransform, childAbsoluteTransform);
    expectTransformCloseTo(relativeTransform, localTransform);
    expect(decomposeTransform(relativeTransform).rotation).toBeCloseTo(15);
  });

  it("should resolve the child transform through a skipped intermediate layer", () => {
    const parentTransform = createFigmaTransform(0, 0, 0);
    const skippedTransform = multiplyTransforms(parentTransform, createFigmaTransform(90, 200, 100));
    const childAbsoluteTransform = multiplyTransforms(skippedTransform, createFigmaTransform(0, 10, 0));
    const relativeTransform = calculateRelativeTransform(parentTransform, childAbsoluteTransform);
    const center = calculateTransformedCenter(relativeTransform, vector4(20, 20, 0, 0));
    expect(center.x).toBeCloseTo(210);
    expect(center.y).toBeCloseTo(80);
    expect(decomposeTransform(relativeTransform).rotation).toBeCloseTo(90);
  });

  it("should decompose a plain rotation without flipping", () => {
    const { rotation, scale } = decomposeTransform(createFigmaTransform(120, 0, 0));
    expect(rotation).toBeCloseTo(120);
    expect(scale).toEqual(vector4(1, 1, 1, 1));
  });

  it("should decompose a horizontal flip", () => {
    const { rotation, scale } = decomposeTransform(createFigmaTransform(0, 0, 0, true));
    expect(rotation).toBeCloseTo(0);
    expect(scale).toEqual(vector4(-1, 1, 1, 1));
  });

  it("should decompose a vertical flip", () => {
    const verticalFlip: TransformMatrix = [ [ 1, 0, 0 ], [ 0, -1, 0 ] ];
    const { rotation, scale } = decomposeTransform(verticalFlip);
    expect(rotation).toBeCloseTo(0);
    expect(scale).toEqual(vector4(1, -1, 1, 1));
  });

  it("should decompose a rotated flip", () => {
    const { rotation, scale } = decomposeTransform(createFigmaTransform(30, 0, 0, true));
    expect(rotation).toBeCloseTo(30);
    expect(scale).toEqual(vector4(-1, 1, 1, 1));
  });

  it("should normalize degrees", () => {
    expect(normalizeDegrees(270)).toBeCloseTo(-90);
    expect(normalizeDegrees(-180)).toBeCloseTo(180);
    expect(normalizeDegrees(720)).toBe(0);
  });

  it("should transform points", () => {
    const point = transformPoint(createFigmaTransform(90, 10, 10), vector4(10, 0, 0, 0));
    expect(point.x).toBeCloseTo(10);
    expect(point.y).toBeCloseTo(0);
  });

  it("should convert a Figma point into a centered position", () => {
    expect(convertFigmaPointToCenteredPosition(vector4(150, 25, 0, 0), vector4(200, 100, 0, 0))).toEqual(vector4(50, 25, 0, 0));
  });

  it("should calculate pivot offsets", () => {
    const size = vector4(100, 50, 0, 0);
    expect(calculatePivotOffset("PIVOT_CENTER", size)).toEqual(vector4(0, 0, 0, 0));
    expect(calculatePivotOffset("PIVOT_NE", size)).toEqual(vector4(50, 25, 0, 0));
    expect(calculatePivotOffset("PIVOT_SW", size)).toEqual(vector4(-50, -25, 0, 0));
  });

  it("should rotate and scale vectors", () => {
    const rotated = rotateVector(vector4(10, 0, 0, 0), 90);
    expect(rotated.x).toBeCloseTo(0);
    expect(rotated.y).toBeCloseTo(10);
    const flipped = applyRotationAndScale(vector4(10, 5, 0, 0), 0, vector4(-1, 1, 1, 1));
    expect(flipped.x).toBeCloseTo(-10);
    expect(flipped.y).toBeCloseTo(5);
  });
});

describe("pivot-preserving rescale", () => {
  const identity: TransformMatrix = [ [ 1, 0, 100 ], [ 0, 1, 50 ] ];

  it("should place the pivot inside the Figma layer", () => {
    const size = vector4(200, 100, 0, 0);
    expect(calculateFigmaPivotPoint("PIVOT_CENTER", size)).toEqual(vector4(100, 50, 0, 0));
    expect(calculateFigmaPivotPoint("PIVOT_NW", size)).toEqual(vector4(0, 0, 0, 0));
    expect(calculateFigmaPivotPoint("PIVOT_SE", size)).toEqual(vector4(200, 100, 0, 0));
    expect(calculateFigmaPivotPoint("PIVOT_N", size)).toEqual(vector4(100, 0, 0, 0));
  });

  it("should not move a layer whose pivot is its top-left corner", () => {
    const shift = calculatePivotPreservingShift(identity, vector4(200, 100, 0, 0), "PIVOT_NW", 2);
    expect(shift.x).toBeCloseTo(0);
    expect(shift.y).toBeCloseTo(0);
  });

  it("should keep the center in place when scaling around the center", () => {
    const shift = calculatePivotPreservingShift(identity, vector4(200, 100, 0, 0), "PIVOT_CENTER", 2);
    expect(shift).toEqual(vector4(-100, -50, 0, 0));
  });

  it("should keep the bottom-right corner in place when scaling down around it", () => {
    const shift = calculatePivotPreservingShift(identity, vector4(200, 100, 0, 0), "PIVOT_SE", 0.5);
    expect(shift).toEqual(vector4(100, 50, 0, 0));
  });

  it("should follow the layer's rotation", () => {
    const rotated90: TransformMatrix = [ [ 0, -1, 0 ], [ 1, 0, 0 ] ];
    const shift = calculatePivotPreservingShift(rotated90, vector4(200, 100, 0, 0), "PIVOT_CENTER", 2);
    expect(shift.x).toBeCloseTo(50);
    expect(shift.y).toBeCloseTo(-100);
  });
});

describe("rotation conversion", () => {
  it("should convert rotation into a quaternion", () => {
    const quaternion = convertRotationToQuaternion(90);
    expect(quaternion.z).toBeCloseTo(Math.SQRT1_2);
    expect(quaternion.w).toBeCloseTo(Math.SQRT1_2);
  });

  it("should wrap degrees", () => {
    expect(wrapDegrees(-270)).toBe(90);
    expect(wrapDegrees(270)).toBe(-90);
    expect(wrapDegrees(45)).toBe(45);
  });
});
