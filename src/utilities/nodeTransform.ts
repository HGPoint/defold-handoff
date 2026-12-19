/**
 * Transforms of nodes in Defold space (y-up): local and world matrices, decomposition and bounds.
 * Matrices use the TransformMatrix layout [[a, c, tx], [b, d, ty]].
 * @packageDocumentation
 */

import { TRANSFORM_EPSILON } from "config/constants";
import { vector4 } from "utilities/math";
import { calculateTransformDeterminant, createIdentityTransform, multiplyTransforms, normalizeDegrees } from "utilities/transform";

/**
 * Builds a node's transform relative to its parent: translate, then rotate, then scale.
 * @param position - Position in the parent's space.
 * @param degrees - Rotation in degrees, counterclockwise.
 * @param scale - Scale.
 * @returns Local transform.
 */
export function createNodeLocalTransform(position: Vector4, degrees: number, scale: Vector4): TransformMatrix {
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  return [
    [ cosine * scale.x, -sine * scale.y, position.x ],
    [ sine * scale.x, cosine * scale.y, position.y ],
  ];
}

/**
 * Applies a transform to a point.
 * @param transform - Transform.
 * @param point - Point.
 * @returns Transformed point.
 */
export function transformNodePoint(transform: TransformMatrix, point: Vector4): Vector4 {
  const [ [ a, c, translationX ], [ b, d, translationY ] ] = transform;
  const x = a * point.x + c * point.y + translationX;
  const y = b * point.x + d * point.y + translationY;
  return vector4(x, y, 0, 0);
}

/**
 * Calculates the rotation of a transform's x-axis.
 * @param xAxisX - X component of the transformed x-axis.
 * @param xAxisY - Y component of the transformed x-axis (y-up).
 * @returns Rotation in degrees, counterclockwise.
 */
function calculateNodeAxisRotation(xAxisX: number, xAxisY: number): number {
  const radians = Math.atan2(xAxisY, xAxisX);
  return normalizeDegrees(radians * 180 / Math.PI);
}

/**
 * Splits a transform into position, rotation and scale; a mirrored transform flips the axis that gives the smaller rotation. Shear is dropped.
 * @param transform - Transform.
 * @returns Position, rotation and scale.
 */
export function decomposeNodeTransform(transform: TransformMatrix): NodeTransformDecomposition {
  const [ [ a, , translationX ], [ b, , translationY ] ] = transform;
  const position = vector4(translationX, translationY, 0, 0);
  const xAxisLength = Math.hypot(a, b);
  const determinant = calculateTransformDeterminant(transform);
  const yAxisScale = xAxisLength === 0 ? 0 : determinant / xAxisLength;
  const rotation = calculateNodeAxisRotation(a, b);
  if (determinant >= 0) {
    return { position, rotation, scale: vector4(xAxisLength, yAxisScale, 1, 1) };
  }
  const horizontalFlipRotation = calculateNodeAxisRotation(-a, -b);
  const isVerticalFlipSmaller = Math.abs(rotation) + TRANSFORM_EPSILON < Math.abs(horizontalFlipRotation);
  const flippedScale = isVerticalFlipSmaller ? vector4(xAxisLength, yAxisScale, 1, 1) : vector4(-xAxisLength, -yAxisScale, 1, 1);
  const flippedRotation = isVerticalFlipSmaller ? rotation : horizontalFlipRotation;
  return { position, rotation: flippedRotation, scale: flippedScale };
}

/**
 * Calculates the half size of the axis-aligned box around a centered rectangle after the transform.
 * @param transform - Transform; translation is ignored.
 * @param size - Rectangle size.
 * @returns Half width and half height of the bounds.
 */
export function calculateTransformedHalfBounds(transform: TransformMatrix, size: Vector4): Vector4 {
  const [ [ a, c ], [ b, d ] ] = transform;
  const halfWidth = (Math.abs(a) * size.x + Math.abs(c) * size.y) / 2;
  const halfHeight = (Math.abs(b) * size.x + Math.abs(d) * size.y) / 2;
  return vector4(halfWidth, halfHeight, 0, 0);
}

/**
 * Resolves a node's world transform, resolving its ancestors first.
 * @param node - Node.
 * @param nodesByName - Nodes by name.
 * @param worldTransforms - World transforms resolved so far, filled in.
 * @param visitedNames - Names on the current ancestor path, to stop at cycles.
 * @returns World transform.
 */
function resolveWorldTransform(node: LocalTransformNode, nodesByName: Map<string, LocalTransformNode>, worldTransforms: Record<string, TransformMatrix>, visitedNames: Set<string>): TransformMatrix {
  const resolvedTransform = worldTransforms[node.name];
  if (resolvedTransform) {
    return resolvedTransform;
  }
  visitedNames.add(node.name);
  const parentNode = node.parent ? nodesByName.get(node.parent) : undefined;
  const hasParent = !!parentNode && !visitedNames.has(parentNode.name);
  const parentTransform = hasParent ? resolveWorldTransform(parentNode, nodesByName, worldTransforms, visitedNames) : createIdentityTransform();
  const worldTransform = multiplyTransforms(parentTransform, node.local);
  worldTransforms[node.name] = worldTransform;
  visitedNames.delete(node.name);
  return worldTransform;
}

/**
 * Calculates every node's transform relative to the root space by composing the parent chain.
 * @param nodes - Nodes with local transforms.
 * @returns World transforms by node name.
 */
export function calculateWorldTransforms(nodes: LocalTransformNode[]): Record<string, TransformMatrix> {
  const nodeEntries = nodes.map(node => [ node.name, node ] as const);
  const nodesByName = new Map(nodeEntries);
  const worldTransforms: Record<string, TransformMatrix> = {};
  for (const node of nodes) {
    const visitedNames = new Set<string>();
    resolveWorldTransform(node, nodesByName, worldTransforms, visitedNames);
  }
  return worldTransforms;
}
