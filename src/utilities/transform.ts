/**
 * Handles 2D affine transformations of Figma layers and their conversion into Defold-like transformations.
 * @packageDocumentation
 */

import { isPivotEast, isPivotNorth, isPivotSouth, isPivotWest } from "utilities/pivotDirection";
import { vector4 } from "utilities/math";

/**
 * The tolerance used when comparing transformation values.
 */
const TRANSFORM_EPSILON = 1e-6;

/**
 * Creates an identity transform matrix.
 * @returns The identity transform matrix.
 */
export function createIdentityTransform(): TransformMatrix {
  return [
    [1, 0, 0],
    [0, 1, 0],
  ];
}

/**
 * Multiplies two transform matrices. The resulting transform applies the right transform first, then the left one.
 * @param left - The outer transform.
 * @param right - The inner transform.
 * @returns The combined transform.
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
 * @param transform - The transform to calculate the determinant for.
 * @returns The determinant of the transform.
 */
export function calculateTransformDeterminant(transform: TransformMatrix): number {
  const [ [ a, c ], [ b, d ] ] = transform;
  return a * d - c * b;
}

/**
 * Inverts the transform matrix. Degenerate transforms are inverted into the identity transform.
 * @param transform - The transform to invert.
 * @returns The inverted transform.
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
 * @param parentAbsoluteTransform - The absolute transform of the parent.
 * @param childAbsoluteTransform - The absolute transform of the child.
 * @returns The transform of the child relative to the parent.
 */
export function calculateRelativeTransform(parentAbsoluteTransform: TransformMatrix, childAbsoluteTransform: TransformMatrix): TransformMatrix {
  const inverseParentTransform = invertTransform(parentAbsoluteTransform);
  return multiplyTransforms(inverseParentTransform, childAbsoluteTransform);
}

/**
 * Applies the transform to the point.
 * @param transform - The transform to apply.
 * @param point - The point to transform. Only x and y components are used.
 * @returns The transformed point.
 */
export function transformPoint(transform: TransformMatrix, point: Vector4): Vector4 {
  const [ [ a, c, translationX ], [ b, d, translationY ] ] = transform;
  const x = a * point.x + c * point.y + translationX;
  const y = b * point.x + d * point.y + translationY;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates the center of a rectangle of the given size placed by the transform.
 * @param transform - The transform of the rectangle.
 * @param size - The size of the rectangle.
 * @returns The center of the rectangle in the space of the transform.
 */
export function calculateTransformedCenter(transform: TransformMatrix, size: Vector4): Vector4 {
  const localCenter = vector4(size.x / 2, size.y / 2, 0, 0);
  return transformPoint(transform, localCenter);
}

/**
 * Normalizes the angle into the (-180, 180] degrees range.
 * @param degrees - The angle to normalize.
 * @returns The normalized angle.
 */
export function normalizeDegrees(degrees: number): number {
  const wrappedDegrees = ((degrees % 360) + 360) % 360;
  const normalizedDegrees = wrappedDegrees > 180 ? wrappedDegrees - 360 : wrappedDegrees;
  return Math.abs(normalizedDegrees) < TRANSFORM_EPSILON ? 0 : normalizedDegrees;
}

/**
 * Calculates the rotation of the transform's x-axis in degrees.
 * @param xAxisX - The x component of the transformed x-axis.
 * @param xAxisY - The y component of the transformed x-axis (y-down).
 * @returns The rotation in degrees, counterclockwise.
 */
function calculateAxisRotation(xAxisX: number, xAxisY: number): number {
  const radians = Math.atan2(-xAxisY, xAxisX);
  return normalizeDegrees(radians * 180 / Math.PI);
}

/**
 * Decomposes the transform into rotation and flip-scale, so that the linear part equals `rotation * scale`.
 * When the transform is mirrored, the flip is put on the axis that results in the smallest rotation,
 * so that horizontally flipped layers get a negative x scale and vertically flipped layers get a negative y scale.
 * @param transform - The transform to decompose.
 * @returns The rotation in degrees and the scale, which components are either 1 or -1.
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
 * Converts the point in the parent's local Figma space (y-down, origin at the top-left corner)
 * into the position relative to the parent's center in Defold space (y-up).
 * @param point - The point in the parent's local Figma space.
 * @param parentSize - The size of the parent.
 * @returns The position relative to the parent's center.
 */
export function convertFigmaPointToCenteredPosition(point: Vector4, parentSize: Vector4): Vector4 {
  const x = point.x - parentSize.x / 2;
  const y = parentSize.y / 2 - point.y;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates the offset of the pivot point from the center of the rectangle in Defold space (y-up).
 * @param pivot - The pivot point.
 * @param size - The size of the rectangle.
 * @returns The offset of the pivot point from the center.
 */
export function calculatePivotOffset(pivot: Pivot, size: Vector4): Vector4 {
  const halfWidth = size.x / 2;
  const halfHeight = size.y / 2;
  const x = isPivotEast(pivot) ? halfWidth : isPivotWest(pivot) ? -halfWidth : 0;
  const y = isPivotNorth(pivot) ? halfHeight : isPivotSouth(pivot) ? -halfHeight : 0;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates where the pivot point lies inside a Figma layer: in the layer's own space, y-down, from its top-left corner.
 * @param pivot - The pivot point.
 * @param size - The size of the layer.
 * @returns The pivot point in the layer's space.
 */
export function calculateFigmaPivotPoint(pivot: Pivot, size: Vector4): Vector4 {
  const pivotOffset = calculatePivotOffset(pivot, size);
  const x = size.x / 2 + pivotOffset.x;
  const y = size.y / 2 - pivotOffset.y;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates how far a layer has to move after it is rescaled around its top-left corner (Figma's rescale) for its pivot point to stay in place.
 * The rescale keeps the layer's transform (position, rotation, flips) and multiplies its size, so only the pivot's place inside the layer changes.
 * @param transform - The layer's transform in its parent's space.
 * @param size - The layer's size before the rescale.
 * @param pivot - The pivot point to keep in place.
 * @param scaleRatio - The rescale ratio.
 * @returns The move to apply to the layer's position, in its parent's space.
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
 * @param vector - The vector to rotate. Only x and y components are used.
 * @param degrees - The rotation in degrees.
 * @returns The rotated vector.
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
 * Applies the node's local scale and rotation to the vector expressed in the node's local space,
 * resulting in the vector expressed in the parent's space.
 * @param vector - The vector in the node's local space.
 * @param rotation - The node's rotation in degrees.
 * @param scale - The node's scale.
 * @returns The vector in the parent's space.
 */
export function applyRotationAndScale(vector: Vector4, rotation: number, scale: Vector4): Vector4 {
  const scaledVector = vector4(vector.x * scale.x, vector.y * scale.y, 0, 0);
  return rotateVector(scaledVector, rotation);
}
