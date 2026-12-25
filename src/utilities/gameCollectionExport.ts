/**
 * Exports layers as game collections.
 * @packageDocumentation
 */

import config from "config/config.json";
import { findAtlases, reduceAtlasIdsFromResources } from "utilities/atlas";
import { canProcessChildLayer, isLayerSkipped } from "utilities/data";
import { hasChildren, isFigmaBox, isFigmaSlice, isFigmaText, isLayerSprite, isVisible, resolveExportChildren } from "utilities/figma";
import { resolveDepthAxisParameters, resolveGameCollectionFilePath, resolveGameComponentTypeId, resolveGameObjectForcedName, resolveGameObjectNamePrefix, resolveGameObjectPluginData } from "utilities/gameCollection";
import { convertEmptyComponentData, convertGameCollectionData, convertLabelComponentData, convertSpriteComponentData, convertTextSpriteComponentData } from "utilities/gameCollectionConversion";
import { inferGameCollectionParentTransformations, resolveLayerAbsoluteTransform } from "utilities/inference";
import { copyVector, vector4 } from "utilities/math";
import { resolveLayerOpacity, resolvePassThroughOpacity } from "utilities/opacity";
import { isSlice9ServiceLayer, isUsedSlice9Layer } from "utilities/slice9";
import { extractTextureData } from "utilities/texture";
import { isTextExportedAsSprite } from "utilities/textSprite";

/**
 * Exports game collection data.
 * @param layer - Layer to export game collection data from.
 * @param resources - Resources bundled with the collection.
 * @returns Game collection data.
 */
export async function exportGameCollectionData(layer: ExportableLayer, resources?: PipelineResources): Promise<GameCollectionData> {
  const { name } = layer;
  const rootData = resolveGameObjectPluginData(layer);
  const exportOptions = resolveGameCollectionRootExportOptions(layer, rootData);
  const collection = convertGameCollectionData(rootData);
  const filePath = resolveGameCollectionFilePath(rootData);
  const gameObjects = await generateGameObjectData(exportOptions);
  const data: GameCollectionData = {
    name,
    collection,
    gameObjects,
    filePath,
  };
  if (resources && resources.textures) {
    const { textures } = resources;
    data.textures = textures;
  }
  return data;
}

/**
 * Gets the reference frame of a game collection export: the exported layer.
 * @param layer - Exported Figma layer.
 * @returns Reference frame of the export.
 */
function resolveGameCollectionRootParentData(layer: ExportableLayer): Pick<ExportParentData, "parentSize" | "parentTransform"> {
  const parentTransform = resolveLayerAbsoluteTransform(layer);
  const parentSize = vector4(layer.width, layer.height, 0, 0);
  return {
    parentSize,
    parentTransform,
  };
}

/**
 * Creates top-level game collection export options around the given reference frame.
 * @param layer - Layer the options are created for.
 * @param parentData - Reference frame the layer is positioned relative to.
 * @param data - Plugin data of the layer.
 * @returns Game collection export options.
 */
function createGameCollectionExportOptions(layer: ExportableLayer, parentData: Pick<ExportParentData, "parentSize" | "parentTransform">, data?: WithNull<PluginGameObjectData>): GameObjectDataExportOptions {
  const depthAxisParameters = resolveDepthAxisParameters(data);
  return {
    layer,
    atRoot: true,
    namePrefix: "",
    parentId: "",
    parentPivot: config.gameObjectDefaultValues.pivot,
    parentScaleFactor: config.gameObjectDefaultSpecialValues.scale_factor,
    ...parentData,
    ...depthAxisParameters,
  };
}

/**
 * Resolves export options that position the layer relative to its Figma parent.
 * @param layer - Layer to resolve the options for.
 * @param data - Plugin data of the layer.
 * @returns Options relative to the layer's Figma parent.
 */
export function resolveGameObjectFigmaParentOptions(layer: ExportableLayer, data?: WithNull<PluginGameObjectData>): GameObjectDataExportOptions {
  const parentData = inferGameCollectionParentTransformations(layer);
  return createGameCollectionExportOptions(layer, parentData, data);
}

/**
 * Gets export options for the exported layer, its own reference frame.
 * @param layer - Exported Figma layer.
 * @param data - Plugin data of the layer.
 * @returns Root export options.
 */
