/**
 * Pure helpers for remembering the panel's scroll position.
 * @packageDocumentation
 */

import { ANCHOR_TOLERANCE } from "config/constants";
import { areMultipleAtlasesSelected, areMultipleGameObjectsSelected, areMultipleGUINodesSelected, areMultipleLayersSelected, areMultipleSectionsSelected, areMultipleSpritesSelected, isAtlasSelected, isGameObjectSelected, isGUINodeSelected, isLayerSelected, isSectionSelected, isSpriteSelected } from "utilities/selection";

/**
 * Page kinds and their checks, in the order the mode pages test them.
 */
const PAGE_KIND_CHECKS: [ PageKind, (selection: SelectionUIData) => boolean ][] = [
  [ "sections", areMultipleSectionsSelected ],
  [ "section", isSectionSelected ],
  [ "atlases", areMultipleAtlasesSelected ],
  [ "atlas", isAtlasSelected ],
  [ "sprites", areMultipleSpritesSelected ],
  [ "sprite", isSpriteSelected ],
  [ "guiNodes", areMultipleGUINodesSelected ],
  [ "guiNode", isGUINodeSelected ],
  [ "gameObjects", areMultipleGameObjectsSelected ],
  [ "gameObject", isGameObjectSelected ],
  [ "layers", areMultipleLayersSelected ],
  [ "layer", isLayerSelected ],
];

/**
 * Resolves the kind of page shown for a selection. Maintenance Mode has one page for any layer.
 * @param selection - Selection.
 * @param mode - UI mode.
 * @returns Page kind.
 */
export function resolvePageKind(selection: SelectionUIData, mode: UIMode): PageKind {
  if (mode === "maintenance") {
    return selection.meta?.inspection ? "layer" : "project";
  }
  const match = PAGE_KIND_CHECKS.find(([ , isKindSelected ]) => isKindSelected(selection));
  const [ kind ] = match ?? [ "project" as const ];
  return kind;
}

/**
 * Collects the ids of the selected layers.
 * @param selection - Selection.
 * @returns Selected layer ids.
 */
function collectSelectedIds(selection: SelectionUIData): string[] {
  const { gui, gameObjects, atlases, sprites, sections, layers } = selection;
  const nodeIds = [ ...gui, ...gameObjects ].map(node => node.figma_node_id);
  const layerIds = [ ...atlases, ...sprites, ...sections, ...layers ].map(layer => layer.id);
  const inspectedId = selection.meta?.inspection?.id ?? "";
  return [ ...nodeIds, ...layerIds, inspectedId ];
}

/**
 * Checks whether two selections hold the same layers, whatever their data.
 * @param selection - New selection.
 * @param currentSelection - Current selection.
 * @returns Whether the layers are the same.
 */
export function areSameLayersSelected(selection: SelectionUIData, currentSelection: SelectionUIData): boolean {
  const ids = collectSelectedIds(selection);
  const currentIds = collectSelectedIds(currentSelection);
  return ids.length === currentIds.length && ids.every((id, index) => id === currentIds[index]);
}

/**
 * Resolves the scroll position to remember.
 * @param scrollTop - Current scroll position.
 * @param sections - Sections of the page, top to bottom.
 * @returns Scroll position.
 */
export function resolvePageScrollPosition(scrollTop: number, sections: PageSectionData[]): PageScrollPositionData {
  const passedSections = sections.filter(section => section.top <= ANCHOR_TOLERANCE);
  const topSection = passedSections[passedSections.length - 1];
  const isScrolled = scrollTop > 0;
  const anchor = isScrolled && topSection ? { title: topSection.title, offset: -topSection.top } : null;
  return { scrollTop, anchor };
}

/**
 * Resolves where to scroll for a remembered position. The offset is kept within the section, which may be shorter on this page.
 * @param position - Remembered position, if any.
 * @param scrollTop - Current scroll position.
 * @param sections - Sections of the page, top to bottom.
 * @returns Scroll position to apply.
 */
export function resolveRestoredScrollTop(position: PageScrollPositionData | undefined, scrollTop: number, sections: PageSectionData[]): number {
  const anchor = position?.anchor;
  const section = sections.find(({ title }) => title === anchor?.title);
  if (anchor && section) {
    const offset = Math.min(anchor.offset, section.height);
    return scrollTop + section.top + offset;
  }
  return position?.scrollTop ?? 0;
}
