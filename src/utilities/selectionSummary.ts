/**
 * Pure helpers for the selection summary in the top bar.
 * @packageDocumentation
 */

import { resolvePageKind } from "utilities/pageScroll";

/**
 * Name of each page kind: of one layer, or of several.
 */
const PAGE_KIND_LABELS: Record<PageKind, string> = {
  sections: "Sections",
  section: "Section",
  atlases: "Atlases",
  atlas: "Atlas",
  sprites: "Sprites",
  sprite: "Sprite",
  guiNodes: "GUI Nodes",
  guiNode: "GUI Node",
  gameObjects: "Game Objects",
  gameObject: "Game Object",
  layers: "Layers",
  layer: "Layer",
  project: "Project",
};

/**
 * Counts the selected layers of a page kind that covers several layers.
 * @param selection - Selection.
 * @param kind - Page kind.
 * @returns Number of layers, or null for the other kinds.
 */
function countSelectedLayers(selection: SelectionUIData, kind: PageKind): WithNull<number> {
  const counts: Partial<Record<PageKind, number>> = {
    sections: selection.sections.length,
    atlases: selection.atlases.length,
    sprites: selection.sprites.length,
    guiNodes: selection.gui.length,
    gameObjects: selection.gameObjects.length,
    layers: selection.layers.length,
  };
  return counts[kind] ?? null;
}

/**
 * Summarizes the layers inspected in Maintenance Mode.
 * @param inspection - Layer inspection.
 * @returns Selection summary.
 */
function summarizeInspection({ name, selectedCount }: LayerInspectionUIData): SelectionSummaryData {
  return selectedCount > 1 ? { title: `${selectedCount} ${PAGE_KIND_LABELS.layers}`, detail: "" } : { title: name, detail: PAGE_KIND_LABELS.layer };
}

/**
 * Summarizes the layers the page is about.
 * @param selection - Selection.
 * @param kind - Page kind.
 * @returns Selection summary.
 */
function summarizeLayers(selection: SelectionUIData, kind: PageKind): SelectionSummaryData {
  const count = countSelectedLayers(selection, kind);
  const label = PAGE_KIND_LABELS[kind];
  if (count !== null) {
    return { title: `${count} ${label}`, detail: "" };
  }
  const [ sprite ] = selection.sprites;
  const layerName = selection.meta?.layerName ?? "";
  const title = kind === "sprite" ? sprite.name : layerName;
  return { title, detail: label };
}

/**
 * Summarizes the selection.
 * @param selection - Selection.
 * @param mode - UI mode.
 * @returns Selection summary, or null when nothing is selected.
 */
export function summarizeSelection(selection: SelectionUIData, mode: UIMode): WithNull<SelectionSummaryData> {
  const kind = resolvePageKind(selection, mode);
  const inspection = selection.meta?.inspection;
  if (kind === "project") {
    return null;
  }
  return inspection ? summarizeInspection(inspection) : summarizeLayers(selection, kind);
}