export function resolveGameCollectionRootExportOptions(layer: ExportableLayer, data?: WithNull<PluginGameObjectData>): GameObjectDataExportOptions {
  const parentData = resolveGameCollectionRootParentData(layer);
  const options = createGameCollectionExportOptions(layer, parentData, data);
  return {
    ...options,
    isExportRoot: true,
  };
}

/**
 * Generates game object data.
 * @param options - Game object data export options.
 * @returns
 */
async function generateGameObjectData(options: GameObjectDataExportOptions) {
  const { layer } = options;
  if (await canProcessSpriteComponent(layer)) {
    return await generateSpriteComponentData(layer, options);
  } else if (canProcessTextSpriteComponent(layer)) {
    return await generateTextSpriteComponentData(layer, options);
  } else if (canProcessLabelComponent(layer)) {
    return await generateLabelComponentData(layer, options);
  } else if (canProcessEmptyComponent(layer)) {
    return await generateEmptyComponentData(layer, options);
  }
  return [];
}

/**
 * Checks whether the layer can be processed as a sprite game object.
 * @param layer - Layer to check.
 * @returns Whether the layer can be processed as a sprite game object.
 */
async function canProcessSpriteComponent(layer: ExportableLayer) {
  return (isVisible(layer) && isFigmaSlice(layer)) || ((isVisible(layer) || isUsedSlice9Layer(layer)) && !isSlice9ServiceLayer(layer) && await isLayerSprite(layer));
}

/**
 * Generates sprite game object data.
 * @param layer - Layer to generate sprite game object data from.
 * @param options - Game object data export options.
 * @returns Sprite game object data.
 */
async function generateSpriteComponentData(layer: ExportableLayer, options: GameObjectDataExportOptions) {
  const gameObjectsData: GameObjectData[] = [];
  if (isFigmaBox(layer) || isFigmaSlice(layer)) {
    const componentData = await convertSpriteComponentData(layer, options);
    if (!componentData.exclude) {
      const shouldSkip = isLayerSkipped(layer, componentData);
      if (!shouldSkip) {
        if (componentData.implied_game_object) {
          const impliedGameObject = wrapInImpliedGameObject(componentData);
          gameObjectsData.push(impliedGameObject);
        } else {
          gameObjectsData.push(componentData);
        }
      }
    }
  }
  return gameObjectsData;
}

/**
 * Checks whether a layer is visible text exported as a sprite.
 * @param layer - Layer to check.
 * @returns Whether the layer is a visible text exported as a sprite.
 */
function canProcessTextSpriteComponent(layer: ExportableLayer): layer is TextNode {
  return isVisible(layer) && isFigmaText(layer) && isTextExportedAsSprite(layer, "defoldGameObject");
}

/**
 * Generates a sprite game object showing an image of the text, from the shared text atlas.
 * @param layer - Text layer.
 * @param options - Game object data export options.
 * @returns Sprite game object data.
 */
async function generateTextSpriteComponentData(layer: TextNode, options: GameObjectDataExportOptions) {
  const componentData = convertTextSpriteComponentData(layer, options);
  const gameObjectsData: GameObjectData[] = [];
  if (!componentData.exclude) {
    const shouldSkip = isLayerSkipped(layer, componentData);
    if (!shouldSkip) {
      const gameObjectData = componentData.implied_game_object ? wrapInImpliedGameObject(componentData) : componentData;
      gameObjectsData.push(gameObjectData);
    }
  }
  return gameObjectsData;
}

/**
 * Checks whether a layer exports as a label.
 * @param layer - Layer to check.
 * @returns Whether it is a label.
 */
function canProcessLabelComponent(layer: ExportableLayer): layer is TextNode {
  return isVisible(layer) && isFigmaText(layer);
}

/**
 * Generates label game object data.
 * @param layer - Layer to generate label game object data from.
 * @param options - Game object data export options.
 * @returns Label game object data.
 */
