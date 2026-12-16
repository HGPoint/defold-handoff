/**
 * Calculates positions relative to pivots and export parents.
 * @packageDocumentation
 */

import { isFigmaPage, isFigmaSection } from "utilities/figma";
import { inferLayerRelativeTransform, inferSize } from "utilities/inference";
import { addVectors, divideVectorByValue, flipVector, isZeroVector, vector4 } from "utilities/math";
import { resolveProjectDesignScreenSize } from "utilities/projectSettings";
import { applyRotationAndScale, calculatePivotOffset, calculateTransformedCenter, convertFigmaPointToCenteredPosition, decomposeTransform } from "utilities/transform";

export { isPivotEast, isPivotHorizontalCenter, isPivotNorth, isPivotSouth, isPivotVerticalCenter, isPivotWest } from "utilities/pivotDirection";

/**
 * Parent data needed to position a layer.
 */
type PositionExportOptions = Omit<ExportParentData, "parentId"> & { asTemplate?: boolean };

/**
 * Plugin data needed to position a layer.
 */
type PositionPluginData = WithNull<PluginGUINodeData | PluginGameObjectData>;

/**
 * Checks whether a layer exports as a template reference, always centered.
 * @param options - Export options.
 * @param data - Plugin data of the layer.
 * @returns Whether the layer is a template reference.
 */
function isTemplateReference(options: PositionExportOptions, data?: PositionPluginData) {
  const isTemplate = !!data && "template" in data && !!data.template;
  const isExportedAsTemplate = !!options.asTemplate;
  return isTemplate && !isExportedAsTemplate;
}

/**
 * Checks whether the layer is positioned relative to the screen.
 * @param options - Export options.
 * @param data - Plugin data of the layer.
 * @returns Whether the layer is positioned relative to the screen.
 */
function isScreenPositioned(options: PositionExportOptions, data?: PositionPluginData) {
  const isScreen = !!data && "screen" in data && !!data.screen;
  const isExportedAsTemplate = !!options.asTemplate;
  return isScreen && !isExportedAsTemplate;
}

/**
 * Calculates the centered position of the layer relative to its parent.
 * @param layer - Layer to calculate the centered position for.
 * @param size - Size of the layer.
 * @param options - Export options with the parent transform and size.
 * @returns Centered position of the layer.
 */
export function calculateCenteredPosition(layer: SceneNode, size: Vector4, options: PositionExportOptions) {
  const { parentSize, parentTransform } = options;
  const relativeTransform = inferLayerRelativeTransform(layer, parentTransform);
  const center = calculateTransformedCenter(relativeTransform, size);
  return convertFigmaPointToCenteredPosition(center, parentSize);
}

/**
 * Infers the rotation and flip-scale of the layer relative to its export parent.
 * @param layer - Layer to infer transformation for.
 * @param options - Export options with the parent transform.
 * @returns Rotation in degrees and the flip-scale of the layer.
 */
export function inferLayerLocalTransformation(layer: SceneNode, options: Pick<PositionExportOptions, "parentTransform">): TransformDecomposition {
  const relativeTransform = inferLayerRelativeTransform(layer, options.parentTransform);
  return decomposeTransform(relativeTransform);
}

/**
 * Converts a centered position to one relative to the parent's pivot.
 * @param centeredPosition - Centered position of the layer.
 * @param options - Export options with the parent pivot and size.
 * @returns Position relative to the parent's pivot point.
 */
export function convertCenteredPositionToPivotedPosition(centeredPosition: Vector4, options: Pick<PositionExportOptions, "parentPivot" | "parentSize">) {
  const { parentPivot, parentSize } = options;
  const parentPivotOffset = calculatePivotOffset(parentPivot, parentSize);
  const { x, y } = addVectors(centeredPosition, flipVector(parentPivotOffset));
  return vector4(x, y, centeredPosition.z, centeredPosition.w);
}

/**
 * Calculates a pivot's offset from the layer center in parent space.
 * @param pivot - Pivot point of the layer.
 * @param size - Size of the layer.
 * @param rotation - Rotation of the layer in degrees.
 * @param scale - Flip-scale of the layer.
 * @returns Shift of the layer's pivot point.
 */
export function calculatePivotedShift(pivot: Pivot, size: Vector4, rotation: number, scale: Vector4) {
  const pivotOffset = calculatePivotOffset(pivot, size);
  return applyRotationAndScale(pivotOffset, rotation, scale);
}

