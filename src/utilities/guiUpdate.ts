/**
 * Update pipeline stages for GUI node layers.
 * @packageDocumentation
 */

import { shouldUpdatePluginData } from "utilities/data";
import delay from "utilities/delay";
import { isFigmaSceneNode, isLayerData, isLayerNode, selectFigmaLayer, setPluginData, tryUpdateFigmaLayerName, tryUpdateFigmaLayerScale } from "utilities/figma";
import { getGUINodePluginData } from "utilities/gui";
import { ensureActionableLayer, ensureOriginalLayer, slice9WasCreated, tryRefreshSlice9Placeholder } from "utilities/slice9";
import { omitNullProperties } from "utilities/objectProperties";
import { mirrorTemplateReplacement } from "utilities/templateReplacement";

/**
 * Ensures that the layer is a GUI node layer.
 * @param layer - Layer to ensure is a GUI node layer.
 * @returns GUI node layer, or null if the layer is not a GUI node layer.
 */
export function ensureGUILayer(layer: DataLayer) {
  const originalLayer = ensureOriginalLayer(layer);
  if (originalLayer && isLayerData(originalLayer)) {
    return originalLayer;
  }
  return null;
}

/**
 * Extracts the GUI node data before updating it.
 * @param layer - Layer to extract the GUI node data from.
 * @returns Original GUI node data, or null if the layer is not a GUI node layer.
 */
export async function extractGUIOriginalData(layer: DataLayer) {
  if (isLayerNode(layer)) {
    const pluginData = getGUINodePluginData(layer);
    return pluginData;
  }
  return null;
}

/**
 * Completes the GUI node data with the original data.
 * @param layer - Layer to complete the GUI node data for.
 * @param update - Updated GUI node data.
 * @param originalData - Original GUI node data.
 * @returns Complete GUI node data.
 */
export async function completeGUIData(layer: DataLayer, update: PluginGUINodeData, originalData: WithNull<PluginGUINodeData>) {
  // Null marks a setting that differs across a multiple selection, never a value to store: it is dropped, and so are nulls stored by earlier versions.
  const storedData = originalData ? omitNullProperties(originalData) : {};
  const updatedData = omitNullProperties(update);
  const completeData = { ...storedData, ...updatedData } as PluginGUINodeData;
  const mirroredData = mirrorTemplateReplacement(completeData);
  return mirroredData;
}

/**
 * Updates the GUI node data.
 * @param layer - Layer to update the GUI node data for.
 * @param updateData - Updated GUI node data.
 * @param originalData - Original GUI node data.
 * @returns Whether the GUI node data was updated.
 */
export async function updateGUIData(layer: DataLayer, updateData: PluginGUINodeData, originalData: WithNull<PluginGUINodeData>) {
  if (await shouldUpdatePluginData(layer, updateData, originalData)) {
    const guiNodeData: PluginData = { defoldGUINode: updateData };
    setPluginData(layer, guiNodeData);
    return true;
  }
  return false;
}

/**
 * Updates the GUI node layer.
 * @param layer - Layer to update.
 * @param updateData - Updated GUI node data.
 * @param originalData - Original GUI node data.
 */
export async function updateGUILayer(layer: DataLayer, updateData: PluginGUINodeData, originalData: WithNull<PluginGUINodeData>) {
  if (isLayerNode(layer)) {
    tryUpdateFigmaLayerName(layer, updateData.id);
    tryRefreshSlice9Placeholder(layer, updateData.slice9, originalData?.slice9);
    // A slice 9 node is scaled through its placeholder, so its corner frames scale with it.
    const scaledLayer = ensureActionableLayer(layer);
    if (isLayerNode(scaledLayer)) {
      tryUpdateFigmaLayerScale(scaledLayer, updateData.scale_factor, originalData?.scale_factor, updateData.pivot);
    }
    trySelectCreatedSlice9Placeholder(layer, updateData.slice9, originalData?.slice9);
  }
}

/**
 * Selects the new slice 9 placeholder after slice 9 is turned on.
 * @param layer - GUI node layer.
 * @param updatedSlice9 - New slice 9 borders.
 * @param originalSlice9 - Previous slice 9 borders.
 */
async function trySelectCreatedSlice9Placeholder(layer: DataLayer, updatedSlice9: Vector4, originalSlice9?: Vector4) {
  if (slice9WasCreated(updatedSlice9, originalSlice9)) {
    await delay(0.1);
    if (layer.parent && isFigmaSceneNode(layer.parent)) {
      selectFigmaLayer(layer.parent, true);
    }
  }
}
