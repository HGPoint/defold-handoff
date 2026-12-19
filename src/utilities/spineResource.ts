/**
 * Collects the Spine scenes that replace GUI nodes.
 * @packageDocumentation
 */

import { getPluginData } from "utilities/figma";
import { isGUIReplacedBySpine } from "utilities/gui";
import { generateSpineScenePath } from "utilities/path";

/**
 * Collects the Spine scene of one layer, if it is replaced by one.
 * @param layer - Layer.
 * @param spineData - Spine scenes so far.
 * @returns Spine scenes.
 */
export function collectLayerSpineData(layer: BoxLayer, spineData: SpineResourceData): SpineResourceData {
  const spineResourceData = processSpineResourceData(layer);
  const collectedData = spineResourceData ? { ...spineData, ...spineResourceData } : spineData;
  return collectedData;
}

/**
 * Gets a layer's Spine scene, if it is replaced by one.
 * @param layer - Layer.
 * @returns Spine scene path by name, or null.
 */
function processSpineResourceData(layer: BoxLayer) {
  const data = getPluginData(layer, "defoldGUINode");
  if (canProcessSpineResourceData(data)) {
    const { replace_spine_name: name, replace_spine_path: path } = data;
    const spinePath = generateSpineScenePath(path, name);
    return { [name]: spinePath };
  }
  return null;
}

/**
 * Checks whether GUI data is replaced by a Spine scene.
 * @param data - GUI data.
 * @returns Whether it uses a Spine scene.
 */
function canProcessSpineResourceData(data: WithNull<PluginGUINodeData>): data is PluginGUINodeData {
  return !!data && isGUIReplacedBySpine(data);
}
