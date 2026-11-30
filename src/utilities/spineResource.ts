/**
 * 
 * @packageDocumentation
 */

import { getPluginData, hasChildren, isFigmaBox, isFigmaComponentInstance, resolveExportChildren } from "utilities/figma";
import { isGUIReplacedBySpine } from "utilities/gui";
import { generateSpineScenePath } from "utilities/path";
import { runVariantPipeline } from "utilities/variantPipeline";

const SPINE_VARIANT_PIPELINE: VariantPipeline<ResourceVariantPipelineData, SpineResourceData> = {
  process: extractSpineData,
};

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

function processSpineResourceData(layer: BoxLayer) {
  const data = getPluginData(layer, "defoldGUINode");
  if (canProcessSpineResourceData(data)) {
    const { replace_spine_name: name, replace_spine_path: path } = data;
    const spinePath = generateSpineScenePath(path, name);
    return { [name]: spinePath };
  }
  return null;
}

function canProcessSpineResourceData(data: WithNull<PluginGUINodeData>): data is PluginGUINodeData {
  return !!data && isGUIReplacedBySpine(data);
}

async function processChildrenSpineData(layer: BoxLayer, skipVariants: boolean) {
  let spineData: SpineResourceData = {};
  for (const child of resolveExportChildren(layer)) {
    const data = { layer: child, skipVariants };
    const childData = await extractSpineData(data);
    spineData = { ...spineData, ...childData };
  }
  return spineData;
}
