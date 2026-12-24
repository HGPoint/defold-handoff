/**
 * Converts layers into Defold game collection and game object properties.
 * @packageDocumentation
 */

import config from "config/config.json";
import { TEXT_SPRITES_ATLAS_NAME } from "config/constants";
import { convertSpriteName } from "utilities/atlasConversion";
import { generateContextData } from "utilities/context";
import { isLayerSkipped } from "utilities/data";
import { injectEmptyComponentDefaults, injectGameCollectionDefaults, injectLabelComponentDefaults, injectSpriteComponentDefaults } from "utilities/defaults";
import { getPluginData, hasChildren, isFigmaBox, isFigmaSlice, isFigmaText, resolveExportChildren, resolveFigmaNodeId } from "utilities/figma";
import { calculateGameObjectDepth, isGameObjectEmptyType, resolveFigmaLayerIndex, resolveGameCollectionName, resolveGameObjectDepthLayer, resolveGameObjectPluginData, resolveGameObjectZCoordinate } from "utilities/gameCollection";
import { inferColor, inferFigmaPosition, inferFigmaSize, inferGameObjectType, inferLineBreak, inferRotation, inferScale, inferSize, inferSizeMode, inferSlice9, inferSpriteComponentSprite, inferText, inferTextBoxSize, inferTextCase, inferTextLeading, inferTextOutline, inferTextPivot, inferTextScale, inferTextShadow, inferTextTracking } from "utilities/inference";
import { readableVector, snapPositionToIntegers, vector4 } from "utilities/math";
import { calculateChildPosition, calculateRootPosition } from "utilities/pivot";
import { applySlice9SizeMode, isSlice9PlaceholderLayer } from "utilities/slice9";

/**
 * Converts the game collection to Defold data.
 * @param rootData - Root plugin data of the game collection.
 * @returns Game collection data.
 */
export function convertGameCollectionData(rootData?: WithNull<PluginGameObjectData>): GameCollectionDefoldData {
  const name = resolveGameCollectionName(rootData);
  const defaults = injectGameCollectionDefaults();
  return {
    ...defaults,
    name,
  };
}

/**
 * Converts the base game object to Defold data.
 * @param layer - Layer to convert.
 * @param options - Export options.
 * @returns Game object data.
 */
export async function convertEmptyComponentData(layer: BoxLayer, options: GameObjectDataExportOptions): Promise<GameObjectData> {
  const context = generateContextData(layer);
  const defaults = injectEmptyComponentDefaults();
  const data = getPluginData(layer, "defoldGameObject");
  const id = convertGameObjectId(layer, context, options);
  const componentChildren = await convertEmptyComponentChildren(layer);
  const children = componentChildren?.children || undefined;
  const figmaChildren = componentChildren?.figma_children || undefined;
  const sizeMode = undefined;
  const transformations = convertEmptyComponentTransformations(layer, options, data);
  const parent = convertGameObjectParent(options);
  const specialProperties = convertGameObjectSpecialProperties(layer, "TYPE_EMPTY", options, data);
  return {
    ...defaults,
    ...data,
    id,
    children,
    figma_node_id: resolveFigmaNodeId(layer),
    figma_node_type: layer.type,
    figma_children: figmaChildren,
    ...specialProperties,
    ...parent,
    ...transformations,
    size_mode: sizeMode,
  };
}

/**
 * Converts the sprite game object to Defold data.
 * @param layer - Layer to convert.
 * @param options - Export options.
 * @returns Sprite component data.
 */
export async function convertSpriteComponentData(layer: BoxLayer | SliceLayer, options: GameObjectDataExportOptions): Promise<GameObjectData> {
  const context = generateContextData(layer);
  const defaults = injectSpriteComponentDefaults();
  const data = resolveGameObjectPluginData(layer);
  const id = convertGameObjectId(layer, context, options);
  const slice9 = convertSpriteComponentSlice9(layer);
  const type = "TYPE_SPRITE";
  const spriteImage = await inferSpriteComponentSprite(layer);
  const sizeMode = await convertSpriteComponentSizeMode(layer, spriteImage.image, data);
  const transformations = convertSpriteComponentTransformations(layer, options, data);
  const parent = convertGameObjectParent(options);
  const specialProperties = convertGameObjectSpecialProperties(layer, type, options, data);
  const gameObjectData: GameObjectData = {
    ...defaults,
    ...data,
    id,
    type,
    figma_node_id: resolveFigmaNodeId(layer),
    figma_node_type: layer.type,
    ...specialProperties,
    ...parent,
    ...transformations,
    ...spriteImage,
    slice9,
    size_mode: sizeMode,
  };
  return applySlice9SizeMode(gameObjectData);
}

