/**
 * Collects the textures, fonts and Spine scenes a GUI uses in one walk, switching each instance's export variants once.
 * @packageDocumentation
 */

import { hasChildren, isFigmaBox, isFigmaComponentInstance, isLayerExportable, resolveExportChildren } from "utilities/figma";
import { collectLayerFontData } from "utilities/font";
import { collectLayerSpineData } from "utilities/spineResource";
import { collectLayerTextureData } from "utilities/texture";
import { extractExportVariants, reduceVariantValues } from "utilities/variantPipeline";

/**
 * Creates empty GUI resources.
 * @returns Empty resources.
 */
function createEmptyGUIResourceData(): GUIResourceData {
  return { textures: {}, fonts: {}, spines: {} };
}

/**
 * Merges resources, entries of the second winning.
 * @param first - Resources so far.
 * @param second - Resources to add.
 * @returns Merged resources.
 */
function mergeGUIResourceData(first: GUIResourceData, second: GUIResourceData): GUIResourceData {
  return {
    textures: { ...first.textures, ...second.textures },
    fonts: { ...first.fonts, ...second.fonts },
    spines: { ...first.spines, ...second.spines },
  };
}

/**
 * Collects the resources of one layer, without its children or variants.
 * @param data - Layer and export options.
 * @param resources - Resources so far.
 * @returns Resources.
 */
async function collectLayerGUIResourceData(data: TextureVariantPipelineData, resources: GUIResourceData): Promise<GUIResourceData> {
  const { layer } = data;
  const textures = await collectLayerTextureData(data, resources.textures);
  const fonts = collectLayerFontData(layer, resources.fonts);
  const spines = isFigmaBox(layer) ? collectLayerSpineData(layer, resources.spines) : resources.spines;
  return { textures, fonts, spines };
}

/**
 * Collects the resources of a layer's children.
 * @param layer - Parent layer.
 * @param data - Export options.
 * @param resources - Resources so far.
 * @returns Resources.
 */
async function collectChildrenGUIResourceData(layer: BoxLayer, data: TextureVariantPipelineData, resources: GUIResourceData): Promise<GUIResourceData> {
  let collectedResources = resources;
  for (const child of resolveExportChildren(layer)) {
    const childData = { ...data, layer: child };
    collectedResources = await extractGUIResourceData(childData, collectedResources);
  }
  return collectedResources;
}

/**
 * Collects the resources of an instance's export variants, switching each variant once for all resource kinds.
 * @param layer - Instance.
 * @param data - Export options.
 * @param resources - Resources so far.
 * @returns Resources.
 */
async function collectVariantGUIResourceData(layer: InstanceNode, data: TextureVariantPipelineData, resources: GUIResourceData): Promise<GUIResourceData> {
  const variants = extractExportVariants(layer);
  let collectedResources = resources;
  if (variants) {
    const variantData = { ...data, layer, skipVariants: true };
    const collectVariant = async (accumulatedResources: GUIResourceData) => {
      const emptyResources = createEmptyGUIResourceData();
      const variantResources = await extractGUIResourceData(variantData, emptyResources);
      return mergeGUIResourceData(accumulatedResources, variantResources);
    };
    for (const [ variantName, variantValues ] of Object.entries(variants)) {
      collectedResources = await reduceVariantValues(layer, variantName, variantValues, collectedResources, collectVariant);
    }
  }
  return collectedResources;
}

/**
 * Collects the textures, fonts and Spine scenes of a layer tree and its export variants.
 * @param data - Layer and export options.
 * @param resources - Resources so far.
 * @returns Resources.
 */
export async function extractGUIResourceData(data: TextureVariantPipelineData, resources: GUIResourceData = createEmptyGUIResourceData()): Promise<GUIResourceData> {
  const { layer, skipVariants } = data;
  let collectedResources = resources;
  if (isLayerExportable(layer)) {
    collectedResources = await collectLayerGUIResourceData(data, collectedResources);
    if (isFigmaBox(layer) && hasChildren(layer)) {
      collectedResources = await collectChildrenGUIResourceData(layer, data, collectedResources);
    }
    if (isFigmaBox(layer) && !skipVariants && isFigmaComponentInstance(layer)) {
      collectedResources = await collectVariantGUIResourceData(layer, data, collectedResources);
    }
  }
  return collectedResources;
}
