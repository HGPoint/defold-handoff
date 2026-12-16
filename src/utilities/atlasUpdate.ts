/**
 * Update pipeline stages for atlas layers.
 * @packageDocumentation
 */

import { getAtlasPluginData } from "utilities/atlas";
import { shouldUpdatePluginData } from "utilities/data";
import { isLayerAtlas, setPluginData } from "utilities/figma";

/**
 * Returns the layer as is.
 * @param layer - Atlas layer.
 * @returns Atlas layer.
 */
export function ensureAtlasLayer(layer: DataLayer) {
  return layer;
}

/**
 * Reads the current atlas data.
 * @param layer - Atlas layer.
 * @returns Atlas data, or null if not an atlas.
 */
export async function extractAtlasOriginalData(layer: DataLayer) {
  if (isLayerAtlas(layer)) {
    const pluginData = getAtlasPluginData(layer);
    return pluginData;
  }
  return null;
}

/**
 * Merges an update into the current atlas data.
 * @param layer - Atlas layer.
 * @param update - Edited data.
 * @param originalData - Current data.
 * @returns Merged data.
 */
export async function completeAtlasData(layer: DataLayer, update: PluginAtlasData, originalData: WithNull<PluginAtlasData>) {
  const completeData: PluginAtlasData = { ...originalData, ...update };
  return completeData;
}

/**
 * Stores atlas data if it changed.
 * @param layer - Atlas layer.
 * @param updateData - New data.
 * @param originalData - Current data.
 * @returns Whether the data was stored.
 */
export async function updateAtlasData(layer: DataLayer, updateData: PluginAtlasData, originalData: WithNull<PluginAtlasData>) {
  if (await shouldUpdatePluginData(layer, updateData, originalData)) {
    const guiNodeData: PluginData = { defoldAtlas: updateData };
    setPluginData(layer, guiNodeData);
    return true;
  }
  return false;
}
