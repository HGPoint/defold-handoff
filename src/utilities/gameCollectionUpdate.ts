/**
 * Update pipeline stages for game object layers.
 * @packageDocumentation
 */

import { shouldUpdatePluginData } from "utilities/data";
import { isLayerData, isLayerNode, setPluginData, tryUpdateFigmaLayerName } from "utilities/figma";
import { getGameObjectPluginData } from "utilities/gameCollection";
import { applySlice9CreatedSizeMode, ensureOriginalLayer, tryRefreshSlice9Placeholder } from "utilities/slice9";

/**
 * Ensures that the layer is a game object layer.
 * @param layer - Layer to ensure is a game object layer.
 * @returns Game object layer, or null if the layer is not a game object layer.
 */
export function ensureGameObjectLayer(layer: DataLayer) {
  const originalLayer = ensureOriginalLayer(layer);
  if (originalLayer && isLayerData(originalLayer)) {
    return originalLayer;
  }
  return null;
}

/**
 * Reads the current game object data.
 * @param layer - Layer to extract the game object data from.
 * @returns Game object data, or null.
 */
export async function extractGameObjectOriginalData(layer: DataLayer) {
  if (isLayerNode(layer)) {
    const pluginData = await getGameObjectPluginData(layer);
    return pluginData;
  }
  return null;
}

/**
 * Completes and sanitizes a game object update.
 * @param layer - Game object layer.
 * @param update - Edited data.
 * @param originalData - Current data.
 * @returns Prepared data.
 */
export async function preprocessGameObjectData(layer: DataLayer, update: PluginGameObjectData, originalData: WithNull<PluginGameObjectData>) {
  const completeData = completeGameObjectData(layer, update, originalData);
  sanitizeGameObjectData(completeData);
  const sizedData = applySlice9CreatedSizeMode(completeData, originalData?.slice9);
  return sizedData;
}

/**
 * Completes the game object data with the original data.
 * @param layer - Layer to complete the game object data for.
 * @param update - Updated game object data.
 * @param originalData - Original game object data.
 * @returns Complete game object data.
 */
function completeGameObjectData(layer: DataLayer, update: PluginGameObjectData, originalData: WithNull<PluginGameObjectData>) {
  const completeData: PluginGameObjectData = { ...originalData, ...update };
  return completeData;
}

/**
 * Sanitizes the game object data before updating it.
 * @param update - Game object data to sanitize.
 */
function sanitizeGameObjectData(update: PluginGameObjectData) {
  if (update.position) {
    update.position.x = 0;
    update.position.y = 0;
  }
}

/**
 * Updates the game object data.
 * @param layer - Layer to update the game object data for.
 * @param updateData - Updated game object data.
 * @param originalData - Original game object data.
 * @returns Whether the game object data was updated.
 */
export async function updateGameObjectData(layer: DataLayer, updateData: PluginGameObjectData, originalData: WithNull<PluginGameObjectData>) {
  if (await shouldUpdatePluginData(layer, updateData, originalData)) {
    const gameObjectData: PluginData = { defoldGameObject: { ...updateData } };
    setPluginData(layer, gameObjectData);
    return true;
  }
  return false;
}

/**
 * Updates the game object layer.
 * @param layer - Layer to update.
 * @param updateData - Updated game object data.
 * @param originalData - Original game object data.
 */
export async function updateGameObjectLayer(layer: DataLayer, updateData: PluginGameObjectData, originalData: WithNull<PluginGameObjectData>) {
  if (isLayerNode(layer)) {
    tryUpdateFigmaLayerName(layer, updateData.id);
    tryRefreshSlice9Placeholder(layer, updateData.slice9, originalData?.slice9);
  }
}
