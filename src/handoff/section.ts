/**
 * Section endpoints: section settings and atlas arrangement.
 * @packageDocumentation
 */

import { getPluginData, removePluginData, setPluginData } from "utilities/figma";
import { arrangeSectionAtlasesByName, packSectionAtlasesTightly } from "utilities/sectionArrangement";

/**
 * Applies UI edits to a section.
 * @param layer - Section to update.
 * @param update - Edited data.
 */
export function updateSection(layer: SectionNode, update: PluginSectionData): void {
  const pluginData = getPluginData(layer, "defoldSection");
  const sectionData: PluginData = { defoldSection: { ...pluginData, ...update } };
  setPluginData(layer, sectionData); 
}

/**
 * Removes section data from sections.
 * @param layers - Sections to unmark.
 */
export function removeSections(layers: SectionNode[]): void {
  layers.forEach(removeSection);
}


/**
 * Removes section data from a section.
 * @param layer - Section to unmark.
 */
export function removeSection(layer: SectionNode): void {
  removePluginData(layer, "defoldSection");
}

/**
 * Packs each section's atlases in name order.
 * @param layers - Sections to arrange.
 */
export function sortSectionAtlasesByName(layers: SectionNode[]): void {
  layers.forEach(arrangeSectionAtlasesByName);
}

/**
 * Packs each section's atlases as tightly as possible.
 * @param layers - Sections to arrange.
 */
export function packSectionAtlases(layers: SectionNode[]): void {
  layers.forEach(packSectionAtlasesTightly);
}
