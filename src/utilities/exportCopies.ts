/**
 * Temporary layer copies for exports that must leave the document unchanged.
 * @packageDocumentation
 */

import { isFigmaComponentSet } from "utilities/figma";

/**
 * Plugin data key marking temporary export layers, so leftovers can be found.
 */
const TEMPORARY_LAYER_KEY = "defoldTemporaryExportLayer";

/**
 * Gets where a copy goes: beside the layer, or beside its component set for a variant.
 * @param layer - Layer to copy.
 * @returns Container for the copy.
 */
function resolveCopyContainer(layer: SceneNode): WithNull<BaseNode & ChildrenMixin> {
  const { parent } = layer;
  const container = parent && isFigmaComponentSet(parent) ? parent.parent : parent;
  return container;
}

/**
 * Copies plugin data the copy lacks from the original, descendants included.
 * @param original - Original layer.
 * @param copy - Copy of the layer.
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
 * @param layer - Temporary layer.
 */
export function markTemporaryLayer(layer: SceneNode) {
  layer.setPluginData(TEMPORARY_LAYER_KEY, "true");
}

/**
 * Copies a layer beside it, keeping its name and export settings.
 * @param layer - Layer to copy.
 * @returns Copy.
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
 * Copies a layer beside it and marks the copy as temporary.
 * @param layer - Layer to copy.
 * @returns Copy.
 */
export function createExportCopy<TLayer extends SceneNode>(layer: TLayer): TLayer {
  const copy = createLayerCopy(layer);
  markTemporaryLayer(copy);
  return copy;
}

/**
 * Creates temporary copies of the layers, copying each distinct layer once.
 * @param layers - Layers to copy.
 * @returns Map from the original layer ids to their copies.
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
 * @param container - Container.
 * @returns Ids of its children.
 */
export function collectChildIds(container: ChildrenMixin): Set<string> {
  const ids = container.children.map(child => child.id);
  return new Set(ids);
}

/**
 * Finds the children added to the container since its child ids were collected.
 * @param container - Container.
 * @param previousIds - Ids of its children before.
 * @returns Added children.
 */
export function findAddedChildren(container: ChildrenMixin, previousIds: Set<string>): SceneNode[] {
  return container.children.filter(child => !previousIds.has(child.id));
}

/**
 * Removes temporary layers that still exist.
 * @param layers - Temporary layers to remove.
 */
export function removeTemporaryLayers(layers: SceneNode[]) {
  layers.forEach(layer => {
    if (!layer.removed) {
      layer.remove();
    }
  });
}

/**
 * Removes every temporary export layer on a page, leftovers included.
 * @param page - Page.
 */
export function removeMarkedTemporaryLayers(page: PageNode) {
  const layers = page.findAllWithCriteria({ pluginData: { keys: [ TEMPORARY_LAYER_KEY ] } });
  removeTemporaryLayers(layers);
}
