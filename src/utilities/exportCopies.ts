/**
 * Temporary copies of layers used by exports that must not change the document, such as exports with a generated atlas.
 * @packageDocumentation
 */

import { isFigmaComponentSet } from "utilities/figma";

/**
 * The plugin data key that marks a layer as a temporary export layer, so a copy left behind by an interrupted export
 * (the plugin closed, an error before clean-up) can still be found and removed. Copies sit on top of their originals
 * with the same name, so a leftover copy looks like the original GUI changed.
 */
const TEMPORARY_LAYER_KEY = "defoldTemporaryExportLayer";

/**
 * Resolves where the copy of the layer is placed: next to the layer, or next to its component set for a variant
 * (a copy inside the set would become a conflicting variant). Copies stay in the same section, so they keep its export context.
 * @param layer - The layer to copy.
 * @returns The container for the copy.
 */
function resolveCopyContainer(layer: SceneNode): WithNull<BaseNode & ChildrenMixin> {
  const { parent } = layer;
  const container = parent && isFigmaComponentSet(parent) ? parent.parent : parent;
  return container;
}

/**
 * Copies the plugin data the copy is missing from the original, for the layer and, pairwise, its descendants.
 * Export settings live in plugin data, so the copy must carry them to export the same way.
 * @param original - The original layer.
 * @param copy - The copy of the layer.
 */
export function copyMissingPluginData(original: SceneNode, copy: SceneNode) {
  const keys = original.getPluginDataKeys();
  keys.forEach(key => {
    if (!copy.getPluginData(key)) {
      const value = original.getPluginData(key);
      copy.setPluginData(key, value);
    }
  });
  const originalChildren = "children" in original ? original.children : [];
  const copyChildren = "children" in copy ? copy.children : [];
  if (originalChildren.length === copyChildren.length) {
    originalChildren.forEach((child, index) => { copyMissingPluginData(child, copyChildren[index]); });
  }
}

/**
 * Marks the layer as a temporary export layer.
 * @param layer - The temporary layer.
 */
export function markTemporaryLayer(layer: SceneNode) {
  layer.setPluginData(TEMPORARY_LAYER_KEY, "true");
}

/**
 * Creates a copy of the layer with the same name and export settings, placed beside it in the same container.
 * In auto layout the copy is positioned absolutely, so the original layout does not move.
 * @param layer - The layer to copy.
 * @returns The copy.
 */
export function createLayerCopy<TLayer extends SceneNode>(layer: TLayer): TLayer {
  const copy = layer.clone() as TLayer;
  const container = resolveCopyContainer(layer);
  if (container) {
    container.appendChild(copy);
    if ("layoutMode" in container && container.layoutMode !== "NONE" && "layoutPositioning" in copy) {
      copy.layoutPositioning = "ABSOLUTE";
    }
  }
  copy.name = layer.name;
  copyMissingPluginData(layer, copy);
  return copy;
}

/**
 * Creates a temporary copy of the layer with the same name and export settings, placed beside it, and marks it as temporary.
 * @param layer - The layer to copy.
 * @returns The copy.
 */
export function createExportCopy<TLayer extends SceneNode>(layer: TLayer): TLayer {
  const copy = createLayerCopy(layer);
  markTemporaryLayer(copy);
  return copy;
}

/**
 * Creates temporary copies of the layers, copying each distinct layer once.
 * @param layers - The layers to copy.
 * @returns A map from the original layer ids to their copies.
 */
export function createExportCopies(layers: SceneNode[]): Map<string, SceneNode> {
  const copies = new Map<string, SceneNode>();
  layers.forEach(layer => {
    if (!copies.has(layer.id)) {
      const copy = createExportCopy(layer);
      copies.set(layer.id, copy);
    }
  });
  return copies;
}

/**
 * Collects the ids of the container's children, to tell later which children were added.
 * @param container - The container.
 * @returns The ids of its children.
 */
export function collectChildIds(container: ChildrenMixin): Set<string> {
  const ids = container.children.map(child => child.id);
  return new Set(ids);
}

/**
 * Finds the children added to the container since its child ids were collected.
 * @param container - The container.
 * @param previousIds - The ids of its children before.
 * @returns The added children.
 */
export function findAddedChildren(container: ChildrenMixin, previousIds: Set<string>): SceneNode[] {
  return container.children.filter(child => !previousIds.has(child.id));
}

/**
 * Removes temporary layers that still exist.
 * @param layers - The temporary layers to remove.
 */
export function removeTemporaryLayers(layers: SceneNode[]) {
  layers.forEach(layer => {
    if (!layer.removed) {
      layer.remove();
    }
  });
}

/**
 * Removes every temporary export layer on the page, including ones left behind by an interrupted export.
 * @param page - The page.
 */
export function removeMarkedTemporaryLayers(page: PageNode) {
  const layers = page.findAllWithCriteria({ pluginData: { keys: [ TEMPORARY_LAYER_KEY ] } });
  removeTemporaryLayers(layers);
}
