import { convertRotationToQuaternion, wrapDegrees } from "utilities/math";
import { applyRotationAndScale, calculateFigmaPivotPoint, calculatePivotOffset, calculatePivotPreservingShift, calculateRelativeTransform, calculateTransformedCenter, convertFigmaPointToCenteredPosition, calculateTransformedRectangleBounds, decomposeTransform, invertTransform, isIdentityLinearTransform, isLocalWidthVertical, mapCanvasSpacesToLocalSides, moveLinearTransformToChild, multiplyTransforms, removeLinearTransform, translateTransform, normalizeDegrees, rotateVector, transformPoint } from "utilities/transform";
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

/**
 * Builds the Figma (y-down) matrix of a Defold rotation and flip-scale (y-up).
 * @param degrees - Defold rotation, counterclockwise.
 * @param scale - Defold flip-scale.
 * @returns Figma transform without translation.
 */
function buildFigmaTransformFromDefold(degrees: number, scale: Vector4): TransformMatrix {
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const defoldA = cosine * scale.x;
  const defoldB = sine * scale.x;
  const defoldC = -sine * scale.y;
  const defoldD = cosine * scale.y;
  return [
    [ defoldA, -defoldC, 0 ],
    [ -defoldB, defoldD, 0 ],
  ];
}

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

describe("flip and rotation decomposition", () => {
  const angles = [ 0, 30, 45, 89.5, 90, 90.5, 135, 179, 180, -30, -90, -135 ];
  const flips = [ vector4(1, 1, 1, 1), vector4(-1, 1, 1, 1), vector4(1, -1, 1, 1), vector4(-1, -1, 1, 1) ];

  it("should rebuild the same matrix for every rotation and flip", () => {
    angles.forEach(angle => {
      flips.forEach(flip => {
        const figmaTransform = buildFigmaTransformFromDefold(angle, flip);
        const { rotation, scale } = decomposeTransform(figmaTransform);
        const rebuiltTransform = buildFigmaTransformFromDefold(rotation, scale);
        expectTransformsClose(rebuiltTransform, figmaTransform);
      });
    });
  });

  it("should never flip both axes", () => {
    angles.forEach(angle => {
      flips.forEach(flip => {
        const figmaTransform = buildFigmaTransformFromDefold(angle, flip);
        const { scale } = decomposeTransform(figmaTransform);
        expect(scale.x * scale.y).toBe(flip.x * flip.y);
      });
    });
  });
});

describe("linear identity", () => {
  it("should ignore translation", () => {
    expect(isIdentityLinearTransform([ [ 1, 0, 25 ], [ 0, 1, -40 ] ])).toBe(true);
  });

  it("should detect flips and rotations", () => {
    expect(isIdentityLinearTransform([ [ -1, 0, 0 ], [ 0, 1, 0 ] ])).toBe(false);
    expect(isIdentityLinearTransform([ [ 0, -1, 0 ], [ 1, 0, 0 ] ])).toBe(false);
  });

  it("should give the placeholder the instance's original transform when it takes over the instance's flip and rotation", () => {
    const flippedRotated = buildFigmaTransformFromDefold(30, vector4(-1, 1, 1, 1));
    const [ [ a, c ], [ b, d ] ] = flippedRotated;
    const originalTransform: TransformMatrix = [ [ a, c, 120 ], [ b, d, 80 ] ];
    const placeholderTransform: TransformMatrix = [ [ 1, 0, 120 ], [ 0, 1, 80 ] ];
    const instanceTransform: TransformMatrix = [ [ a, c, 0 ], [ b, d, 0 ] ];
    const combinedTransform = multiplyTransforms(placeholderTransform, instanceTransform);
    expectTransformsClose(combinedTransform, originalTransform);
  });
});