/**
 * Converts a text exported as a sprite into a sprite game object.
 * @param layer - Text layer.
 * @param options - Export options.
 * @returns Sprite component data.
 */
export function convertTextSpriteComponentData(layer: TextLayer, options: GameObjectDataExportOptions): GameObjectData {
  const context = generateContextData(layer);
  const defaults = injectSpriteComponentDefaults();
  const data = getPluginData(layer, "defoldGameObject");
  const id = convertGameObjectId(layer, context, options);
  const type = "TYPE_SPRITE";
  const spriteName = convertSpriteName(layer);
  const transformations = convertSpriteComponentTransformations(layer, options, data);
  const parent = convertGameObjectParent(options);
  const specialProperties = convertGameObjectSpecialProperties(layer, type, options, data);
  return {
    ...defaults,
    ...data,
    id,
    type,
    figma_node_id: resolveFigmaNodeId(layer),
    figma_node_type: layer.type,
    ...specialProperties,
    ...parent,
    ...transformations,
    image: TEXT_SPRITES_ATLAS_NAME,
    default_animation: spriteName,
    slice9: vector4(0),
    size_mode: "SIZE_MODE_MANUAL",
  };
}

/**
 * Converts the label game object to Defold data.
 * @param layer - Layer to convert.
 * @param options - Export options.
 * @returns Label component data.
 */
export async function convertLabelComponentData(layer: TextLayer, options: GameObjectDataExportOptions): Promise<GameObjectData> {
  const context = generateContextData(layer);
  const defaults = injectLabelComponentDefaults();
  const data = getPluginData(layer, "defoldGameObject");
  const id = convertGameObjectId(layer, context, options);
  const type = "TYPE_LABEL";
  const pivot = inferTextPivot(layer);
  const visuals = convertTextVisuals(layer);
  const sizeMode = undefined;
  const transformations = convertLabelComponentTransformations(layer, pivot, options, data);
  const parent = convertGameObjectParent(options);
  const text = inferText(layer);
  const textParameters = convertTextParameters(layer);
  const specialProperties = convertGameObjectSpecialProperties(layer, type, options, data);
  return {
    ...defaults,
    ...data,
    id,
    type,
    text,
    figma_node_id: resolveFigmaNodeId(layer),
    figma_node_type: layer.type,
    ...specialProperties,
    ...parent,
    ...transformations,
    ...visuals,
    ...textParameters,
    pivot,
    size_mode: sizeMode,
  };
}

/**
 * Converts the game object children to Defold data.
 * @param layer - Layer whose children to convert.
 * @returns Game object children data.
 */
async function convertEmptyComponentChildren(layer: BoxLayer) {
  if (hasChildren(layer)) {
    const children: string[] = [];
    const figmaChildren: FigmaNodeId[] = [];
    for (const child of resolveExportChildren(layer)) {
      if ((isFigmaBox(child) && !isSlice9PlaceholderLayer(child) && !isFigmaSlice(child)) || isFigmaText(child)) {
        const type = await inferGameObjectType(child);
        const childData = resolveGameObjectPluginData(child);
        if (isGameObjectEmptyType(type)) {
          if (!isLayerSkipped(child, childData)) {
            children.push(child.name);
            const figmaChildId = resolveFigmaNodeId(child);
            figmaChildren.push(figmaChildId);
          }
        }
      }
    }
    if (children.length > 0) {
      return { children, figma_children: figmaChildren };
    }
  }
  return undefined;
}

/**
 * Gets a game object's parent id.
 * @param options - Export options.
 * @returns Parent data.
 */
function convertGameObjectParent(options: GameObjectDataExportOptions) {
  const { parentId } = options;
  return parentId ? { parent: parentId } : {};
}

/**
 * Converts a layer into a game object id.
 * @param layer - Layer to convert.
 * @param context - Context settings.
 * @param options - Export options.
 * @returns Game object ID.
 */
function convertGameObjectId(layer: ExportableLayer, context: PluginContextData, options: GameObjectDataExportOptions) {
  const { ignorePrefixes } = context;
  const { forcedName, namePrefix } = options;
  const name = forcedName || layer.name;
  if (!ignorePrefixes) {
    return `${namePrefix || ""}${name}`;
  }
  return name;
}

