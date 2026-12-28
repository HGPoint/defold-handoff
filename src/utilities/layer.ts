/**
 * Layer helpers shared by GUI, game objects and atlases.
 * @packageDocumentation
 */

import { generateContextData } from "utilities/context";
import { lockFigmaLayer } from "utilities/figma";

/**
 * Extracts layer data for a GUI node layer.
 * @param layer - GUI node layer to extract the context data for.
 * @returns Array of layers.
 */
export function extractLayerData(layer: ExportableLayer) {
  const context = generateContextData(layer);
  const layers = resolveLayers(context);
  return layers;
}

/**
 * Resolves the layer names from the context data.
 * @param context - Context data to resolve the layer names from.
 * @returns Array of layer names.
 */
function resolveLayers({ layers }: PluginContextData) {
  return layers.reduce(layerReducer, [] as string[]);
}

/**
 * Reducer that extracts the layer names from the layer data.
 * @param layers - Cumulative array of layer names.
 * @param layerData - Layer data to extract the name from.
 * @returns Updated array of layer names.
 */
function layerReducer(layers: string[], layerData: ProjectLayerData) {
  if (layerData.id === "DEFAULT") {
      return layers;
  }
  const { name } = layerData;
  return [ ...layers, name ];
}

/**
 * Checks whether a layer can be locked; pages and the document can't.
 * @param layer - Layer to check.
 * @returns Whether the layer has a lock.
 */
function isLayerLockable(layer: BaseNode): layer is SceneNode {
  return "locked" in layer;
}

/**
 * Collects a layer and the lockable layers it is inside of.
 * @param layer - Layer to start from.
 * @returns Layer and its ancestors, innermost first.
 */
function collectLayerWithAncestors(layer: SceneNode): SceneNode[] {
  const { parent } = layer;
  const ancestors = parent && isLayerLockable(parent) ? collectLayerWithAncestors(parent) : [];
  return [ layer, ...ancestors ];
}

/**
 * Collects the locked layers that stand in the way of editing a layer and its children.
 * @param layer - Layer to edit.
 * @returns Locked layers among the layer, its ancestors and its children.
 */
function collectLocksAroundLayer(layer: SceneNode & ChildrenMixin): SceneNode[] {
  const layerWithAncestors = collectLayerWithAncestors(layer);
  const editedLayers = [ ...layerWithAncestors, ...layer.children ];
  return editedLayers.filter(editedLayer => editedLayer.locked);
}

/**
 * Unlocks a layer.
 * @param layer - Layer to unlock.
 */
function unlockLayer(layer: SceneNode) {
  layer.locked = false;
}

/**
 * Edits a layer and its children with their locks off, then locks the same layers again, even if the edit fails.
 * @param layer - Layer to edit.
 * @param edit - Synchronous edit.
 * @returns Result of the edit.
 */
export function editUnlocked<EditedLayer extends SceneNode & ChildrenMixin, Result>(layer: EditedLayer, edit: (layer: EditedLayer) => Result): Result {
  const lockedLayers = collectLocksAroundLayer(layer);
  lockedLayers.forEach(unlockLayer);
  try {
    const result = edit(layer);
    return result;
  } finally {
    lockedLayers.forEach(lockFigmaLayer);
  }
}

/**
 * Finds the layer with an id.
 * @param layers - Selected layers.
 * @param id - Figma node id.
 * @returns Layer, or undefined if it is not selected anymore.
 */
export function findLayerWithId<TLayer extends BaseNode>(layers: TLayer[], id: string): TLayer | undefined {
  return layers.find(layer => layer.id === id);
}

/**
 * Matches edited node data to the selected layers by id, because the selection can change before an edit arrives. Edits of layers that are not selected anymore are dropped.
 * @param layers - Selected layers.
 * @param updates - Edited node data.
 * @returns Layers with their edits.
 */
export function matchLayerUpdates<TLayer extends BaseNode, TData extends FigmaNodeIdentityData>(layers: TLayer[], updates: TData[]): LayerUpdateData<TLayer, TData>[] {
  return updates.flatMap(update => {
    const layer = findLayerWithId(layers, update.figma_node_id);
    return layer ? [ { layer, update } ] : [];
  });
}
