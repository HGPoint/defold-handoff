/**
 * Pre- and post-processes game collections around export.
 * @packageDocumentation
 */

import { isGameObjectEmptyType, isGameObjectLabelType, isGameObjectSpriteType } from "utilities/gameCollection";
import { inferGameObject } from "utilities/inference";
import { resolveProjectTargetScaleRatio } from "utilities/projectSettings";
import { tryRestoreSlice9LayerData } from "utilities/slice9";
import { scaleGameObjects } from "utilities/targetScale";
import { resolveUniqueId } from "utilities/uniqueId";

/**
 * Properties kept on empty game objects.
 */
const EMPTY_COMPONENT_PROPERTIES = [
  "type",
  "id",
  "position",
  "rotation",
  "scale",
  "children",
  "components",
];

/**
 * Properties kept on sprite components.
 */
const SPRITE_COMPONENT_PROPERTIES = [
  "type",
  "id",
  "position",
  "rotation",
  "scale",
  "size",
  "size_mode",
  "image",
  "default_animation",
  "slice9",
  "material",
  "blend_mode",
];

/**
 * Properties kept on label components.
 */
const LABEL_COMPONENT_PROPERTIES = [
  "type",
  "id",
  "position",
  "rotation",
  "scale",
  "size",
  "text",
  "color",
  "outline",
  "shadow",
  "leading",
  "tracking",
  "pivot",
  "blend_mode",
];

/**
 * Preprocesses the game object layer before export.
 * @param layer - Layer to preprocess.
 * @returns Game object layer.
 */
export async function preprocessGameCollectionData(layer: ExportableLayer): Promise<ExportableLayer> {
  await inferGameObject(layer);
  await tryRestoreSlice9LayerData(layer, "defoldGameObject");
  return layer;
}

/**
 * Postprocesses game collection data after export.
 * @param gameCollection - Game collection data to postprocess.
 * @returns Postprocessed game collection data.
 */
export function postprocessGameCollectionData(gameCollection: GameCollectionData): Promise<GameCollectionData> {
  const ratio = resolveProjectTargetScaleRatio();
  const gameObjects = scaleGameObjects(gameCollection.gameObjects, ratio);
  sanitizeGameObjectIDs(gameObjects);
  const restructuredGameObjects = restructureGameObjects(gameObjects);
  restructuredGameObjects.forEach(cleanupGameObjectProperties);
  restructuredGameObjects.forEach(cleanupGameObjectComponents);
  gameCollection.gameObjects = restructuredGameObjects;
  return Promise.resolve(gameCollection);
}

/**
 * Makes game object ids unique across the whole collection.
 * @param gameObjects - Root game objects.
 */
function sanitizeGameObjectIDs(gameObjects: GameObjectData[]) {
  const usedIds = new Set<string>();
  gameObjects.forEach((gameObject) => { sanitizeGameObjectID(gameObject, usedIds); });
}

/**
 * Renames a game object if its id is taken.
 * @param gameObject - Game object.
 * @param usedIds - Ids taken so far.
 */
function sanitizeGameObjectID(gameObject: GameObjectData, usedIds: Set<string>) {
  gameObject.id = resolveUniqueId(gameObject.id, usedIds);
  usedIds.add(gameObject.id);
  const { components } = gameObject;
  if (components) {
    components.forEach((component) => { sanitizeGameObjectID(component, usedIds); });
  }
}

/**
 * Restructures game collection data after export.
 * @param gameObjects - Game objects to restructure.
 * @returns Restructured game collection data.
 */
function restructureGameObjects(gameObjects: GameObjectData[]) {
  const processedNodes: GameObjectData[] = [];
  for (const gameObject of gameObjects) {
    if (isGameObjectEmptyType(gameObject.type)) {
      processedNodes.push(gameObject);
      refreshGameObjectChildren(gameObject);
      const descendants = restructureGameObjects(gameObject.components ?? []);
      processedNodes.push(...descendants);
    }
  }
  return processedNodes;
}

/**
 * Lists the exported game objects directly inside a game object as its children; deeper ones belong to their own parents.
 * @param gameObject - Game object.
 */
function refreshGameObjectChildren(gameObject: GameObjectData) {
  const components = gameObject.components ?? [];
  const children = components.filter(component => isGameObjectEmptyType(component.type));
  gameObject.children = children.map(child => child.id);
}

/**
 * Cleans up game object properties after export.
 * @param gameObject - Game object to clean up.
 */
function cleanupGameObjectProperties(gameObject: GameObjectData) {
  const keys = Object.keys(gameObject) as (keyof GameObjectData)[];
  for (const key of keys) {
    if (shouldRemoveProperty(key, gameObject.type)) {
      delete gameObject[key];
    }
    if (gameObject.components) {
      gameObject.components.forEach(cleanupGameObjectProperties);
    }
  }
}

/**
 * Checks whether a property should be removed from the game object.
 * @param key - Property to check.
 * @param type - Game object type.
 * @returns Whether the property should be removed.
 */
function shouldRemoveProperty(key: keyof GameObjectData, type?: GameObjectType) {
  if (isGameObjectSpriteType(type)) {
    return !SPRITE_COMPONENT_PROPERTIES.includes(key);
  }
  if (isGameObjectLabelType(type)) {
    return !LABEL_COMPONENT_PROPERTIES.includes(key);
  }
  if (isGameObjectEmptyType(type)) {
    return !EMPTY_COMPONENT_PROPERTIES.includes(key);
  }
  return true;
}

/**
 * Cleans up game object components after export.
 * @param gameObject - Game object to clean up.
 */
function cleanupGameObjectComponents(gameObject: GameObjectData) {
  if (gameObject.components) {
    const children: GameObjectData[] = [];
    for (const child of gameObject.components) {
      if (!isGameObjectEmptyType(child.type)) {
        children.push(child);
      }
    }
    gameObject.components = children;
  }
}
