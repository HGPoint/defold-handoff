/**
 * Game object and collection helpers, plus game collection pipelines.
 * @packageDocumentation
 */

import config from "config/config.json";
import evaluateExpression from "utilities/evaluation";
import { flattenPassThroughLayers, getPluginData, isFigmaComponent, isFigmaComponentInstance, isFigmaSceneNode, isFigmaSlice, isLayerExportable, isLayerSpriteHolder, isPassThroughLayer, resolveFigmaNodeId } from "utilities/figma";
import { exportGameCollectionData, exportGameCollectionResources, extractGameCollectionAtlasData } from "utilities/gameCollectionExport";
import { postprocessGameCollectionData, preprocessGameCollectionData } from "utilities/gameCollectionProcessing";
import { serializeGameCollectionData } from "utilities/gameCollectionSerialization";
import { ensureGameObjectLayer, extractGameObjectOriginalData, preprocessGameObjectData, updateGameObjectData, updateGameObjectLayer } from "utilities/gameCollectionUpdate";
import { inferGameObjectType } from "utilities/inference";
import { ensureActionableLayer, isSlice9PlaceholderLayer } from "utilities/slice9";

/**
 * Pipeline that turns layers into game collections.
 */
export const GAME_COLLECTION_EXPORT_PIPELINE: TransformPipeline<ExportableLayer, GameCollectionData> = {
  extractResources: exportGameCollectionResources,
  beforeTransform: preprocessGameCollectionData,
  transform: exportGameCollectionData,
  afterTransform: postprocessGameCollectionData,
};

/**
 * Pipeline that serializes game collections.
 */
export const GAME_COLLECTION_SERIALIZATION_PIPELINE: TransformPipeline<GameCollectionData, SerializedGameCollectionData> = {
  transform: serializeGameCollectionData,
};

/**
 * Pipeline that finds the atlases a game collection uses.
 */
export const GAME_COLLECTION_ATLASES_EXTRACT_PIPELINE: TransformPipeline<ExportableLayer, AtlasLayer[]> = {
  extractResources: exportGameCollectionResources,
  transform: extractGameCollectionAtlasData,
};

/**
 * Pipeline that applies UI edits to game objects.
 */
export const GAME_OBJECT_UPDATE_PIPELINE: UpdatePipeline<PluginGameObjectData> = {
  ensureLayer: ensureGameObjectLayer,
  extractOriginalData: extractGameObjectOriginalData,
  beforeUpdate: preprocessGameObjectData,
  update: updateGameObjectData,
  afterUpdate: updateGameObjectLayer,
};

/**
 * Checks whether the game object type is empty.
 * @param type - Type to check.
 * @returns Whether the type is empty.
 */
export function isGameObjectEmptyType(type?: GameObjectType) {
  return type === "TYPE_EMPTY";
}

/**
 * Checks whether the game object type is sprite.
 * @param type - Type to check.
 * @returns Whether the type is sprite.
 */
export function isGameObjectSpriteType(type?: GameObjectType) {
  return type === "TYPE_SPRITE";
}

/**
 * Checks whether the game object type is label.
 * @param type - Type to check.
 * @returns Whether the type is label.
 */
export function isGameObjectLabelType(type?: GameObjectType) {
  return type === "TYPE_LABEL";
}

/**
 * Reads game object data, filling in defaults and inferred values.
 * @param layer - Layer to retrieve the plugin data from.
 * @returns Game object plugin data.
 */
