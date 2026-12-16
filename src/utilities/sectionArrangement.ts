/**
 * Arranges atlases inside sections.
 * @packageDocumentation
 */

import config from "config/config.json";
import { packItemsCompactly, packItemsInOrder } from "utilities/atlasPacking";
import { isFigmaSceneNode, isLayerAtlas } from "utilities/figma";
import { reorderChildrenInLayersPanel } from "utilities/layerOrder";
import { compareNames } from "utilities/nameComparison";
import { resolveSectionSize } from "utilities/sectionLayout";

/**
 * Collects the atlases of the section, sorted by name.
 * @param section - Section.
 * @returns Atlases in natural name order.
 */
function collectSortedSectionAtlases(section: SectionNode): ComponentSetNode[] {
  const atlases = section.children.filter((child): child is ComponentSetNode => isFigmaSceneNode(child) && isLayerAtlas(child));
  return [...atlases].sort((first, second) => compareNames(first.name, second.name));
}

/**
 * Converts the atlas into a layout item.
 * @param atlas - Atlas.
 * @returns Layout item with the atlas id and whole-pixel size.
 */
function convertAtlasToItem(atlas: ComponentSetNode): PackingItem {
  const { id, width, height } = atlas;
  return { id, width: Math.ceil(width), height: Math.ceil(height) };
}

/**
 * Measures how far a section's non-atlas layers reach, so resizing keeps them.
 * @param section - Section.
 * @returns Right and bottom edges of the other layers, in section space.
 */
function measureOtherLayersExtent(section: SectionNode): { right: number, bottom: number } {
  const otherLayers = section.children.filter(child => !isLayerAtlas(child));
  const right = otherLayers.reduce((maximum, layer) => Math.max(maximum, layer.x + layer.width), 0);
  const bottom = otherLayers.reduce((maximum, layer) => Math.max(maximum, layer.y + layer.height), 0);
  return { right, bottom };
}

/**
 * Moves atlases into place and resizes the section to fit.
 * @param section - Section.
 * @param atlases - Atlases of the section.
 * @param layout - Layout to apply.
 */
function applySectionLayout(section: SectionNode, atlases: ComponentSetNode[], layout: PackingLayout) {
  const padding = config.sectionPadding;
  const atlasesById = new Map(atlases.map(atlas => [atlas.id, atlas]));
  layout.placements.forEach(({ id, x, y }) => {
    const atlas = atlasesById.get(id);
    if (atlas) {
      atlas.x = padding + x;
      atlas.y = padding + y;
    }
  });
  const otherLayersExtent = measureOtherLayersExtent(section);
  const { width, height } = resolveSectionSize(layout, padding, otherLayersExtent);
  section.resizeWithoutConstraints(width, height);
}

/**
 * Packs a section's atlases tightly in name order.
 * @param section - Section.
 */
export function arrangeSectionAtlasesByName(section: SectionNode) {
  const atlases = collectSortedSectionAtlases(section);
  const items = atlases.map(convertAtlasToItem);
  const totalWidth = items.reduce((total, item) => total + item.width + config.sectionAtlasSpacing, 0);
  const options = { spacing: config.sectionAtlasSpacing, maxWidth: totalWidth };
  const layout = packItemsInOrder(items, options);
  applySectionLayout(section, atlases, layout);
  reorderChildrenInLayersPanel(section, atlases);
}

/**
 * Packs a section's atlases as compactly as possible.
 * @param section - Section.
 */
export function packSectionAtlasesTightly(section: SectionNode) {
  const atlases = collectSortedSectionAtlases(section);
  const items = atlases.map(convertAtlasToItem);
  const totalWidth = items.reduce((total, item) => total + item.width + config.sectionAtlasSpacing, 0);
  const options = { spacing: config.sectionAtlasSpacing, maxWidth: totalWidth };
  const layout = packItemsCompactly(items, options);
  applySectionLayout(section, atlases, layout);
}
