/**
 * Game object endpoints: editing, fixing and exporting game collections.
 * @packageDocumentation
 */

import { isLayerData, removePluginData } from "utilities/figma";
import { GAME_COLLECTION_EXPORT_PIPELINE, GAME_COLLECTION_SERIALIZATION_PIPELINE, GAME_OBJECT_UPDATE_PIPELINE } from "utilities/gameCollection";
import { inferGameObjects } from "utilities/inference";
import { runTransformPipeline, runTransformPipelines } from "utilities/transformPipeline";
import { runUpdatePipeline } from "utilities/updatePipeline";

/**
 * Exports game object layers as game collections.
 * @param layers - Game objects to export.
 * @returns Serialized game collections.
 */
export async function exportGameCollections(layers: ExportableLayer[]): Promise<SerializedGameCollectionData[]> {
  const exportGameCollectionData = await runTransformPipelines(GAME_COLLECTION_EXPORT_PIPELINE, layers);
  const serializedGameCollectionData = await runTransformPipelines(GAME_COLLECTION_SERIALIZATION_PIPELINE, exportGameCollectionData);
  return serializedGameCollectionData;
}

/**
 * Exports a game object layer as a game collection.
 * @param layer - Game object to export.
 * @returns Serialized game collection.
 */
export async function copyGameCollection(layer: ExportableLayer): Promise<SerializedGameCollectionData> {
  const exportGameCollectionData = await runTransformPipeline(GAME_COLLECTION_EXPORT_PIPELINE, layer);
  const serializedGameCollectionData = await runTransformPipeline(GAME_COLLECTION_SERIALIZATION_PIPELINE, exportGameCollectionData);
  return serializedGameCollectionData;
}

/**
 * Applies UI edits to a game object.
 * @param layer - Game object to update.
 * @param update - Edited data.
 * @returns Whether the update succeeded.
 */
export async function updateGameObject(layer: DataLayer, update: PluginGameObjectData): Promise<boolean> {
  const result = await runUpdatePipeline(GAME_OBJECT_UPDATE_PIPELINE, layer, update);
  return result;
}

/**
 * Removes game object data from layers.
 * @param layers - Game objects to unmark.
 */
export function removeGameObjects(layers: SceneNode[]): void {
  layers.forEach(tryRemoveGameObject);
}

/**
 * Removes game object data from a layer, if it has any.
 * @param layer - Game object to unmark.
 */
function tryRemoveGameObject(layer: SceneNode): void {
  if (isLayerData(layer)) {
    removeGameObject(layer);
  }
}

/**
 * Removes game object data from a layer.
 * @param layer - Game object to unmark.
 */
export function removeGameObject(layer: DataLayer): void {
  removePluginData(layer, "defoldGameObject");
  removePluginData(layer, "defoldSlice9");
}

/**
 * Infers game object data for layers.
 * @param layers - Layers to fix.
 */
export async function fixGameObjects(layers: SceneNode[]): Promise<void> {
  await inferGameObjects(layers, true, true);
}
