/**
 * Resolves section context: GUI layers, materials and naming settings.
 * @packageDocumentation
 */

import config from "config/config.json";
import { getPluginData, isFigmaPage, isLayerContextSection } from "utilities/figma";

/**
 * Gets the context settings for a layer from its section.
 * @param layer - Layer.
 * @returns Context settings.
 */
export function generateContextData(layer: SceneNode): PluginContextData {
  const section = findSectionWithContextData(layer);
  if (section) {
    return generateContextDataFromSection(section);
  }
  return generateDefaultContextData();
}

/**
 * Finds the nearest ancestor section with context settings.
 * @param layer - Layer.
 * @returns Section, or null.
 */
export function findSectionWithContextData(layer: BaseNode): WithNull<SectionNode> {
  if (!layer || isFigmaPage(layer)) {
    return null;
  }
  if (isLayerContextSection(layer)) {
    return layer;
  }
  const { parent } = layer;
  if (parent) {
    return findSectionWithContextData(parent);
  }
  return null;
}

/**
 * Reads context settings from a section.
 * @param section - Section.
 * @returns Context settings.
 */
function generateContextDataFromSection(section: SectionNode): PluginContextData {
  const pluginData = getPluginData(section, "defoldSection");
  const layers = [ ...config.sectionDefaultValues.layers, ...(pluginData?.layers || []) ];
  const materials = pluginData?.materials || config.sectionDefaultValues.materials;
  const ignorePrefixes = pluginData?.ignorePrefixes || config.sectionDefaultValues.ignorePrefixes;
  return {
    layers,
    materials,
    ignorePrefixes
  };
}

/**
 * Gets the default context settings.
 * @returns Context settings.
 */
function generateDefaultContextData(): PluginContextData {
  const { layers, materials, ignorePrefixes } = config.sectionDefaultValues;
  return {
    layers,
    materials,
    ignorePrefixes,
  };
}