/**
 * Resolves the implied game object.
 * @param type - Game object type.
 * @param options - Export options.
 * @returns Whether the layer has an implied game object.
 */
function resolveImpliedGameObject(type: GameObjectType, options: GameObjectDataExportOptions): boolean {
  if (isGameObjectEmptyType(type)) {
    return false;
  }
  return options.atRoot;
}

/**
 * Converts the base game object transformations to Defold data.
 * @param layer - Layer to convert.
 * @param options - Export options.
 * @param data - Plugin data.
 * @returns Base game object transformations data.
 */
function convertEmptyComponentTransformations(layer: BoxLayer, options: GameObjectDataExportOptions, data?: WithNull<PluginGameObjectData>) {
  const gameObjectTransformations = convertGameObjectTransformations(layer, options);
  const position = convertGameObjectPosition(layer, "PIVOT_CENTER", options, data);
  const scale = inferScale(layer, options.parentTransform);
  return {
    ...gameObjectTransformations,
    position,
    scale,
  };
}

/**
 * Converts the label game object transformations to Defold data.
 * @param layer - Layer to convert.
 * @param pivot - Pivot point of the label.
 * @param options - Export options.
 * @param data - Plugin data.
 * @returns Label game object transformations data.
 */
function convertLabelComponentTransformations(layer: TextLayer, pivot: Pivot, options: GameObjectDataExportOptions, data?: WithNull<PluginGameObjectData>) {
  const gameObjectTransformations = convertGameObjectTransformations(layer, options);
  const scale = inferTextScale(layer, options.parentTransform);
  const size = inferTextBoxSize(layer, scale);
  const position = convertLabelComponentPosition(layer, pivot, options, data);
  return {
    ...gameObjectTransformations,
    position,
    size,
    scale,
  };
}

/**
 * Converts the sprite game object transformations to Defold data.
 * @param layer - Layer to convert.
 * @param options - Export options.
 * @param data - Plugin data.
 * @returns Sprite game object transformations data.
 */
function convertSpriteComponentTransformations(layer: ExportableLayer, options: GameObjectDataExportOptions, data?: WithNull<PluginGameObjectData>) {
  const gameObjectTransformations = convertGameObjectTransformations(layer, options);
  const size = inferSize(layer);
  const position = convertGameObjectPosition(layer, "PIVOT_CENTER", options, data);
  const scale = inferScale(layer, options.parentTransform);
  return {
    ...gameObjectTransformations,
    position,
    size,
    scale,
  };
}

/**
 * Converts the game object transformations to Defold data.
 * @param layer - Layer to convert.
 * @param options - Export options.
 * @returns Game object transformations data.
 */
function convertGameObjectTransformations(layer: ExportableLayer, options: GameObjectDataExportOptions) {
  const rotation = inferRotation(layer, options.parentTransform);
  const figmaPosition = inferFigmaPosition(layer);
  const figmaSize = inferFigmaSize(layer);
  return {
    rotation,
    figma_position: figmaPosition,
    figma_size: figmaSize,
  };
}

/**
 * Applies the depth to the game object position.
 * @param layer - Layer of the game object.
 * @param position - Position of the game object.
 * @param options - Export options.
 * @param pluginData - Plugin data.
 * @returns Readable position with the resolved depth.
 */
function applyGameObjectDepth(layer: ExportableLayer, position: Vector4, options: GameObjectDataExportOptions, pluginData?: WithNull<PluginGameObjectData>) {
  const resolvedZ = resolveGameObjectZCoordinate(pluginData);
  const resolvedDepthLayer = resolveGameObjectDepthLayer(pluginData);
  const resolvedIndex = resolveFigmaLayerIndex(layer);
  const { x, y } = position;
  const depth = calculateGameObjectDepth(x, y, resolvedZ, resolvedDepthLayer, resolvedIndex, options);
  const positionWithDepth = vector4(x, y, resolvedZ + depth, 0);
  return readableVector(positionWithDepth);
}

/**
 * Calculates the game object position in its export parent's space.
 * @param layer - Layer to calculate the position for.
 * @param pivot - Pivot point of the game object.
 * @param options - Export options.
 * @param pluginData - Plugin data.
 * @returns Game object position.
 */
