/**
 * Works out where a copied GUI node sat in its Figma parent, so it can be pasted back in place.
 * @packageDocumentation
 */

import config from "config/config.json";
import { isFigmaRectangle, isFigmaText } from "utilities/figma";
import { findGUIExportParent, resolveGUIInheritedScaleFactor, resolveGUINodePluginData } from "utilities/gui";
import { inferFigmaSize, inferTextPivot, resolveLayerAbsoluteTransform } from "utilities/inference";
import { multiplyVectorByValue, readableVector, snapPositionToIntegers, subVectors, vector4 } from "utilities/math";
import { calculateChildPosition, calculateRootPosition } from "utilities/pivot";

/**
 * Parent data used to position the copied node.
 */
type GUICopyPlacementOptions = Omit<ExportParentData, "parentId"> & { asTemplate: boolean };

/**
 * Key of the clipboard comment that the Defold paste extension reads.
 */
export const GUI_COPY_ORIGINAL_OFFSET_KEY = "defold_handoff_original_offset";

/**
 * Gets the pivot the copied layer's GUI node is exported with.
 * @param layer - Copied layer.
 * @returns Pivot.
 */
function resolveCopiedGUINodePivot(layer: ExportableLayer): Pivot {
  if (isFigmaText(layer)) {
    return inferTextPivot(layer);
  }
  if (isFigmaRectangle(layer)) {
    return "PIVOT_CENTER";
  }
  const pluginData = resolveGUINodePluginData(layer);
  return pluginData?.pivot || config.guiNodeDefaultValues.pivot;
}

/**
 * Builds the options the copy uses for its root node, matching a GUI export rooted at the layer.
 * @param layer - Copied layer.
 * @param asTemplate - Whether the layer is copied as a template.
 * @returns Placement options.
 */
function resolveCopyRootOptions(layer: ExportableLayer, asTemplate: boolean): GUICopyPlacementOptions {
  const parentSize = vector4(layer.width, layer.height, 0, 0);
  const parentTransform = resolveLayerAbsoluteTransform(layer);
  return {
    parentPivot: config.guiNodeDefaultValues.pivot,
    parentSize,
    parentTransform,
    parentScaleFactor: config.guiNodeDefaultSpecialValues.scale_factor,
    asTemplate,
  };
}

/**
 * Builds the options a full export would use for the layer inside its export parent.
 * @param layer - Copied layer.
 * @param exportParent - Layer that becomes the parent GUI node.
 * @param asTemplate - Whether the layer is copied as a template.
 * @returns Placement options.
 */
function resolveExportParentOptions(layer: ExportableLayer, exportParent: BoxLayer, asTemplate: boolean): GUICopyPlacementOptions {
  const parentData = resolveGUINodePluginData(exportParent);
  const parentPivot = parentData?.pivot || config.guiNodeDefaultValues.pivot;
  const parentSize = inferFigmaSize(exportParent);
  const parentTransform = resolveLayerAbsoluteTransform(exportParent);
  const parentScaleFactor = resolveGUIInheritedScaleFactor(layer);
  return {
    parentPivot,
    parentSize,
    parentTransform,
    parentScaleFactor,
    asTemplate,
  };
}

/**
 * Calculates the shift from a node's copied position to its position in its original parent.
 * @param copyPosition - Position in the copy.
 * @param originalPosition - Position inside the original parent.
 * @param targetScaleRatio - Target / design scale ratio.
 * @returns Offset to add to the pasted root nodes.
 */
export function calculateGUICopyOriginalOffset(copyPosition: Vector4, originalPosition: Vector4, targetScaleRatio: number): Vector4 {
  const snappedCopyPosition = snapPositionToIntegers(copyPosition);
  const snappedOriginalPosition = snapPositionToIntegers(originalPosition);
  const designOffset = subVectors(snappedOriginalPosition, snappedCopyPosition);
  const targetOffset = multiplyVectorByValue(designOffset, targetScaleRatio);
  const planarOffset = vector4(targetOffset.x, targetOffset.y, 0, 0);
  return readableVector(planarOffset);
}

/**
 * Works out the copied layer's offset from its copied position to where it sits in its Figma parent.
 * @param layer - Copied layer.
 * @param asTemplate - Whether the layer is copied as a template.
 * @param targetScaleRatio - Target / design scale ratio.
 * @returns Offset, or null if the layer has no parent GUI node.
 */
export function resolveGUICopyOriginalOffset(layer: ExportableLayer, asTemplate: boolean, targetScaleRatio: number): WithNull<Vector4> {
  const exportParent = findGUIExportParent(layer);
  let offset: WithNull<Vector4> = null;
  if (exportParent) {
    const pivot = resolveCopiedGUINodePivot(layer);
    const pluginData = resolveGUINodePluginData(layer);
    const copyRootOptions = resolveCopyRootOptions(layer, asTemplate);
    const exportParentOptions = resolveExportParentOptions(layer, exportParent, asTemplate);
    const copyPosition = calculateRootPosition(layer, pivot, copyRootOptions, pluginData);
    const originalPosition = calculateChildPosition(layer, pivot, exportParentOptions, pluginData);
    offset = calculateGUICopyOriginalOffset(copyPosition, originalPosition, targetScaleRatio);
  }
  return offset;
}

/**
 * Formats the clipboard comment line that carries the original offset.
 * @param offset - Offset to add to the pasted root nodes.
 * @returns Comment line.
 */
export function formatGUICopyOriginalOffsetComment(offset: Vector4): string {
  return `# ${GUI_COPY_ORIGINAL_OFFSET_KEY}: ${offset.x} ${offset.y}\n`;
}

/**
 * Prepends the original offset comment to a copied GUI, if there is an offset.
 * @param gui - Serialized GUI.
 * @param offset - Offset, or null.
 * @returns Serialized GUI with the comment.
 */
export function annotateGUICopyOriginalOffset(gui: SerializedGUIData, offset: WithNull<Vector4>): SerializedGUIData {
  let annotatedGUI = gui;
  if (offset) {
    const comment = formatGUICopyOriginalOffsetComment(offset);
    annotatedGUI = { ...gui, data: `${comment}${gui.data}` };
  }
  return annotatedGUI;
}