async function generateLabelComponentData(layer: TextNode, options: GameObjectDataExportOptions) {
  const componentData = await convertLabelComponentData(layer, options);
  const gameObjectsData: GameObjectData[] = [];
  if (!componentData.exclude) {
    const shouldSkip = isLayerSkipped(layer, componentData);
    if (!shouldSkip) {
      if (componentData.implied_game_object) {
        const impliedGameObject = wrapInImpliedGameObject(componentData);
        gameObjectsData.push(impliedGameObject);
      } else {
        gameObjectsData.push(componentData);
      }
    }
  }
  return gameObjectsData;
}

/**
 * Checks whether a layer exports as an empty game object.
 * @param layer - Layer to check.
 * @returns Whether it is an empty game object.
 */
function canProcessEmptyComponent(layer: ExportableLayer): layer is BoxLayer {
  return isVisible(layer) && isFigmaBox(layer);
}

/**
 * Generates base game object data.
 * @param layer - Layer to generate base game object data from.
 * @param options - Game object data export options.
 * @returns Base game object data.
 */
async function generateEmptyComponentData(layer: BoxLayer, options: GameObjectDataExportOptions) {
  const componentData = await convertEmptyComponentData(layer, options);
  const gameObjectsData: GameObjectData[] = [];
  if (!componentData.exclude) {
    const shouldSkip = isLayerSkipped(layer, componentData);
    if (!shouldSkip) {
      gameObjectsData.push(componentData);
    }
    if (await canProcessComponentChildren(layer)) {
      const childrenData = await processComponentChildren(layer, componentData, options, shouldSkip);
      if (shouldSkip) {
        gameObjectsData.push(...childrenData);
      } else {
        componentData.components = childrenData;
      }
    }
  }
  return gameObjectsData;
}

/**
 * Checks whether children of the layer can be processed as game objects.
 * @param layer - Layer to check.
 * @returns Whether the children of the layer can be processed as game objects.
 */
async function canProcessComponentChildren(layer: BoxLayer) {
  return hasChildren(layer) && !await isLayerSprite(layer);
}

/**
 * Processes the children of the layer as game objects.
 * @param layer - Layer to process children as game objects.
 * @param gameObjectData - Game object data.
 * @param options - Game object data export options.
 * @param shouldSkip - Whether the parent game object should be skipped.
 * @returns Processed game object data of the children.
 */
async function processComponentChildren(layer: BoxLayer, gameObjectData: GameObjectData, options: GameObjectDataExportOptions, shouldSkip: boolean) {
  const gameObjectChildrenData: GameObjectData[] = [];
  const children = resolveExportChildren(layer);
  for (const child of children) {
    if (canProcessChildLayer(child)) {
      const parentOptions = await generateParentOptions(child, shouldSkip, shouldSkip && options.atRoot, options, gameObjectData, layer);
      const gameObjectChild = await generateGameObjectData(parentOptions);
      gameObjectChildrenData.push(...gameObjectChild);
    }
  }
  return gameObjectChildrenData;
}

/**
 * Generates parent game object data export options.
 * @param layer - Layer to generate parent game object data export options from.
 * @param shouldSkip - Whether the layer should be skipped.
 * @param atRoot - Whether the layer is at the root level.
 * @param parentOptions - Parent game object data export options.
 * @param parentGameObjectData - Parent game object data.
 * @param parentLayer - Layer of the parent game object.
 * @returns Parent game object data export options.
 */
async function generateParentOptions(layer: ExportableLayer, shouldSkip: boolean, atRoot: boolean, parentOptions: GameObjectDataExportOptions, parentGameObjectData: GameObjectData, parentLayer: SceneNode): Promise<GameObjectDataExportOptions> {
  const namePrefix = resolveGameObjectNamePrefix(shouldSkip, parentOptions);
  const forcedName = await resolveGameObjectForcedName(layer, parentOptions, parentGameObjectData);
  const depthAxisParameters = resolveDepthAxisParameters(parentGameObjectData);
  const parentParameters = resolveGameObjectLayerOptions(shouldSkip, parentOptions, parentGameObjectData, parentLayer);
  const inheritedOpacity = resolveGameObjectInheritedOpacity(layer, parentOptions, parentLayer);
  return {
    layer,
    atRoot,
    namePrefix,
    forcedName,
    inheritedOpacity,
    ...depthAxisParameters,
    ...parentParameters,
  };
}

