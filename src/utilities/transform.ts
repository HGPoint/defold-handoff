/**
 * 2D affine transforms of Figma layers and their Defold equivalents.
 * @packageDocumentation
 */

import { OPPOSITE_BOX_SIDES, TRANSFORM_EPSILON } from "config/constants";
import { isPivotEast, isPivotNorth, isPivotSouth, isPivotWest } from "utilities/pivotDirection";
import { vector4 } from "utilities/math";

/**
 * Creates an identity transform matrix.
 * @returns Identity transform matrix.
 */
export function createIdentityTransform(): TransformMatrix {
  return [
    [1, 0, 0],
    [0, 1, 0],
  ];
}

/**
 * Multiplies two transform matrices.
 * @param left - Outer transform.
 * @param right - Inner transform.
 * @returns Combined transform.
 */
export function multiplyTransforms(left: TransformMatrix, right: TransformMatrix): TransformMatrix {
  const [ [ leftA, leftC, leftTranslationX ], [ leftB, leftD, leftTranslationY ] ] = left;
  const [ [ rightA, rightC, rightTranslationX ], [ rightB, rightD, rightTranslationY ] ] = right;
  return [
    [
      leftA * rightA + leftC * rightB,
      leftA * rightC + leftC * rightD,
      leftA * rightTranslationX + leftC * rightTranslationY + leftTranslationX,
    ],
    [
      leftB * rightA + leftD * rightB,
      leftB * rightC + leftD * rightD,
      leftB * rightTranslationX + leftD * rightTranslationY + leftTranslationY,
    ],
  ];
}

/**
 * Calculates the determinant of the linear part of the transform.
 * @param transform - Transform to calculate the determinant for.
 * @returns Determinant of the transform.
 */
export function calculateTransformDeterminant(transform: TransformMatrix): number {
  const [ [ a, c ], [ b, d ] ] = transform;
  return a * d - c * b;
}

/**
 * Checks whether the transform neither rotates nor flips (translation is ignored).
 * @param transform - Transform to check.
 * @returns Whether its linear part is the identity.
 */
export function isIdentityLinearTransform(transform: TransformMatrix): boolean {
  const [ [ a, c ], [ b, d ] ] = transform;
  const isUnitDiagonal = Math.abs(a - 1) < TRANSFORM_EPSILON && Math.abs(d - 1) < TRANSFORM_EPSILON;
  const isZeroOffDiagonal = Math.abs(b) < TRANSFORM_EPSILON && Math.abs(c) < TRANSFORM_EPSILON;
  return isUnitDiagonal && isZeroOffDiagonal;
}

/**
 * Inverts the transform matrix.
 * @param transform - Transform to invert.
 * @returns Inverted transform.
 */
export function invertTransform(transform: TransformMatrix): TransformMatrix {
  const determinant = calculateTransformDeterminant(transform);
  if (Math.abs(determinant) < TRANSFORM_EPSILON) {
    return createIdentityTransform();
  }
  const [ [ a, c, translationX ], [ b, d, translationY ] ] = transform;
  const invertedA = d / determinant;
  const invertedC = -c / determinant;
  const invertedB = -b / determinant;
  const invertedD = a / determinant;
  return [
    [ invertedA, invertedC, -(invertedA * translationX + invertedC * translationY) ],
    [ invertedB, invertedD, -(invertedB * translationX + invertedD * translationY) ],
  ];
}

/**
 * Calculates the transform of the child expressed in the local space of the parent.
 * @param parentAbsoluteTransform - Absolute transform of the parent.
 * @param childAbsoluteTransform - Absolute transform of the child.
 * @returns Transform of the child relative to the parent.
 */
export function calculateRelativeTransform(parentAbsoluteTransform: TransformMatrix, childAbsoluteTransform: TransformMatrix): TransformMatrix {
  const inverseParentTransform = invertTransform(parentAbsoluteTransform);
  return multiplyTransforms(inverseParentTransform, childAbsoluteTransform);
}

/**
 * Applies the transform to the point.
 * @param transform - Transform to apply.
 * @param point - Point to transform.
 * @returns Transformed point.
 */
