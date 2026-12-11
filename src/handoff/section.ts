/**
 * Provides endpoints for managing contextual resource organization features using Figma sections, primarily focusing on configuration (e.g., bundling and combining atlases, managing layers and materials).
 * @packageDocumentation
 */

import { getPluginData, removePluginData, setPluginData } from "utilities/figma";
import { arrangeSectionAtlasesByName, packSectionAtlasesTightly } from "utilities/sectionArrangement";

/**
 * Updates the data bound to a section.
 * @param layer - The section to update.
 * @param update - The update data to apply.
 */
export function updateSection(layer: SectionNode, update: PluginSectionData): void {
  const pluginData = getPluginData(layer, "defoldSection");
  const sectionData: PluginData = { defoldSection: { ...pluginData, ...update } };
  setPluginData(layer, sectionData); 
}

/**
 * Destroys an array of context sections, by removing bound context section data from the Figma sections.
 * @param layers - The context sections to destroy.
 */
export function removeSections(layers: SectionNode[]): void {
  layers.forEach(removeSection);
}


/**
 * Destroys a context section, by removing bound context section data from the Figma layer.
 * @param layer - The section layer to reset.
 */
export function removeSection(layer: SectionNode): void {
  removePluginData(layer, "defoldSection");
}

/**
 * Packs the atlases of each section tightly in name order.
 * @param layers - The sections to arrange.
 */
export function sortSectionAtlasesByName(layers: SectionNode[]): void {
  layers.forEach(arrangeSectionAtlasesByName);
}

/**
 * Packs the atlases of each section as tightly as possible.
 * @param layers - The sections to arrange.
 */
export function packSectionAtlases(layers: SectionNode[]): void {
  layers.forEach(packSectionAtlasesTightly);
}