/**
 * Resolves the opacity of all of a layer's exported ancestors: Defold game objects do not pass it on.
 * @param layer - Child layer.
 * @param parentOptions - Parent game object data export options.
 * @param parentLayer - Parent layer.
 * @returns Opacity to apply to the child.
 */
function resolveGameObjectInheritedOpacity(layer: ExportableLayer, parentOptions: GameObjectDataExportOptions, parentLayer: SceneNode): number {
  const { inheritedOpacity = 1 } = parentOptions;
  return resolvePassThroughOpacity(layer, parentLayer) * resolveLayerOpacity(parentLayer) * inheritedOpacity;
}

/**
 * Resolves game object layer export options.
 * @param shouldSkip - Whether the game object should be skipped.
 * @param parentOptions - Parent game object data export options.
 * @param gameObjectData - Game object data.
 * @param layer - Layer of the game object.
 * @returns Game object layer export options.
 */
function resolveGameObjectLayerOptions(shouldSkip: boolean, parentOptions: GameObjectDataExportOptions, gameObjectData: GameObjectData, layer: SceneNode): ExportParentData & GameObjectDepthOptions {
  const { parentScaleFactor } = parentOptions;
  if (shouldSkip) {
    const { parentId, parentSize, parentPivot, parentTransform, arrangeDepth, depthAxis, depthLayer } = parentOptions;
    return {
      parentId,
      parentSize,
      parentTransform,
      parentPivot,
      parentScaleFactor,
      arrangeDepth,
      depthAxis,
      depthLayer,
    };
  }
  const resolvedParentScaleFactor = parentScaleFactor * (gameObjectData.scale_factor || config.gameObjectDefaultSpecialValues.scale_factor);
  return {
    parentId: gameObjectData.id,
    parentSize: gameObjectData.figma_size,
    parentTransform: resolveLayerAbsoluteTransform(layer),
    parentPivot: gameObjectData.pivot || config.gameObjectDefaultValues.pivot,
    parentScaleFactor: resolvedParentScaleFactor,
    arrangeDepth: gameObjectData.arrange_depth,
    depthAxis: gameObjectData.depth_axis,
    depthLayer: gameObjectData.depth_layer,
  };
}

/**
 * Reorganizes the game object data to include implied game objects.
 * @param componentData - Game object data to reorganize.
 * @returns Reorganized game object data.
 */
function wrapInImpliedGameObject(componentData: GameObjectData): GameObjectData {
  const { id, position, skip, path, exclude, exportable_layer, exportable_layer_name, exportable_layer_id, figma_node_id, figma_node_type, figma_position, figma_size } = componentData;
  const typeId = resolveGameComponentTypeId(componentData.type);
  componentData.id = `${id}_${typeId}`;
  componentData.position = vector4(0);
  return {
    id,
    type: "TYPE_EMPTY",
    position: copyVector(position),
    rotation: vector4(0),
    scale: vector4(1),
    skip,
    implied_game_object: false,
    arrange_depth: false,
    inferred: true,
    text_as_sprite: false,
    exclude,
    path,
    exportable_layer,
    exportable_layer_name,
    exportable_layer_id,
    figma_node_id,
    figma_node_type,
    figma_size,
    figma_position,
    scale_factor: 1,
    components: [componentData]
  };
}

/**
 * Extracts atlas data from the game collection.
 * @param data - Game collection data to extract atlas data from.
 * @param resources - Resources bundled with the collection.
 * @returns Atlas data.
 */
export async function extractGameCollectionAtlasData(data: ExportableLayer, resources?: PipelineResources): Promise<AtlasLayer[]> {
  if (resources && resources.textures) {
    const { textures } = resources;
    const atlases = reduceAtlasIdsFromResources(textures);
    const atlasLayers = await findAtlases(atlases);
    return atlasLayers;
  }
  return [];
}

/**
 * Exports bundled game collection resources.
 * @param layer - Layer to export bundled game collection resources from.
 * @returns Exported bundled game collection resources.
 */
export async function exportGameCollectionResources(layer: ExportableLayer): Promise<PipelineResources> {
  const parameters = { layer, skipVariants: false, textAsSprites: false, textSpriteDataKey: "defoldGameObject" as const };
  const textures = await extractTextureData(parameters);
  return { textures };
}