describe("sprite source wrapping", () => {
  it("should bound a flipped rectangle and place it at the wrapper's origin", () => {
    const flipped: TransformMatrix = [ [ -1, 0, 100 ], [ 0, 1, 20 ] ];
    const size = vector4(40, 10, 0, 0);
    const bounds = calculateTransformedRectangleBounds(flipped, size);
    expect(bounds).toEqual({ x: 60, y: 20, width: 40, height: 10 });
    const wrapped = translateTransform(flipped, -bounds.x, -bounds.y);
    const wrappedBounds = calculateTransformedRectangleBounds(wrapped, size);
    expect(wrappedBounds).toEqual({ x: 0, y: 0, width: 40, height: 10 });
  });

  it("should bound a quarter-turned rectangle", () => {
    const turned: TransformMatrix = [ [ 0, -1, 50 ], [ 1, 0, 0 ] ];
    const bounds = calculateTransformedRectangleBounds(turned, vector4(40, 10, 0, 0));
    expect(bounds.x).toBeCloseTo(40, 6);
    expect(bounds.y).toBeCloseTo(0, 6);
    expect(bounds.width).toBeCloseTo(10, 6);
    expect(bounds.height).toBeCloseTo(40, 6);
  });
});

describe("text sprite sides", () => {
  const canvasSpaces = { left: 1, right: 2, top: 3, bottom: 4 };

  it("should keep the sides of an untransformed text", () => {
    const sides = mapCanvasSpacesToLocalSides(canvasSpaces, [ [ 1, 0, 30 ], [ 0, 1, 40 ] ]);
    expect(sides).toEqual(canvasSpaces);
  });

  it("should mirror left and right for a horizontal flip", () => {
    const sides = mapCanvasSpacesToLocalSides(canvasSpaces, [ [ -1, 0, 0 ], [ 0, 1, 0 ] ]);
    expect(sides).toEqual({ left: 2, right: 1, top: 3, bottom: 4 });
  });

  it("should mirror top and bottom for a vertical flip", () => {
    const sides = mapCanvasSpacesToLocalSides(canvasSpaces, [ [ 1, 0, 0 ], [ 0, -1, 0 ] ]);
    expect(sides).toEqual({ left: 1, right: 2, top: 4, bottom: 3 });
  });

  it("should turn the sides with a quarter turn", () => {
    const quarterTurn: TransformMatrix = [ [ 0, -1, 0 ], [ 1, 0, 0 ] ];
    const sides = mapCanvasSpacesToLocalSides(canvasSpaces, quarterTurn);
    expect(sides).toEqual({ left: 3, right: 4, top: 2, bottom: 1 });
    expect(isLocalWidthVertical(quarterTurn)).toBe(true);
  });

  it("should not swap the size of a flipped text", () => {
    expect(isLocalWidthVertical([ [ -1, 0, 0 ], [ 0, 1, 0 ] ])).toBe(false);
  });
});

describe("sprite straightening", () => {
  it("should keep a flipped sprite's bounds and drop the flip", () => {
    const flipped: TransformMatrix = [ [ -1, 0, 140 ], [ 0, 1, 20 ] ];
    const straightened = removeLinearTransform(flipped, vector4(40, 10, 0, 0));
    expect(straightened).toEqual([ [ 1, 0, 100 ], [ 0, 1, 20 ] ]);
  });

  it("should keep a quarter-turned sprite's top-left corner", () => {
    const turned: TransformMatrix = [ [ 0, -1, 50 ], [ 1, 0, 0 ] ];
    const straightened = removeLinearTransform(turned, vector4(40, 10, 0, 0));
    expect(straightened[0][2]).toBeCloseTo(40, 6);
    expect(straightened[1][2]).toBeCloseTo(0, 6);
    expect(isIdentityLinearTransform(straightened)).toBe(true);
  });
});

describe("moveLinearTransformToChild", () => {
  const parentSize = vector4(40, 10, 0, 0);
  const childTransform = createFigmaTransform(15, 3, 2);
  const parentTransforms = [ 0, 30, 90, 180, -135 ].flatMap(degrees => [ createFigmaTransform(degrees, 100, 50), createFigmaTransform(degrees, 100, 50, true) ]);

  it.each(parentTransforms.map(parentTransform => ({ parentTransform })))("should keep the child in place for $parentTransform", ({ parentTransform }) => {
    const movedTransform = moveLinearTransformToChild(parentTransform, parentSize, childTransform);
    const straightenedTransform = removeLinearTransform(parentTransform, parentSize);
    const placedBefore = multiplyTransforms(parentTransform, childTransform);
    const placedAfter = multiplyTransforms(straightenedTransform, movedTransform);
    placedAfter.flat().forEach((value, index) => { expect(value).toBeCloseTo(placedBefore.flat()[index], 6); });
  });
});