function calculateGameObjectPosition(layer: ExportableLayer, pivot: Pivot, options: GameObjectDataExportOptions, pluginData?: WithNull<PluginGameObjectData>): Vector4 {
  if (options.isExportRoot) {
    return vector4(0);
  } else if (options.atRoot) {
    return calculateRootPosition(layer, pivot, options, pluginData);
  }
  return calculateChildPosition(layer, pivot, options, pluginData);
}

/**
 * Converts the game object position to Defold data.
 * @param layer - Layer to convert.
 * @param pivot - Pivot point of the game object.
 * @param options - Export options.
 * @param pluginData - Plugin data.
 * @returns Game object position.
 */
function convertGameObjectPosition(layer: ExportableLayer, pivot: Pivot, options: GameObjectDataExportOptions, pluginData?: WithNull<PluginGameObjectData>) {
  const position = calculateGameObjectPosition(layer, pivot, options, pluginData);
  const snappedPosition = snapPositionToIntegers(position);
  return applyGameObjectDepth(layer, snappedPosition, options, pluginData);
}

/**
 * Converts the label game object position to Defold data.
 * @param layer - Layer to convert.
 * @param pivot - Pivot point of the label.
 * @param options - Export options.
 * @param data - Plugin data.
 * @returns Label game object position.
 */
function convertLabelComponentPosition(layer: ExportableLayer, pivot: Pivot, options: GameObjectDataExportOptions, data?: WithNull<PluginGameObjectData>) {
  return convertGameObjectPosition(layer, pivot, options, data);
}

/**
 * Converts the sprite game object slice9 to Defold data.
 * @param layer - Layer to convert.
 * @param data - Plugin data.
 * @returns Sprite game object slice9 data.
 */
function convertSpriteComponentSlice9(layer: BoxLayer | SliceLayer, data?: WithNull<PluginGameObjectData>) {
  if (isFigmaSlice(layer)) {
    return vector4(0);
  }
  return inferSlice9(layer, data);
}

/**
 * Converts the sprite game object size mode to Defold data.
 * @param layer - Layer to convert.
 * @param texture - Texture of the sprite.
 * @param pluginData - Plugin data.
 * @returns Sprite game object size mode.
 */
async function convertSpriteComponentSizeMode(layer: ExportableLayer, texture?: string, pluginData?: WithNull<PluginGameObjectData>): Promise<SizeMode> {
  if (pluginData?.size_mode && Object.values(config.sizeModes).includes(pluginData.size_mode)) {
    return pluginData.size_mode;
  }
  return await inferSizeMode(layer);
}

/**
 * Converts label game object text visuals to Defold data.
 * @param layer - Layer to convert.
 * @returns Label game object text visuals.
 */
function convertTextVisuals(layer: TextLayer) {
  const color = inferColor(layer);
  const outline = inferTextOutline(layer);
  const shadow = inferTextShadow(layer);
  return {
    color,
    outline,
    shadow,
  };
}

/**
 * Converts label game object text parameters to Defold data.
 * @param layer - Layer to convert.
 * @returns Label game object text parameters.
 */
function convertTextParameters(layer: TextLayer) {
  const lineBreak = inferLineBreak(layer);
  const textLeading = inferTextLeading(layer);
  const textTracking = inferTextTracking(layer);
  const textCase = inferTextCase(layer);
  return {
    line_break: lineBreak,
    text_leading: textLeading,
    text_tracking: textTracking,
    text_case: textCase,
  };
}

/**
 * Converts the game object special properties to Defold data.
 * @param layer - Layer to convert the special properties for.
 * @param type - Game object type.
 * @param options - Export options.
 * @param pluginData - Plugin data.
 * @returns Game object special properties data.
 */
function convertGameObjectSpecialProperties(layer: ExportableLayer, type: GameObjectType, options: GameObjectDataExportOptions, pluginData?: WithNull<PluginGameObjectData>) {
  const fallbackImpliedGameObject = resolveImpliedGameObject(type, options);
  return {
    skip: !!pluginData?.skip,
    path: pluginData?.path || config.gameObjectDefaultSpecialValues.path,
    exclude: !!pluginData?.exclude,
    inferred: !!pluginData?.inferred,
    implied_game_object: !!pluginData?.implied_game_object || fallbackImpliedGameObject,
    exportable_layer: layer,
    exportable_layer_id: resolveFigmaNodeId(layer),
    exportable_layer_name: layer.name,
  };
}
