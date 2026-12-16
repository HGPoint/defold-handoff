/**
 * Converts GUI nodes into PSD layer properties.
 * @packageDocumentation
 */

import { calculateTextSpriteAdjustment, isFigmaText } from "utilities/figma";
import { hasExportableLayer, hasGUITexture } from "utilities/gui";
import { addVectors, flipVectorY, multiplyVectorByValue, vector4 } from "utilities/math";
import { isPivotEast, isPivotNorth, isPivotSouth, isPivotWest } from "utilities/pivot";
import { resolveProjectDesignScreenSize } from "utilities/projectSettings";
import { resolvePSDLayerSize } from "utilities/psd";

/**
 * Gets a PSD layer name from a GUI node.
 * @param node - GUI node.
 * @returns Layer name.
 */
export function convertPSDLayerName(node: GUINodeData): string {
  return node.id;
}

/**
 * Gets a PSD layer position from a GUI node.
 * @param node - GUI node.
 * @param nodes - All GUI nodes.
 * @param canvasSize - Canvas size.
 * @returns Position.
 */
export function convertPSDLayerPosition(node: GUINodeData, nodes: GUINodeData[], canvasSize: Vector4): Vector4 {
  if (hasGUITexture(node) && hasExportableLayer(node)) {
    return calculatePSDLayerPosition(node, nodes, canvasSize);
  }
  return node.position;
}

/**
 * Calculates a textured node's top-left position on the PSD canvas.
 * @param node - GUI node.
 * @param nodes - All GUI nodes.
 * @param canvasSize - Canvas size.
 * @returns Position.
 */
function calculatePSDLayerPosition(node: GUINodeData & { texture: string, texture_size: Vector4, exportable_layer: ExportableLayer }, nodes: GUINodeData[], canvasSize: Vector4): Vector4 {
  const { position } = node;
  const startPosition = flipVectorY(position);
  const size = resolvePSDLayerSize(node);
  const sizeShift = calculatePSDLayerSizeShift(size);
  const canvasShift = calculatePSDLayerCanvasShift(canvasSize);
  const parentShift = calculatePSDLayerPositionParentShift(node, nodes);
  const pivotShift = calculatePSDLayerPositionPivotShift(node, size);
  const adjustmentShift = calculatePSDLayerPositionAdjustmentShift(node);
  const onScreenShift = calculatePSDLayerPositionOnScreenShift(node);
  const psdLayerPosition = addVectors(startPosition, sizeShift, canvasShift, parentShift, pivotShift, adjustmentShift, onScreenShift);
  return psdLayerPosition;
}

/**
 * Calculates the offset from a layer's center to its top-left corner.
 * @param size - Layer size.
 * @returns Offset.
 */
function calculatePSDLayerSizeShift(size: Vector4) {
  const shift = multiplyVectorByValue(size, -0.5);
  return shift;
}

/**
 * Calculates the offset from the canvas corner to its center.
 * @param canvasSize - Canvas size.
 * @returns Offset.
 */
function calculatePSDLayerCanvasShift(canvasSize: Vector4) {
  const shift = multiplyVectorByValue(canvasSize, 0.5);
  return shift;
}

/**
 * Sums the positions of a node's ancestors.
 * @param node - GUI node.
 * @param nodes - All GUI nodes.
 * @returns Offset.
 */
function calculatePSDLayerPositionParentShift(node: GUINodeData, nodes: GUINodeData[]) {
  let { parent } = node;
  const parentShift = vector4(0);
  while (parent) {
    const parentNode = nodes.find(node => node.id === parent);
    if (parentNode) {
      const { position: { x, y } } = parentNode;
      const { x: screenX, y: screenY } = calculatePSDLayerPositionOnScreenShift(parentNode);
      parentShift.x += x + screenX;
      parentShift.y += -y + screenY;
      ({ parent } = parentNode);
    }
  }
  return parentShift;
}

/**
 * Calculates the offset of a node's pivot from its center.
 * @param node - GUI node.
 * @param size - Node size.
 * @returns Offset.
 */
function calculatePSDLayerPositionPivotShift(node: GUINodeData, size: Vector4): Vector4 {
  const shift = vector4(0);
  const { pivot } = node;
  const { x: width, y: height } = size;
  if (isPivotNorth(pivot)) {
    shift.y = height / -2;
  } else if (isPivotSouth(pivot)) {
    shift.y = height / 2;
  }
  if (isPivotEast(pivot)) {
    shift.x = width / -2;
  } else if (isPivotWest(pivot)) {
    shift.x = width / 2;
  }
  return shift;
}

/**
 * Calculates the text sprite offset of a text node.
 * @param node - GUI node.
 * @returns Offset.
 */
function calculatePSDLayerPositionAdjustmentShift(node: GUINodeData & { exportable_layer: ExportableLayer }) {
  const { exportable_layer: layer } = node;
  if (isFigmaText(layer)) {
    return calculateTextSpriteAdjustment(layer);
  }
  return vector4(0);
}

/**
 * Calculates the offset of an on-screen node.
 * @param node - GUI node.
 * @returns Offset.
 */
function calculatePSDLayerPositionOnScreenShift(node: GUINodeData) {
  if (node.screen) {
    const screenSize = resolveProjectDesignScreenSize();
    const { x, y } = multiplyVectorByValue(screenSize, 0.5);
    return vector4(-x, y, 0, 0);
  }
  return vector4(0);
}
