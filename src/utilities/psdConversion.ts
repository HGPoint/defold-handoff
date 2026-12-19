/**
 * Converts GUI nodes into PSD layer properties.
 * @packageDocumentation
 */

import { calculateTextSpriteAdjustment, isFigmaText } from "utilities/figma";
import { hasExportableLayer, hasGUITexture } from "utilities/gui";
import { addVectors, flipVector, flipVectorY, multiplyVectorByValue, vector4 } from "utilities/math";
import { calculateTransformedHalfBounds, calculateWorldTransforms, createNodeLocalTransform, transformNodePoint } from "utilities/nodeTransform";
import { resolveProjectDesignScreenSize } from "utilities/projectSettings";
import { resolvePSDLayerSize } from "utilities/psd";
import { calculatePivotOffset } from "utilities/transform";

/**
 * Gets a PSD layer name from a GUI node.
 * @param node - GUI node.
 * @returns Layer name.
 */
export function convertPSDLayerName(node: GUINodeData): string {
  return node.id;
}

/**
 * Calculates where every GUI node sits on the canvas: its pivot space, with the rotation, scale and flips of all its ancestors.
 * Origin is the canvas center, y-up.
 * @param nodes - All GUI nodes.
 * @returns World transforms by node id.
 */
export function calculatePSDNodeWorldTransforms(nodes: GUINodeData[]): Record<string, TransformMatrix> {
  const localNodes = nodes.map(convertPSDLocalTransformNode);
  return calculateWorldTransforms(localNodes);
}

/**
 * Builds a node's transform relative to its parent.
 * @param node - GUI node.
 * @returns Node with its local transform.
 */
function convertPSDLocalTransformNode(node: GUINodeData): LocalTransformNode {
  const { id: name, parent, position, rotation: { z: degrees }, scale } = node;
  const onScreenShift = calculatePSDLayerPositionOnScreenShift(node);
  const localPosition = addVectors(position, onScreenShift);
  const local = createNodeLocalTransform(localPosition, degrees, scale);
  return { name, parent, local };
}

/**
 * Gets a PSD layer position from a GUI node.
 * @param node - GUI node.
 * @param worldTransforms - World transforms of all GUI nodes.
 * @param canvasSize - Canvas size.
 * @returns Top-left position.
 */
export function convertPSDLayerPosition(node: GUINodeData, worldTransforms: Record<string, TransformMatrix>, canvasSize: Vector4): Vector4 {
  const worldTransform = worldTransforms[node.id];
  if (hasGUITexture(node) && hasExportableLayer(node) && worldTransform) {
    return calculatePSDLayerPosition(node, worldTransform, canvasSize);
  }
  return node.position;
}

/**
 * Calculates a textured node's top-left position on the PSD canvas. The rendered image is the layer as seen in Figma, so its box is the rotated and scaled node box.
 * @param node - GUI node.
 * @param worldTransform - Node's world transform.
 * @param canvasSize - Canvas size.
 * @returns Position.
 */
function calculatePSDLayerPosition(node: GUINodeData & { texture: string, texture_size: Vector4, exportable_layer: ExportableLayer }, worldTransform: TransformMatrix, canvasSize: Vector4): Vector4 {
  const size = resolvePSDLayerSize(node);
  const localCenter = calculatePSDLayerLocalCenter(node, size);
  const worldCenter = transformNodePoint(worldTransform, localCenter);
  const halfBounds = calculateTransformedHalfBounds(worldTransform, size);
  const canvasCenter = multiplyVectorByValue(canvasSize, 0.5);
  const left = canvasCenter.x + worldCenter.x - halfBounds.x;
  const top = canvasCenter.y - worldCenter.y - halfBounds.y;
  return vector4(left, top, 0, 0);
}

/**
 * Calculates the image center in the node's own space, from its pivot.
 * @param node - GUI node.
 * @param size - Image size.
 * @returns Image center, y-up.
 */
function calculatePSDLayerLocalCenter(node: GUINodeData & { exportable_layer: ExportableLayer }, size: Vector4): Vector4 {
  const pivotOffset = calculatePivotOffset(node.pivot, size);
  const pivotShift = flipVector(pivotOffset);
  const adjustmentShift = calculatePSDLayerPositionAdjustmentShift(node);
  return addVectors(pivotShift, adjustmentShift);
}

/**
 * Calculates the text sprite offset of a text node.
 * @param node - GUI node.
 * @returns Offset, y-up.
 */
function calculatePSDLayerPositionAdjustmentShift(node: GUINodeData & { exportable_layer: ExportableLayer }) {
  const { exportable_layer: layer } = node;
  if (isFigmaText(layer)) {
    const adjustment = calculateTextSpriteAdjustment(layer);
    return flipVectorY(adjustment);
  }
  return vector4(0);
}

/**
 * Calculates the offset of an on-screen node, whose position is measured from the screen's bottom-left corner.
 * @param node - GUI node.
 * @returns Offset, y-up.
 */
function calculatePSDLayerPositionOnScreenShift(node: GUINodeData) {
  if (node.screen) {
    const screenSize = resolveProjectDesignScreenSize();
    const halfScreenSize = multiplyVectorByValue(screenSize, 0.5);
    return flipVector(halfScreenSize);
  }
  return vector4(0);
}