export function transformPoint(transform: TransformMatrix, point: Vector4): Vector4 {
  const [ [ a, c, translationX ], [ b, d, translationY ] ] = transform;
  const x = a * point.x + c * point.y + translationX;
  const y = b * point.x + d * point.y + translationY;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates the center of a rectangle of the given size placed by the transform.
 * @param transform - Transform of the rectangle.
 * @param size - Size of the rectangle.
 * @returns Center of the rectangle in the space of the transform.
 */
export function calculateTransformedCenter(transform: TransformMatrix, size: Vector4): Vector4 {
  const localCenter = vector4(size.x / 2, size.y / 2, 0, 0);
  return transformPoint(transform, localCenter);
}

/**
 * Normalizes the angle into the (-180, 180] degrees range.
 * @param degrees - Angle to normalize.
 * @returns Normalized angle.
 */
export function normalizeDegrees(degrees: number): number {
  const wrappedDegrees = ((degrees % 360) + 360) % 360;
  const normalizedDegrees = wrappedDegrees > 180 ? wrappedDegrees - 360 : wrappedDegrees;
  return Math.abs(normalizedDegrees) < TRANSFORM_EPSILON ? 0 : normalizedDegrees;
}

/**
 * Calculates the rotation of the transform's x-axis in degrees.
 * @param xAxisX - X component of the transformed x-axis.
 * @param xAxisY - Y component of the transformed x-axis (y-down).
 * @returns Rotation in degrees, counterclockwise.
 */
function calculateAxisRotation(xAxisX: number, xAxisY: number): number {
  const radians = Math.atan2(-xAxisY, xAxisX);
  return normalizeDegrees(radians * 180 / Math.PI);
}

/**
 * Splits a transform into rotation and flip scale.
 * @param transform - Transform to decompose.
 * @returns Rotation in degrees and scale.
 */
export function decomposeTransform(transform: TransformMatrix): TransformDecomposition {
  const [ [ a ], [ b ] ] = transform;
  const determinant = calculateTransformDeterminant(transform);
  if (determinant >= 0) {
    const rotation = calculateAxisRotation(a, b);
    return { rotation, scale: vector4(1, 1, 1, 1) };
  }
  const horizontalFlipRotation = calculateAxisRotation(-a, -b);
  const verticalFlipRotation = calculateAxisRotation(a, b);
  if (Math.abs(verticalFlipRotation) + TRANSFORM_EPSILON < Math.abs(horizontalFlipRotation)) {
    return { rotation: verticalFlipRotation, scale: vector4(1, -1, 1, 1) };
  }
  return { rotation: horizontalFlipRotation, scale: vector4(-1, 1, 1, 1) };
}

/**
 * Converts a Figma point to a Defold position from the parent center.
 * @param point - Point in the parent's local Figma space.
 * @param parentSize - Size of the parent.
 * @returns Position relative to the parent's center.
 */
export function convertFigmaPointToCenteredPosition(point: Vector4, parentSize: Vector4): Vector4 {
  const x = point.x - parentSize.x / 2;
  const y = parentSize.y / 2 - point.y;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates a pivot's offset from the center in Defold space.
 * @param pivot - Pivot point.
 * @param size - Size of the rectangle.
 * @returns Offset of the pivot point from the center.
 */
export function calculatePivotOffset(pivot: Pivot, size: Vector4): Vector4 {
  const halfWidth = size.x / 2;
  const halfHeight = size.y / 2;
  const x = isPivotEast(pivot) ? halfWidth : isPivotWest(pivot) ? -halfWidth : 0;
  const y = isPivotNorth(pivot) ? halfHeight : isPivotSouth(pivot) ? -halfHeight : 0;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates a pivot's point in a layer's own space, from its top-left.
 * @param pivot - Pivot point.
 * @param size - Size of the layer.
 * @returns Pivot point in the layer's space.
 */
export function calculateFigmaPivotPoint(pivot: Pivot, size: Vector4): Vector4 {
  const pivotOffset = calculatePivotOffset(pivot, size);
  const x = size.x / 2 + pivotOffset.x;
  const y = size.y / 2 - pivotOffset.y;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates how far a layer moves after Figma's rescale so its pivot stays put.
 * @param transform - Layer's transform in its parent's space.
 * @param size - Layer's size before the rescale.
 * @param pivot - Pivot point to keep in place.
 * @param scaleRatio - Rescale ratio.
 * @returns Move to apply to the layer's position, in its parent's space.
 */
export function calculatePivotPreservingShift(transform: TransformMatrix, size: Vector4, pivot: Pivot, scaleRatio: number): Vector4 {
  const scaledSize = vector4(size.x * scaleRatio, size.y * scaleRatio, 0, 0);
  const pivotPoint = calculateFigmaPivotPoint(pivot, size);
  const scaledPivotPoint = calculateFigmaPivotPoint(pivot, scaledSize);
  const pivotPosition = transformPoint(transform, pivotPoint);
  const scaledPivotPosition = transformPoint(transform, scaledPivotPoint);
  const x = pivotPosition.x - scaledPivotPosition.x;
  const y = pivotPosition.y - scaledPivotPosition.y;
  return vector4(x, y, 0, 0);
}

/**
 * Rotates the vector counterclockwise in Defold space (y-up).
 * @param vector - Vector to rotate.
 * @param degrees - Rotation in degrees.
 * @returns Rotated vector.
 */
export function rotateVector(vector: Vector4, degrees: number): Vector4 {
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const x = vector.x * cosine - vector.y * sine;
  const y = vector.x * sine + vector.y * cosine;
  return vector4(x, y, 0, 0);
}

/**
 * Converts a vector from a node's local space to its parent's.
 * @param vector - Vector in the node's local space.
 * @param rotation - Node's rotation in degrees.
 * @param scale - Node's scale.
 * @returns Vector in the parent's space.
 */
export function applyRotationAndScale(vector: Vector4, rotation: number, scale: Vector4): Vector4 {
  const scaledVector = vector4(vector.x * scale.x, vector.y * scale.y, 0, 0);
  return rotateVector(scaledVector, rotation);
}

/**
 * Moves a transform.
 * @param transform - Transform to move.
 * @param x - Horizontal move.
 * @param y - Vertical move.
 * @returns Moved transform.
 */
export function translateTransform(transform: TransformMatrix, x: number, y: number): TransformMatrix {
  const [ [ a, c, translationX ], [ b, d, translationY ] ] = transform;
  return [
    [ a, c, translationX + x ],
    [ b, d, translationY + y ],
  ];
}

/**
 * Calculates the axis-aligned bounds of a rectangle placed by the transform.
 * @param transform - Transform of the rectangle (y-down).
 * @param size - Size of the rectangle.
 * @returns Bounds in the space of the transform.
 */
export function calculateTransformedRectangleBounds(transform: TransformMatrix, size: Vector4): Rect {
  const corners = [ vector4(0), vector4(size.x, 0, 0, 0), vector4(0, size.y, 0, 0), vector4(size.x, size.y, 0, 0) ];
  const transformedCorners = corners.map(corner => transformPoint(transform, corner));
  const xValues = transformedCorners.map(corner => corner.x);
  const yValues = transformedCorners.map(corner => corner.y);
  const x = Math.min(...xValues);
  const y = Math.min(...yValues);
  const width = Math.max(...xValues) - x;
  const height = Math.max(...yValues) - y;
  return { x, y, width, height };
}

/**
 * Finds the canvas side an axis points to.
 * @param axisX - Horizontal component of the axis on the canvas.
 * @param axisY - Vertical component of the axis on the canvas (y-down).
 * @returns Side the axis points to.
 */
function resolveAxisCanvasSide(axisX: number, axisY: number): BoxSide {
  const isHorizontal = Math.abs(axisX) >= Math.abs(axisY);
  const horizontalSide: BoxSide = axisX >= 0 ? "right" : "left";
  const verticalSide: BoxSide = axisY >= 0 ? "bottom" : "top";
  return isHorizontal ? horizontalSide : verticalSide;
}

/**
 * Relabels spaces measured around a layer on the canvas as spaces on the layer's own sides, so a flipped or quarter-turned layer gets its left space from the canvas side its left edge faces. Exact for flips and quarter turns.
 * @param canvasSpaces - Spaces measured on the canvas.
 * @param transform - Layer's absolute transform (y-down).
 * @returns Spaces on the layer's own sides.
 */
export function mapCanvasSpacesToLocalSides(canvasSpaces: BoxSides, transform: TransformMatrix): BoxSides {
  const [ [ a, c ], [ b, d ] ] = transform;
  const rightSide = resolveAxisCanvasSide(a, b);
  const bottomSide = resolveAxisCanvasSide(c, d);
  const leftSide = OPPOSITE_BOX_SIDES[rightSide];
  const topSide = OPPOSITE_BOX_SIDES[bottomSide];
  return {
    left: canvasSpaces[leftSide],
    right: canvasSpaces[rightSide],
    top: canvasSpaces[topSide],
    bottom: canvasSpaces[bottomSide],
  };
}

/**
 * Checks whether a layer's own width runs vertically on the canvas (a quarter turn).
 * @param transform - Layer's absolute transform.
 * @returns Whether its width and height swap on the canvas.
 */
export function isLocalWidthVertical(transform: TransformMatrix): boolean {
  const [ [ a ], [ b ] ] = transform;
  return Math.abs(b) > Math.abs(a);
}

/**
 * Removes a layer's rotation and flips, keeping its top-left corner where its bounds were.
 * @param transform - Layer's transform (y-down).
 * @param size - Layer's size.
 * @returns Transform without rotation or flips.
 */
export function removeLinearTransform(transform: TransformMatrix, size: Vector4): TransformMatrix {
  const bounds = calculateTransformedRectangleBounds(transform, size);
  return [
    [ 1, 0, bounds.x ],
    [ 0, 1, bounds.y ],
  ];
}

/**
 * Calculates a child's transform that keeps it in place after its parent's rotation and flips are removed.
 * @param parentTransform - Parent's transform before the removal (y-down).
 * @param parentSize - Parent's size before the removal.
 * @param childTransform - Child's transform relative to the parent.
 * @returns Child's transform relative to the straightened parent.
 */
export function moveLinearTransformToChild(parentTransform: TransformMatrix, parentSize: Vector4, childTransform: TransformMatrix): TransformMatrix {
  const straightenedParentTransform = removeLinearTransform(parentTransform, parentSize);
  const childTransformOutsideParent = multiplyTransforms(parentTransform, childTransform);
  return calculateRelativeTransform(straightenedParentTransform, childTransformOutsideParent);
}
