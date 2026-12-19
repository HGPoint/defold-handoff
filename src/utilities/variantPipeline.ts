/**
 * Runs pipelines over the variants a layer exports.
 * @packageDocumentation
 */

import delay from "utilities/delay";
import { clearMainComponentCache, getPluginData, isFigmaComponentInstance, isLayerData } from "utilities/figma";

/**
 * Runs a pipeline over a layer's exported variants.
 * @param pipeline - Variant pipeline.
 * @param input - Pipeline input.
 * @param data - Data so far.
 * @returns Collected data.
 */
export async function runVariantPipeline<TData extends { layer: SceneNode }, TProcessedData>(pipeline: VariantPipeline<TData, TProcessedData>, input: TData, data: TProcessedData) {
  const { layer } = input;
  const variants = extractExportVariants(layer);
  if (variants) {
    data = await processVariants<TData, TProcessedData>(input, variants, pipeline, data);
  }
  return data;
}

/**
 * Runs a pipeline over every exported variant.
 * @param input - Pipeline input.
 * @param variants - Exported variants.
 * @param pipeline - Variant pipeline.
 * @param data - Data so far.
 * @returns Collected data.
 */
async function processVariants<TData extends { layer: SceneNode }, TProcessedData>(input: TData, variants: Record<string, string[]>, pipeline: VariantPipeline<TData, TProcessedData>, data: TProcessedData) {
  const { layer } = input;
  let collectedData = data;
  if (isFigmaComponentInstance(layer)) {
    const variantPairs = Object.entries(variants);
    const mergeVariantData = async (dataSoFar: TProcessedData) => {
      const variantData = await pipeline.process(input);
      return { ...dataSoFar, ...variantData };
    };
    for (const [ variantName, variantValues ] of variantPairs) {
      collectedData = await reduceVariantValues(layer, variantName, variantValues, collectedData, mergeVariantData);
    }
  }
  return collectedData;
}

/**
 * Switches an instance through the values of a variant property and collects a result for each,
 * restoring the initial value afterwards even if a step fails.
 * @param layer - Instance.
 * @param variantName - Variant property.
 * @param variantValues - Values to switch through.
 * @param initialAccumulator - Result before the first value.
 * @param step - Work done with the instance switched to a value.
 * @returns Result after the last value.
 */
export async function reduceVariantValues<TAccumulator>(layer: InstanceNode, variantName: string, variantValues: readonly string[], initialAccumulator: TAccumulator, step: (accumulator: TAccumulator, variantValue: string) => Promise<TAccumulator>): Promise<TAccumulator> {
  const initialValue = layer.variantProperties?.[variantName];
  let accumulator = initialAccumulator;
  try {
    for (const variantValue of variantValues) {
      await switchVariantLayer(layer, variantName, variantValue);
      accumulator = await step(accumulator, variantValue);
    }
  } finally {
    if (initialValue !== undefined) {
      await switchVariantLayer(layer, variantName, initialValue);
    }
  }
  return accumulator;
}

/**
 * Reads a layer's export variants setting.
 * @param layer - Layer.
 * @returns Values by variant property, or null.
 */
export function extractExportVariants(layer: SceneNode) {
  if (isLayerData(layer)) {
    const pluginData = getPluginData(layer, "defoldGUINode");
    if (pluginData?.export_variants) {
      const variantPairs = pluginData.export_variants.split(",");
      const exportVariants = resolveExportVariants(variantPairs);
      return exportVariants;
    }
  }
  return null;
}

/**
 * Groups variant pairs by property.
 * @param variantPairs - Property=value pairs.
 * @returns Values by property.
 */
export function resolveExportVariants(variantPairs: string[]) {
  return variantPairs.reduce(extractedExportVariantReducer, {});
}

/**
 * Adds a variant pair to the grouped values.
 * @param exportVariants - Values so far.
 * @param variantPair - Property=value pair.
 * @returns Values by property.
 */
function extractedExportVariantReducer(exportVariants: Record<string, string[]>, variantPair: string) {
  const [variantName, variantValue] = variantPair.split("=");
  if (variantName && variantValue) {
    if (!exportVariants[variantName]) {
      exportVariants[variantName] = [];
    }
    exportVariants[variantName].push(variantValue);
  }
  return exportVariants;
}

/**
 * Switches an instance to a variant value and waits for Figma.
 * @param layer - Instance.
 * @param variantName - Variant property.
 * @param variantValue - Value.
 */
async function switchVariantLayer(layer: InstanceNode, variantName: string, variantValue: string) {
  layer.setProperties({ [variantName]: variantValue });
  await delay(100);
  clearMainComponentCache();
}