export async function getGameObjectPluginData(layer: Exclude<ExportableLayer, SliceLayer>): Promise<PluginGameObjectData> {
  const pluginData = getPluginData(layer, "defoldGameObject");
  const id = pluginData?.id || layer.name;
  const type = pluginData?.type || await inferGameObjectType(layer);
  return {
    ...config.gameObjectDefaultValues,
    ...config.gameObjectDefaultSpecialValues,
    ...pluginData,
    id,
    type,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
}

/**
 * Resolves the game object plugin data from the layer.
 * @param layer - Layer to resolve the plugin data from.
 * @returns Game object plugin data or null if not found.
 */
export function resolveGameObjectPluginData(layer: ExportableLayer) {
  if (!isFigmaSlice(layer)) {
    const data = getPluginData(layer, "defoldGameObject");
    if (data) {
      return data;
    }
  }
  return null;
}

/**
 * Resolves the game collection name from the game object plugin data.
 * @param pluginData - Plugin data to resolve the name from.
 * @returns Game object name.
 */
export function resolveGameCollectionName(pluginData?: WithNull<PluginGameObjectData>) {
  return pluginData?.id ? pluginData.id : config.gameCollectionDefaultValues.name;
}

/**
 * Resolves the game object name prefix.
 * @param shouldSkip - Whether the game object should be skipped.
 * @param options - Game object data export options.
 * @returns Game object name prefix.
 */
export function resolveGameObjectNamePrefix(shouldSkip: boolean, options: GameObjectDataExportOptions): string {
  if (shouldSkip) {
    if (options.namePrefix) {
      return options.namePrefix;
    }
    return "";
  } else if (isFigmaComponentInstance(options.layer) || isFigmaComponent(options.layer)) {
    if (options.namePrefix) {
      return `${options.namePrefix}${options.layer.name}_`;
    }
    return `${options.layer.name}_`;
  } if (options.namePrefix) {
    return options.namePrefix;
  }
  return "";
}

/**
 * Resolves the game object forced name.
 * @param layer - Layer to resolve the name from.
 * @param parentOptions - Parent game object data export options.
 * @param parentGameObjectData - Parent game object data.
 * @returns Game object forced name.
 */
export async function resolveGameObjectForcedName(layer: ExportableLayer, parentOptions: GameObjectDataExportOptions, parentGameObjectData: GameObjectData): Promise<string | undefined> {
  const { parent } = layer;
  if (parent) {
    if (parentGameObjectData.skip && parentOptions.forcedName && isSlice9PlaceholderLayer(parent)) {
      return parentOptions.forcedName;
    }
    if (isLayerExportable(parent) && await isLayerSpriteHolder(parent)) {
      return parent.name;
    }
  }
  return undefined;
}

/**
 * Resolves the game collection file path.
 * @param data - Game object plugin data to resolve the file path from.
 * @returns Game collection file path.
 */
export function resolveGameCollectionFilePath(data?: WithNull<PluginGameObjectData>) {
  return data?.path || config.gameObjectDefaultSpecialValues.path;
}

/**
 * Resolves the game object type ID.
 * @param type - Game object type to resolve the ID from.
 * @returns Game object type ID.
 */
export function resolveGameComponentTypeId(type?: GameObjectType) {
  if (!type) {
    return "empty";
  }
  return type.replace("TYPE_", "").toLowerCase();
}

/**
 * Resolves the game object Z coordinate.
 * @param data - Game object plugin data to resolve Z coordinate.
 * @returns Game object Z coordinate.
 */
export function resolveGameObjectZCoordinate(data?: WithNull<PluginGameObjectData>) {
  return data ? data.position.z : 0;
}

/**
 * Gets a game object's depth layer, or the default.
 * @param data - Game object data.
 * @returns Depth layer.
 */
export function resolveGameObjectDepthLayer(data?: WithNull<PluginGameObjectData>) {
  return data && data.depth_layer ? data.depth_layer : config.gameObjectDefaultSpecialValues.depth_layer;
}

/**
 * Finds the closest ancestor that is not a group or a slot.
 * @param layer - Layer.
 * @returns Ancestor, or null if there is none.
 */
function findLayerContainer(layer: BaseNode): WithNull<BaseNode & ChildrenMixin> {
  const { parent } = layer;
  return parent && isPassThroughLayer(parent) ? findLayerContainer(parent) : parent;
}

/**
 * Gets a layer's index among its siblings, counting the content of groups and slots in their place.
 * @param layer - Layer.
 * @returns Index, or 0 if it has no parent.
 */
export function resolveFigmaLayerIndex(layer: ExportableLayer) {
  const ensuredLayer = ensureActionableLayer(layer);
  const container = findLayerContainer(ensuredLayer);
  if (container && isFigmaSceneNode(ensuredLayer)) {
    const siblings = flattenPassThroughLayers(container.children as readonly SceneNode[]);
    const index = siblings.indexOf(ensuredLayer);
    if (index !== -1) {
      return index;
    }
  }
  return 0;
}

/**
 * Resolves the game object depth axis parameters.
 * @param data - Game object plugin data to resolve the depth axis parameters from.
 * @returns Game object depth axis parameters.
 */
export function resolveDepthAxisParameters(data?: WithNull<PluginGameObjectData | GameObjectData>) {
  const arrangeDepth = data?.arrange_depth || config.gameObjectDefaultSpecialValues.arrange_depth;
  const depthAxis = data?.depth_axis || config.gameObjectDefaultSpecialValues.depth_axis;
  const depthLayer = data?.depth_layer || config.gameObjectDefaultSpecialValues.depth_layer;
  return { arrangeDepth, depthAxis, depthLayer };
}

/**
 * Evaluates the depth axis expression for a game object.
 * @param x - X position.
 * @param y - Y position.
 * @param z - Z position.
 * @param layer - Depth layer.
 * @param index - Sibling index.
 * @param options - Export options.
 * @returns Depth, or 0 if depth is not arranged or invalid.
 */
export function calculateGameObjectDepth(x: number, y: number, z: number, layer: number, index: number, options: GameObjectDataExportOptions) {
  const { arrangeDepth } = options;
  if (arrangeDepth) {
    const depthAxis = options.depthAxis || config.gameObjectDefaultSpecialValues.depth_axis;
    const depthExpression = depthAxis.
      replace("layer", `${layer}`).
      replace("index", `${index}`).
      replace("x", `${x}`).
      replace("y", `${y}`).
      replace("z", `${z}`);
    const depth = evaluateExpression(depthExpression);
    if (depth) {
      return depth;
    }
  }
  return 0;
}
