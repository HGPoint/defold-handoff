/**
 * Runs pipelines over the variants a layer exports.
 * @packageDocumentation
 */

import delay from "utilities/delay";
import { getPluginData, isFigmaComponentInstance, isLayerData } from "utilities/figma";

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
 * Runs a pipeline over every exported variant, then restores the initial variant.
 * @param input - Pipeline input.
 * @param variants - Exported variants.
 * @param pipeline - Variant pipeline.
 * @param data - Data so far.
 * @returns Collected data.
 */
async function processVariants<TData extends { layer: SceneNode }, TProcessedData>(input: TData, variants: Record<string, string[]>, pipeline: VariantPipeline<TData, TProcessedData>, data: TProcessedData) {
  const { layer } = input;
  if (isFigmaComponentInstance(layer)) {
    const initialVariant = resolveInitialVariantValues(layer, variants);
    const variantPairs = Object.entries(variants);
    for (const [ variantName, variantValues ] of variantPairs) {
      data = await processVariantGroup<TData, TProcessedData>(input, variantName, variantValues, pipeline, data);
      await switchVariantLayer(layer, variantName, initialVariant[variantName]);
    }
  }
  return data;
}

/**
 * Runs a pipeline over each value of a variant property.
 * @param input - Pipeline input.
 * @param variantName - Variant property.
 * @param variantValues - Values to export.
 * @param pipeline - Variant pipeline.
 * @param data - Data so far.
 * @returns Collected data.
 */
async function processVariantGroup<TData extends { layer: SceneNode }, TProcessedData>(input: TData, variantName: string, variantValues: string[], pipeline: VariantPipeline<TData, TProcessedData>, data: TProcessedData) {
  const { layer } = input;
  if (isFigmaComponentInstance(layer)) {
    for (const variantValue of variantValues) {
      await switchVariantLayer(layer, variantName, variantValue);
      const variantData = await pipeline.process(input);
      data = { ...data, ...variantData };
    }
  }
  return data;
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
 * Reads an instance's current values for the exported properties.
 * @param layer - Instance.
 * @param variants - Exported variants.
 * @returns Current values.
 */
export function resolveInitialVariantValues(layer: SceneNode, variants: Record<string, string[]>) {
  const initialVariant: Record<string, string> = {};
  if (isFigmaComponentInstance(layer)) {
    for (const variantName of Object.keys(variants)) {
      if (layer.variantProperties && !!layer.variantProperties[variantName]) {
        initialVariant[variantName] = layer.variantProperties[variantName];
      }
    }
  }
  return initialVariant;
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
}
