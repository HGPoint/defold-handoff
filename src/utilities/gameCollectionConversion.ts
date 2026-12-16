/**
 * Handles game-related data conversion from Figma into Defold-like properties.
 * @packageDocumentation
 */

import config from "config/config.json";
import { convertSpriteName } from "utilities/atlasConversion";
import { generateContextData } from "utilities/context";
import { isLayerSkippable } from "utilities/data";
import { injectEmptyComponentDefaults, injectGameCollectionDefaults, injectLabelComponentDefaults, injectSpriteComponentDefaults } from "utilities/defaults";
import { getPluginData, hasChildren, isFigmaBox, isFigmaSlice, isFigmaText, resolveExportChildren, resolveFigmaNodeId } from "utilities/figma";
import { calculateGameObjectDepth, isGameObjectEmptyType, resolveFigmaLayerIndex, resolveGameCollectionName, resolveGameObjectDepthLayer, resolveGameObjectPluginData, resolveGameObjectZCoordinate } from "utilities/gameCollection";
import { inferColor, inferFigmaPosition, inferFigmaSize, inferGameObjectType, inferLineBreak, inferRotation, inferScale, inferSize, inferSizeMode, inferSlice9, inferSpriteComponentSprite, inferText, inferTextBoxSize, inferTextCase, inferTextLeading, inferTextOutline, inferTextPivot, inferTextScale, inferTextShadow, inferTextTracking } from "utilities/inference";
import { readableVector, snapPositionToIntegers, vector4 } from "utilities/math";
import { calculateChildPosition, calculateRootPosition } from "utilities/pivot";
import { isSlice9PlaceholderLayer } from "utilities/slice9";
import { TEXT_SPRITES_ATLAS_NAME } from "utilities/textSprite";

/**
 * Converts the game collection to a Defold-like data. 
 * @param rootData - The root plugin data of the game collection.
 * @returns The converted game collection data.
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
 * Converts the base game object to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param options - The export options.
 * @returns The converted game object data.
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
 * Converts the sprite game object to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param options - The export options.
 * @returns The converted sprite component data.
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
    ...spriteImage,
    slice9,
    size_mode: sizeMode,
  };
}

/**
 * Converts a text layer exported as a sprite to a Defold-like sprite game object, showing the text's image from the shared text atlas.
 * @param layer - The text layer.
 * @param options - The export options.
 * @returns The converted sprite component data.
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
 * Converts the label game object to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param options - The export options.
 * @returns The converted label component data.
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
 * Converts the game object children to a Defold-like data.
 * @param layer - The Figma layer whose children to convert.
 * @returns The converted game object children data.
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
          if (!childData || !isLayerSkippable(child, childData)) {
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
 * Converts the game object parent to a Defold-like data.
 * @param parentId - The parent ID.
 * @returns The converted game object parent data.
 */
function convertGameObjectParent(options: GameObjectDataExportOptions) {
  const { parentId } = options;
  return parentId ? { parent: parentId } : {};
}

/**
 * Converts the game object ID to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param context
 * @param options
 * @returns The converted game object ID.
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
 * @param type - The game object type.
 * @param options - The export options.
 * @returns Whether the Figma layer has an implied game object.
 */
function resolveImpliedGameObject(type: GameObjectType, options: GameObjectDataExportOptions): boolean {
  if (isGameObjectEmptyType(type)) {
    return false;
  }
  return options.atRoot;
}

/**
 * Converts the base game object transformations to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param options - The export options.
 * @param data - The plugin data.
 * @returns The converted base game object transformations data.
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
 * Converts the label game object transformations to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param pivot - The pivot point of the label.
 * @param options - The export options.
 * @param data - The plugin data.
 * @returns The converted label game object transformations data.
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
 * Converts the sprite game object transformations to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param options - The export options.
 * @param data - The plugin data.
 * @returns The converted sprite game object transformations data.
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
 * Converts the game object transformations to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param options - The export options.
 * @returns The converted game object transformations data.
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
 * @param layer - The Figma layer of the game object.
 * @param position - The position of the game object.
 * @param options - The export options.
 * @param pluginData - The plugin data.
 * @returns The readable position with the resolved depth.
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
 * The exported layer itself is the collection's reference frame, so it sits at the origin.
 * @param layer - The Figma layer to calculate the position for.
 * @param pivot - The pivot point of the game object.
 * @param options - The export options.
 * @param pluginData - The plugin data.
 * @returns The game object position.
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
 * Converts the game object position to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param pivot - The pivot point of the game object.
 * @param options - The export options.
 * @param pluginData - The plugin data.
 * @returns The converted game object position.
 */
function convertGameObjectPosition(layer: ExportableLayer, pivot: Pivot, options: GameObjectDataExportOptions, pluginData?: WithNull<PluginGameObjectData>) {
  const position = calculateGameObjectPosition(layer, pivot, options, pluginData);
  const snappedPosition = snapPositionToIntegers(position);
  return applyGameObjectDepth(layer, snappedPosition, options, pluginData);
}

/**
 * Converts the label game object position to a Defold-like data.
 * The position is the label's pivot point, so that the text box is placed correctly according to the text alignment.
 * @param layer - The Figma layer to convert.
 * @param pivot - The pivot point of the label.
 * @param options - The export options.
 * @param data - The plugin data.
 * @returns The converted label game object position.
 */
function convertLabelComponentPosition(layer: ExportableLayer, pivot: Pivot, options: GameObjectDataExportOptions, data?: WithNull<PluginGameObjectData>) {
  return convertGameObjectPosition(layer, pivot, options, data);
}

/**
 * Converts the sprite game object slice9 to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param data - The plugin data. 
 * @returns The converted sprite game object slice9 data.
 */
function convertSpriteComponentSlice9(layer: BoxLayer | SliceLayer, data?: WithNull<PluginGameObjectData>) {
  if (isFigmaSlice(layer)) {
    return vector4(0);
  }
  return inferSlice9(layer, data);
}

/**
 * Converts the sprite game object size mode to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @param texture - The texture of the sprite.
 * @param pluginData - The plugin data. 
 * @returns The converted sprite game object size mode.
 */
async function convertSpriteComponentSizeMode(layer: ExportableLayer, texture?: string, pluginData?: WithNull<PluginGameObjectData>): Promise<SizeMode> {
  if (pluginData?.size_mode && Object.values(config.sizeModes).includes(pluginData.size_mode)) {
    return pluginData.size_mode;
  }
  return await inferSizeMode(layer);
}

/**
 * Converts label game object text visuals to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @returns The converted label game object text visuals.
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
 * Converts label game object text parameters to a Defold-like data.
 * @param layer - The Figma layer to convert.
 * @returns The converted label game object text parameters.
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
 * Converts the game object special properties to a Defold-like data.
 * @param layer - The Figma layer to convert the special properties for.
 * @param type - The game object type.
 * @param options - The export options.
 * @param pluginData - The plugin data.
 * @returns The converted game object special properties data.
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
