/**
 * Temporary copies of layers used by exports that must not change the document, such as exports with a generated atlas.
 * @packageDocumentation
 */

import { isFigmaComponentSet } from "utilities/figma";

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
 * Creates a temporary copy of the layer with the same name and export settings, placed beside it.
 * In auto layout the copy is positioned absolutely, so the original layout does not move.
 * @param layer - The layer to copy.
 * @returns The copy.
 */
export function createExportCopy<TLayer extends SceneNode>(layer: TLayer): TLayer {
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