/**
 * Calculates the position of the layer's pivot point relative to the parent's pivot point.
 * @param centeredPosition - Centered position of the layer.
 * @param pivot - Pivot point of the layer.
 * @param size - Size of the layer.
 * @param rotation - Rotation of the layer in degrees.
 * @param scale - Flip-scale of the layer.
 * @param options - Export options with the parent pivot and size.
 * @returns Pivoted position of the layer.
 */
export function calculatePivotedPosition(centeredPosition: Vector4, pivot: Pivot, size: Vector4, rotation: number, scale: Vector4, options: Pick<PositionExportOptions, "parentPivot" | "parentSize">) {
  const position = convertCenteredPositionToPivotedPosition(centeredPosition, options);
  const pivotShift = calculatePivotedShift(pivot, size, rotation, scale);
  const { x, y } = addVectors(position, pivotShift);
  return vector4(x, y, 0, 0);
}

/**
 * Calculates the pivoted position of the layer relative to its export parent.
 * @param layer - Layer to calculate the position for.
 * @param centeredPosition - Centered position of the layer.
 * @param pivot - Pivot point of the layer.
 * @param size - Size of the layer.
 * @param options - Export options.
 * @returns Pivoted position of the layer.
 */
function calculateLayerPivotedPosition(layer: SceneNode, centeredPosition: Vector4, pivot: Pivot, size: Vector4, options: PositionExportOptions) {
  const { rotation, scale } = inferLayerLocalTransformation(layer, options);
  return calculatePivotedPosition(centeredPosition, pivot, size, rotation, scale, options);
}

/**
 * Calculates the position of the layer in the root container.
 * @param layer - Layer to calculate the position for.
 * @param pivot - Pivot point of the layer.
 * @param options - Export options.
 * @param data - Plugin data of the layer.
 * @returns Root position of the layer.
 */
export function calculateRootPosition(layer: SceneNode, pivot: Pivot, options: PositionExportOptions, data?: PositionPluginData) {
  const size = inferSize(layer);
  const centeredPosition = calculateCenteredRootPosition(layer, size, options, data);
  if (isTemplateReference(options, data)) {
    return centeredPosition;
  }
  return calculateLayerPivotedPosition(layer, centeredPosition, pivot, size, options);
}

/**
 * Calculates the centered position of the layer in the root container.
 * @param layer - Layer to calculate the position for.
 * @param size - Size of the layer.
 * @param options - Export options.
 * @param data - Plugin data of the layer.
 * @returns Centered root position of the layer.
 */
export function calculateCenteredRootPosition(layer: SceneNode, size: Vector4, options: PositionExportOptions, data?: PositionPluginData) {
  const { parentSize } = options;
  if (isScreenPositioned(options, data)) {
    const screenSize = resolveProjectDesignScreenSize();
    const halfScreenWidth = screenSize.x / 2;
    const halfScreenHeight = screenSize.y / 2;
    const { parent } = layer;
    if (parent && (isFigmaPage(parent) || isFigmaSection(parent))) {
      return vector4(halfScreenWidth, halfScreenHeight, 0, 0);
    }
    const { x, y } = calculateCenteredPosition(layer, size, options);
    return vector4(x + halfScreenWidth, y + halfScreenHeight, 0, 0);
  }
  if (isZeroVector(parentSize)) {
    return vector4(0);
  }
  return calculateCenteredPosition(layer, size, options);
}

/**
 * Calculates a layer's position relative to its export parent.
 * @param layer - Child layer to calculate the position for.
 * @param pivot - Pivot point of the child layer.
 * @param options - Export options.
 * @param data - Plugin data of the child layer.
 * @returns Position of the child layer.
 */
export function calculateChildPosition(layer: SceneNode, pivot: Pivot, options: PositionExportOptions, data?: PositionPluginData) {
  const { parentScaleFactor } = options;
  const size = inferSize(layer);
  const centeredPosition = calculateCenteredPosition(layer, size, options);
  const resolvedPivot = isTemplateReference(options, data) ? "PIVOT_CENTER" : pivot;
  const pivotedPosition = calculateLayerPivotedPosition(layer, centeredPosition, resolvedPivot, size, options);
  return divideVectorByValue(pivotedPosition, parentScaleFactor);
}
