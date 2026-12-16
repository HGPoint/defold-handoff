/**
 * Collects the Spine scenes that replace GUI nodes.
 * @packageDocumentation
 */

import { getPluginData, hasChildren, isFigmaBox, isFigmaComponentInstance, resolveExportChildren } from "utilities/figma";
import { isGUIReplacedBySpine } from "utilities/gui";
import { generateSpineScenePath } from "utilities/path";
import { runVariantPipeline } from "utilities/variantPipeline";

/**
 * Pipeline that collects Spine scenes from a layer and its variants.
 */
const SPINE_VARIANT_PIPELINE: VariantPipeline<ResourceVariantPipelineData, SpineResourceData> = {
  process: extractSpineData,
};

/**
 * Collects Spine scenes from a layer tree.
 * @param data - Layer and variant options.
 * @param spineData - Spine scenes so far.
 * @returns Spine scene paths by name.
 */
export async function extractSpineData(data: ResourceVariantPipelineData, spineData: SpineResourceData = {}): Promise<SpineResourceData> {
  const { layer, skipVariants } = data;
  if (isFigmaBox(layer)) {
    const spineResourceData = processSpineResourceData(layer);
    if (spineResourceData) {
      spineData = { ...spineData, ...spineResourceData };
    }
    if (hasChildren(layer)) {
      const childrenData = await processChildrenSpineData(layer, skipVariants);
      spineData = { ...spineData, ...childrenData };
    }
    if (!skipVariants && isFigmaComponentInstance(layer)) {
      const variantData = await runVariantPipeline(SPINE_VARIANT_PIPELINE, { layer, skipVariants: true }, spineData);
      spineData = { ...spineData, ...variantData };
    }
  }
  return spineData;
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

/**
 * Collects Spine scenes from a layer's children.
 * @param layer - Parent layer.
 * @param skipVariants - Whether to skip variants.
 * @returns Spine scene paths by name.
 */
async function processChildrenSpineData(layer: BoxLayer, skipVariants: boolean) {
  let spineData: SpineResourceData = {};
  for (const child of resolveExportChildren(layer)) {
    const data = { layer: child, skipVariants };
    const childData = await extractSpineData(data);
    spineData = { ...spineData, ...childData };
  }
  return spineData;
}
