/**
 * Plugin data checks shared by GUI and game objects.
 * @packageDocumentation
 */

import { PROJECT_CONFIG } from "handoff/project";
import { getPluginData, isFigmaComponentInstance, isFigmaRectangle, isLayerData, isLayerExportable, isLayerGUINode, isLayerGameObject, isLayerSprite } from "utilities/figma";
import { isSlice9PlaceholderLayer, isSlice9ServiceLayer } from "utilities/slice9";

/**
 * Checks whether a layer's data was already inferred.
 * @param layer - Layer.
 * @param pluginDataKey - Plugin data key.
 * @returns Whether it was inferred.
 */
export function isLayerInferred(layer: SceneNode, pluginDataKey: "defoldGUINode" | "defoldGameObject"): boolean {
  if (isLayerData(layer)) {
    const data = getPluginData(layer, pluginDataKey);
    const inferred = !!data && data.inferred;
    return inferred;
  }
  return false;
}

/**
 * Checks whether a layer is skipped on export.
 * @param layer - Layer.
 * @param data - Plugin data.
 * @returns Whether it is skipped.
 */
export async function isLayerSkippable(layer: ExportableLayer, data: GUINodeData | GameObjectData | PluginGUINodeData | PluginGameObjectData): Promise<boolean> {
  return isLayerSkipped(layer, data);
}

/**
 * Checks whether a layer is skipped by its settings, name or as a slice 9 placeholder.
 * @param layer - Layer.
 * @param data - Skip setting, if any.
 * @returns Whether it is skipped.
 */
export function isLayerSkipped(layer: SceneNode, data?: WithNull<Pick<GUINodeSettingsData, "skip">>): boolean {
  return !!data?.skip ||
    layer.name.startsWith(PROJECT_CONFIG.autoskip) ||
    isSlice9PlaceholderLayer(layer);
}

/**
 * Checks whether a layer can be exported.
 * @param layer - Layer.
 * @returns Whether it can be exported.
 */
export function canProcessChildLayer(layer: SceneNode): layer is ExportableLayer {
  return (isLayerExportable(layer) || isFigmaRectangle(layer)) && !isSlice9ServiceLayer(layer);
}

/**
 * Checks whether plugin data should be stored.
 * @param layer - Layer.
 * @param updatedPluginData - New data.
 * @param pluginData - Current data.
 * @returns Whether to store it.
 */
export async function shouldUpdatePluginData<T extends Record<string, unknown>>(layer: DataLayer, updatedPluginData: T, pluginData?: WithNull<T>) {
  if (!pluginData) {
    if (await isLayerSprite(layer)) {
      return true;
    } else if (isFigmaComponentInstance(layer)) {
      return false;
    }
    return true;
  }
  return await isDataUpdated(pluginData, updatedPluginData);
}

/**
 * Checks whether any value changed.
 * @param data - Current data.
 * @param updatedData - New data.
 * @returns Whether it changed.
 */
export async function isDataUpdated<T extends Record<string, unknown>>(data: T, updatedData: T) {
  const keys = Object.keys(updatedData) as (keyof T)[];
  const dataUpdated = keys.some((key) => isDataValueUpdated(data[key], updatedData[key]));
  return dataUpdated;
}

/**
 * Checks whether a value changed.
 * @param value - Current value.
 * @param updatedValue - New value.
 * @returns Whether it changed.
 */
function isDataValueUpdated<T>(value: T, updatedValue: T) {
  return JSON.stringify(value) !== JSON.stringify(updatedValue);
}

/**
 * Gets the plugin data key a layer uses.
 * @param layer - Layer.
 * @returns GUI or game object key, or null.
 */
export function resolvePluginDataKey(layer: SceneNode): WithNull<"defoldGUINode" | "defoldGameObject"> {
  if (isLayerGUINode(layer)) {
    return "defoldGUINode";
  } else if (isLayerGameObject(layer)) {
    return "defoldGameObject";
  }
  return null;
}
