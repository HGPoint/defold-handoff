/**
 * Handles Defold-like property inference from Figma layer properties.
 * @packageDocumentation
 */

import config from "config/config.json";
import { PROJECT_CONFIG } from "handoff/project";
import { resolveAtlasName } from "utilities/atlas";
import { convertSpriteName } from "utilities/atlasConversion";
import { TEXT_SPRITES_ATLAS_NAME } from "utilities/textSprite";
import { resolveBaseBackgroundColor, resolveBaseColor, resolveBaseTextOutline, resolveBaseTextShadowColor } from "utilities/color";
import { generateContextData } from "utilities/context";
import { isLayerInferred } from "utilities/data";
import { hasOwnGUINodeSettings } from "utilities/guiOverrides";
import { injectEmptyComponentDefaults, injectGUINodeDefaults, injectLabelComponentDefaults, injectSpriteComponentDefaults } from "utilities/defaults";
import { findMainFigmaComponent, getPluginData, hasAbsoluteRenderBounds, hasChildren, hasFont, hasParent, hasSolidNonWhiteFills, hasSolidStrokes, hasSolidVisibleFills, isFigmaBox, isFigmaComponentInstance, isFigmaRectangle, isFigmaSlice, isFigmaText, isLayerAtlas, isLayerExportable, isLayerNode, isLayerSprite, isShadowEffect, resolveExportChildren, resolveFigmaNodeId, resolveFillColor, resolveTextOutlineColor, resolveTextShadowColor, setPluginData } from "utilities/figma";
import { tryFindFont } from "utilities/font";
import { resolveGameObjectFigmaParentOptions } from "utilities/gameCollectionExport";
import { isZeroVector, readableNumber, readableVector, vector4 } from "utilities/math";
import { calculateCenteredPosition, calculateChildPosition } from "utilities/pivot";
import { ensureActionableLayer, findSlice9PlaceholderLayer, inferPlaceholderSlice9, isSlice9Layer } from "utilities/slice9";
import { calculateTextScale, calculateTextStrokeWeight, resolveText } from "utilities/text";
import { calculateRelativeTransform, createIdentityTransform, decomposeTransform } from "utilities/transform";

/**
 * Infers properties for GUI.
 * @param layers - The Figma layers to infer properties from.
 */
export function inferGUI(layers: readonly SceneNode[], inferChildren = true, forceInfer = false) {
  for (const layer of layers) {
    inferGUINode(layer, inferChildren, forceInfer);
  }
}

/**
 * Infers properties for the GUI node.
 * @param layer - The Figma layer to infer properties from.
 * @param inferChildren - Whether to infer children of the layer.
 * @param forceInfer - Whether to force inference even if the layer is already inferred.
 */
export async function inferGUINode(layer: SceneNode, inferChildren = true, forceInfer = false) {
  const target = forceInfer ? layer : await resolveGUIInferenceTarget(layer);
  const shouldInfer = !isLayerInferred(target, "defoldGUINode") || forceInfer;
  if (isFigmaBox(target)) {
    if (shouldInfer) {
      inferGUIBox(target);
    }
    if (inferChildren && target.children) {
      inferGUI(resolveExportChildren(target), inferChildren, forceInfer);
    }
  } else if (isFigmaText(target) && shouldInfer) {
    inferGUIText(target);
  }
}

/**
 * Resolves which layer automatic inference writes to. An instance that inherits its settings is inferred through its main component,
 * so inference happens once per component and the instance keeps following it. Instances with their own settings, sprite instances
 * (which always hold their own data) and instances of library components (which can't be changed) are inferred themselves.
 * @param layer - The layer to infer.
 * @returns The layer to write the inferred settings to.
 */
export async function resolveGUIInferenceTarget(layer: SceneNode): Promise<SceneNode> {
  let target: SceneNode = layer;
  if (isFigmaComponentInstance(layer) && !hasOwnGUINodeSettings(layer) && !await isLayerSprite(layer)) {
    const mainComponent = await findMainFigmaComponent(layer);
    target = mainComponent && !mainComponent.remote ? mainComponent : layer;
  }
  return target;
}

/**
 * Infers properties for the GUI text node and bounds the inferred data to the Figma layer.
 * @param layer - The Figma layer to infer properties from.
 */
export function inferGUIText(layer: TextNode) {
  const pluginData = getPluginData(layer, "defoldGUINode");
  const inferredData = inferGUITextData(layer, pluginData);
  const defaults = injectGUINodeDefaults();
  const data = {
    ...defaults,
    ...pluginData,
    ...inferredData,
    inferred: true,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
  const guiNodeData = { defoldGUINode: data };
  setPluginData(layer, guiNodeData);
  inferTextStrokeWeight(layer);
}

/**
 * Infers properties for the GUI text node.
 * @param layer - The Figma layer to infer properties from.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The inferred GUI text node data.
 */
export function inferGUITextData(layer: TextNode, pluginData?: WithNull<PluginGUINodeData>) {
  const context = generateContextData(layer);
  const id = resolveId(layer, pluginData);
  const type = resolveType("TYPE_TEXT", pluginData);
  const sizeMode = inferGUITextSizeMode();
  const visible = inferGUITextVisible();
  const font = inferFont(layer);
  const guiLayer = resolveGUILayer(context, pluginData);
  return {
    id,
    type,
    layer: guiLayer,
    visible,
    size_mode: sizeMode,
    font,
  };
}

/**
 * Infers properties for the GUI box node and bounds the inferred data to the Figma layer.
 * @param layer - The Figma layer to infer properties from.
 */
export async function inferGUIBox(layer: BoxLayer) {
  const pluginData = getPluginData(layer, "defoldGUINode");
  const inferredData = await inferGUIBoxData(layer, pluginData);
  const defaults = injectGUINodeDefaults();
  const data = {
    ...defaults,
    ...pluginData,
    ...inferredData,
    inferred: true,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
  const guiNodeData = { defoldGUINode: data };
  setPluginData(layer, guiNodeData);
}

/**
 * Infers properties for the GUI box node.
 * @param layer - The Figma layer to infer properties from.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The inferred GUI box node data.
 */
export async function inferGUIBoxData(layer: BoxLayer, pluginData?: WithNull<PluginGUINodeData>) {
  const context = generateContextData(layer);
  const id = resolveId(layer, pluginData);
  const type = resolveType("TYPE_BOX", pluginData);
  const { textureName } = await inferGUIBoxTexture(layer);
  const sizeMode = await inferSizeMode(layer);
  const visible = inferGUIBoxVisible(layer, textureName);
  const guiLayer = resolveGUILayer(context, pluginData);
  const data = {
    id,
    type,
    layer: guiLayer,
    visible,
    size_mode: sizeMode,
    inferred: true,
  };
  return data;
}

/**
 * Resolves the ID for the GUI node or game object.
 * @param layer - The Figma layer to infer ID from.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The resolved ID for the GUI node or game object.
 */
function resolveId(layer: SceneNode, pluginData?: WithNull<PluginGUINodeData | PluginGameObjectData>) {
  return pluginData?.id || layer.name;
}

/**
 * Resolves the type for the GUI node or game object.
 * @param fallbackType - The fallback type to use if the type cannot be inferred.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The resolved type for the GUI node or game object.
 */
function resolveType(fallbackType: GameObjectType, pluginData?: WithNull<PluginGameObjectData>): GameObjectType;
function resolveType(fallbackType: GUINodeType, pluginData?: WithNull<PluginGUINodeData>): GUINodeType;
function resolveType(fallbackType: GameObjectType | GUINodeType, pluginData?: WithNull<PluginGameObjectData | PluginGUINodeData>): GameObjectType | GUINodeType {
  return pluginData?.type || fallbackType;
}


/**
 * Infers the type of the GUI node based on the type of Figma layer.
 * @param layer - The Figma layer to infer GUI node type from.
 * @returns The inferred GUI node type.
 */
export function inferGUINodeType(layer: SceneNode) {
  if (isFigmaText(layer)) {
    return "TYPE_TEXT";
  }
  return "TYPE_BOX";
}

/**
 * Infers the visibility of the box GUI node.
 * @param layer - The Figma layer to infer visibility from.
 * @param texture - The the box GUI node texture.
 * @returns The inferred visibility of the box GUI node.
 */
export function inferGUIBoxVisible(layer: BoxLayer, texture?: string): boolean {
  if (!texture) {
    const fills = layer.fills;
    return hasSolidNonWhiteFills(fills);
  }
  return true;
}

/**
 * Infers the visibility of the text GUI node.
 * @returns The inferred visibility of the text GUI node, which is always true.
 */
export function inferGUITextVisible(): boolean {
  return true;
}

/**
 * Infers the size mode for the GUI box node or game object.
 * @param layer - The Figma layer to infer size mode from.
 * @param texture - The the box GUI node or game object texture.
 * @returns The inferred size mode for the GUI box node.
 */
export async function inferSizeMode(layer: ExportableLayer): Promise<SizeMode> {
  if (await isLayerSprite(layer) && isFigmaComponentInstance(layer)) {
    const sizeMode = await inferSpriteSizeMode(layer);
    return sizeMode;
  }
  return "SIZE_MODE_MANUAL";
}

/**
 * Infers the size mode for the box GUI node based on the size of the sprite layer.
 * @param layer - The Figam layer to infer size mode from.
 * @returns The inferred size mode for the box GUI node.
 */
async function inferSpriteSizeMode(layer: InstanceNode): Promise<SizeMode> {
  const mainComponent = await findMainFigmaComponent(layer);
  if (mainComponent) {
    const { parent } = mainComponent;
    if (parent && isLayerAtlas(parent)) {
      const { width: mainWidth, height: mainHeight } = mainComponent;
      const sizedLayer = isSlice9Layer(layer) ? findSlice9PlaceholderLayer(layer) : layer;
      if (sizedLayer) {
        const { width, height } = sizedLayer;
        const isSameSize = mainWidth == width && mainHeight == height;
        const sizeMode = isSameSize ? "SIZE_MODE_AUTO" : "SIZE_MODE_MANUAL";
        return sizeMode;
      }
    }
  }
  return "SIZE_MODE_AUTO";
}

/**
 * Infers the size mode for the text GUI node.
 * @returns The inferred size mode for the text GUI node, which is always manual.
 */
export function inferGUITextSizeMode(): SizeMode {
  return "SIZE_MODE_MANUAL";
}

/**
 * Infers the pivot point for the text GUI node.
 * @param layer - The Figma layer to infer pivot point from.
 * @returns The inferred pivot point for the text GUI node.
 */
export function inferTextPivot(layer: TextLayer): Pivot {
  const alignVertical = layer.textAlignVertical;
  const alignHorizontal = layer.textAlignHorizontal;
  if (alignVertical === "TOP" && alignHorizontal === "LEFT") {
    return "PIVOT_NW";
  } else if (alignVertical === "TOP" && alignHorizontal === "CENTER") {
    return "PIVOT_N";
  } else if (alignVertical === "TOP" && alignHorizontal === "RIGHT") {
    return "PIVOT_NE";
  } else if (alignVertical === "CENTER" && alignHorizontal === "RIGHT") {
    return "PIVOT_E";
  } else if (alignVertical === "BOTTOM" && alignHorizontal === "RIGHT") {
    return "PIVOT_SE";
  } else if (alignVertical === "BOTTOM" && alignHorizontal === "CENTER") {
    return "PIVOT_S";
  } else if (alignVertical === "BOTTOM" && alignHorizontal === "LEFT") {
    return "PIVOT_SW";
  } else if (alignVertical === "CENTER" && alignHorizontal === "LEFT") {
    return "PIVOT_W";
  }
  return "PIVOT_CENTER";
}

/**
 * Infers the position for the GUI node or game object.
 * @param pluginData - The plugin data bound to the Figma layer.
 * @returns The inferred position for GUI node the game object.
 */
function resolvePosition(pluginData?: WithNull<PluginGameObjectData>) {
  return pluginData?.position || config.gameObjectDefaultValues.position;
}

export function inferFigmaPosition(layer: SceneNode) {
  if (isSlice9Layer(layer)) {
    const placeholder = findSlice9PlaceholderLayer(layer);
    if (placeholder) {
      const scale = inferScale(placeholder);
      const { x: width, y: height } = inferFigmaSize(layer);
      const shiftX = scale.x < 0 ? -width : 0;
      const shiftY = scale.y < 0 ? -height : 0;
      return vector4(placeholder.x + shiftX, placeholder.y + shiftY, 0, 0);
    }
  }
  const scale = inferScale(layer);
  const { x: width, y: height } = inferFigmaSize(layer);
  const shiftX = scale.x < 0 ? -width : 0;
  const shiftY = scale.y < 0 ? -height : 0;
  return vector4(layer.x + shiftX, layer.y + shiftY, 0, 0);
}

export function inferFigmaSize(layer: SceneNode) {
  if (isSlice9Layer(layer)) {
    const placeholder = findSlice9PlaceholderLayer(layer);
    if (placeholder) {
      const size = vector4(placeholder.width, placeholder.height, 0, 0);
      const readableSize = readableVector(size);
      return readableSize;
    }
  }
  const size = vector4(layer.width, layer.height, 0, 0);
  const readableSize = readableVector(size);
  return readableSize;
}

/**
 * Resolves the absolute transform of the layer, using the slice9 placeholder for slice9 layers.
 * @param layer - The Figma layer to resolve absolute transform for.
 * @returns The absolute transform of the layer.
 */
export function resolveLayerAbsoluteTransform(layer: BaseNode): TransformMatrix {
  const actionableLayer = ensureActionableLayer(layer);
  if ("absoluteTransform" in actionableLayer) {
    return actionableLayer.absoluteTransform;
  }
  return createIdentityTransform();
}

/**
 * Resolves the absolute transform of the Figma parent of the layer.
 * @param layer - The Figma layer to resolve parent transform for.
 * @returns The absolute transform of the layer's parent, or the identity transform if there is no transformable parent.
 */
export function resolveParentAbsoluteTransform(layer: BaseNode): TransformMatrix {
  const { parent } = ensureActionableLayer(layer);
  if (parent) {
    return resolveLayerAbsoluteTransform(parent);
  }
  return createIdentityTransform();
}

/**
 * Infers the transform of the layer relative to the reference parent transform.
 * Uses absolute transforms, so that layers nested in groups (which do not define their own coordinate space in Figma),
 * rotated or flipped containers and skipped intermediate layers are resolved correctly.
 * @param layer - The Figma layer to infer relative transform for.
 * @param parentTransform - The absolute transform of the reference parent.
 * @returns The transform of the layer relative to the parent.
 */
export function inferLayerRelativeTransform(layer: SceneNode, parentTransform: TransformMatrix): TransformMatrix {
  const layerTransform = resolveLayerAbsoluteTransform(layer);
  return calculateRelativeTransform(parentTransform, layerTransform);
}

/**
 * Infers the rotation for the GUI node or game object.
 * @param layer - The Figma layer to infer rotation from.
 * @param parentTransform - The absolute transform of the export parent. Defaults to the Figma parent's transform.
 * @returns The inferred rotation for the GUI node or game object.
 */
export function inferRotation(layer: SceneNode, parentTransform: TransformMatrix = resolveParentAbsoluteTransform(layer)): Vector4 {
  const actionableLayer = ensureActionableLayer(layer);
  if (isLayerExportable(actionableLayer)) {
    const relativeTransform = inferLayerRelativeTransform(layer, parentTransform);
    const { rotation } = decomposeTransform(relativeTransform);
    return vector4(0, 0, readableNumber(rotation), 0);
  }
  return vector4(0);
}

/**
 * Infers the scale for the GUI node or game object. Figma layers are never scaled (their size changes instead),
 * so the scale only reflects layer flipping.
 * @param layer - The Figma layer to infer scale from.
 * @param parentTransform - The absolute transform of the export parent. Defaults to the Figma parent's transform.
 * @returns The inferred scale for the GUI node or game object.
 */
export function inferScale(layer: SceneNode, parentTransform: TransformMatrix = resolveParentAbsoluteTransform(layer)) {
  const actionableLayer = ensureActionableLayer(layer);
  if (isFigmaBox(actionableLayer) || isFigmaRectangle(actionableLayer) || isFigmaText(actionableLayer)) {
    const relativeTransform = inferLayerRelativeTransform(layer, parentTransform);
    const { scale } = decomposeTransform(relativeTransform);
    return scale;
  }
  return vector4(1);
}

/**
 * Infers the text scale for the text GUI node or label game object.
 * @param layer - The Figma layer to infer text scale from.
 * @returns The inferred text scale for the text GUI node or label game object.
 */
export function inferTextScale(layer: TextNode, parentTransform: TransformMatrix = resolveParentAbsoluteTransform(layer)) {
  const { fontSize } = layer;
  const baseScale = inferScale(layer, parentTransform);
  if (typeof fontSize !== "number") {
    return baseScale;
  }
  const textScale = calculateTextScale(fontSize);
  const x = textScale.x * baseScale.x;
  const y = textScale.y * baseScale.y;
  const scale = vector4(x, y, 1, 1);
  return readableVector(scale);
}

/**
 * Infers the size of the GUI node or game object.
 * @param layer - The Figma layer to infer size from.
 * @returns The inferred size of the GUI node or game object.
 */
export function inferSize(layer: SceneNode) {
  if (isSlice9Layer(layer)) {
    const placeholder = findSlice9PlaceholderLayer(layer);
    if (placeholder) {
      const size = vector4(placeholder.width, placeholder.height, 0, 0);
      const readableSize = readableVector(size);
      return readableSize;
    }
  }
  const size = vector4(layer.width, layer.height, 0, 0);
  const readableSize = readableVector(size);
  return readableSize;
}

/**
 * Infers the size of the text box for the text GUI node or label game object.
 * @param layer - The text layer to infer text box size from.
 * @param scale - The scale of the text layer.
 * @returns The inferred size of the text box for the text GUI node or label game object.
 */
export function inferTextBoxSize(layer: TextLayer, scale: Vector4) {
  const { width, height } = layer;
  const scaledWidth = Math.ceil(width / Math.abs(scale.x));
  const scaledHeight = Math.ceil(height / Math.abs(scale.y));
  return vector4(scaledWidth, scaledHeight, 0, 0);
}

/**
 * Infers the slice9 data for the GUI node or game object.
 * @param layer - The Figma layer to infer slice9 data from.
 * @param data - The plugin data bound to the Figma layer.
 * @returns The inferred slice9 data for the GUI node or game object.
 */
export function inferSlice9(layer: BoxLayer, data?: WithNull<PluginGUINodeData | PluginGameObjectData>) {
  const parsedSlice9 = inferPlaceholderSlice9(layer, data?.slice9);
  if (parsedSlice9 && !isZeroVector(parsedSlice9)) {
    return parsedSlice9;
  }
  return data?.slice9 || vector4(0);
}

/**
 * Infers the layer for the GUI node.
 * @param context - The GUI context data.
 * @param pluginData - The plugin data bound to the Figma layer.
 * @returns The inferred layer for the GUI node.
 */
export function resolveGUILayer(context: PluginContextData, pluginData?: WithNull<PluginGUINodeData>) {
  if (!pluginData?.layer) {
    return config.guiNodeDefaultValues.layer;
  }
  const inferredLayer = context.layers.find((layer) => layer.id === pluginData.layer);
  return inferredLayer ? inferredLayer.id : config.guiNodeDefaultValues.layer;
}

/**
 * Infers the font for the GUI text node or label game object.
 * @param layer - The Figam layer to infer font from.
 * @returns The inferred font for the GUI text node or label game object.
 */
export function inferFont(layer: TextNode) {
  if (hasFont(layer.fontName) && PROJECT_CONFIG.fontFamilies.length) {
    const { family: fontFamily } = layer.fontName;
    const foundFont = tryFindFont(fontFamily);
    if (foundFont) {
      return foundFont;
    }
    return PROJECT_CONFIG.fontFamilies[0].id;
  }
  return "";
}

/**
 * Infers the texture for the GUI box node.
 * @param layer - The Figma layer to infer texture from.
 * @returns The inferred texture for the GUI box node.
 */
export async function inferGUIBoxTexture(layer: ExportableLayer) {
  if (isFigmaComponentInstance(layer)) {
    const sprite = await findMainFigmaComponent(layer);
    if (sprite) {
      const { parent: atlas } = sprite;
      if (atlas && isLayerAtlas(atlas)) {
        return resolveGUIBoxTexture(atlas, sprite);
      }
    }
  }
  return resolveEmptyGUIBoxTexture();
}

/**
 * Resolves the texture property for the GUI box node.
 * @param atlas - The atlas containing the sprite layer.
 * @param layer - The sprite layer to resolve texture from.
 * @returns The resolved texture property.
 */
function resolveGUIBoxTexture(atlas: ComponentSetNode, sprite: ComponentNode) {
  const textureName = resolveGUIBoxTextureNameFromAtlas(atlas, sprite);
  const textureSize = resolveGUIBoxTextureSizeFromSprite(sprite);
  return {
    textureName,
    textureSize,
  };
}

function resolveGUIBoxTextureNameFromAtlas(atlas: ComponentSetNode, sprite: ComponentNode) {
  const spriteName = convertSpriteName(sprite);
  const atlasName = resolveAtlasName(atlas);
  const textureName = `${atlasName}/${spriteName}`;
  return textureName;
}

function resolveGUIBoxTextureSizeFromSprite(sprite: ComponentNode) {
  const { width, height } = sprite;
  const textureSize = vector4(width, height, 0, 0);
  return textureSize;
}

/**
 * Resolves the empty texture property for the GUI box node.
 * @returns The resolved empty texture property, which is always an empty string.
 */
function resolveEmptyGUIBoxTexture() {
  return {
    textureName: "",
    textureSize: vector4(0),
  };
}

export async function resolveGUITextSpriteNodeImpliedSprite(layer: TextNode) {
  const textureName = resolveGUITextSpriteNodeImpliedTextureName(layer);
  const textureSize = await resolveGUITextSpriteNodeImpliedTextureSize(layer);
  return {
    textureName,
    textureSize
  };
}

function resolveGUITextSpriteNodeImpliedTextureName(layer: TextNode) {
  const spriteName = convertSpriteName(layer);
  const textureName = `${TEXT_SPRITES_ATLAS_NAME}/${spriteName}`;
  return textureName;
}

async function resolveGUITextSpriteNodeImpliedTextureSize(layer: TextNode) {
  if (hasAbsoluteRenderBounds(layer)) {
    return resolveGUITextSpriteNodeImpliedTextureSizeFromBounds(layer);
  }
  return await resolveGUITextSpriteNodeImpliedTextureSizeFromExport(layer);
}

function resolveGUITextSpriteNodeImpliedTextureSizeFromBounds(layer: TextNode & { absoluteRenderBounds: Rect }) {
  const { width, height } = layer.absoluteRenderBounds;
  const textureSize = vector4(width, height, 0, 0);
  return textureSize;
}

async function resolveGUITextSpriteNodeImpliedTextureSizeFromExport(layer: TextNode) {
  const bytes = await layer.exportAsync({ format: "PNG" });
  const image = figma.createImage(bytes);
  const { width, height } = await image.getSizeAsync();
  const textureSize = vector4(width, height, 0, 0);
  return textureSize;
}

/**
 * Infers the color for the GUI node or game object.
 * @param layer - The Figma layer to infer color from.
 * @returns The inferred color for the GUI node or game object.
 */
export function inferColor(layer: SceneNode) {
  if (isLayerNode(layer)) {
    const { fills } = layer;
    if (hasSolidVisibleFills(fills)) {
      return resolveFillColor(fills);
    }
  }
  return resolveBaseColor();
}

/**
 * Infers the background color for the GUI.
 * @returns The inferred background color for the GUI.
 */
export function inferBackgroundColor() {
  return resolveBaseBackgroundColor();
}

/**
 * Infers the outline for the GUI text node or label game object.
 * @param layer - The Figma layer to infer outline from.
 * @returns The inferred outline for the GUI text node or label game object.
 */
export function inferTextOutline(layer: TextLayer) {
  const { strokes } = layer;
  if (hasSolidStrokes(strokes)) {
    return resolveTextOutlineColor(strokes);
  }
  return resolveBaseTextOutline();
}

/**
 * Infers the stroke weight for the GUI text node or label game object. 
 * @param layer - The Figma layer to infer stroke weight from.
 */
export function inferTextStrokeWeight(layer: TextNode) {
  if (typeof layer.fontSize === "number") {
    const { fontSize } = layer;
    const strokeWeight = calculateTextStrokeWeight(fontSize);
    layer.strokeWeight = strokeWeight;
  }
}

/**
 * Infers the shadow for the GUI text node or label game object.
 * @param layer - The Figma layer to infer shadow from.
 * @returns The inferred shadow for the GUI text node or label game object.
 */
export function inferTextShadow(layer: TextLayer) {
  const effect = layer.effects.find(isShadowEffect);
  if (effect) {
    return resolveTextShadowColor(effect);
  }
  return resolveBaseTextShadowColor();
}

/**
 * Infers whether the text has line breaks for the GUI text node or label game object.
 * @param layer - The Figma layer to infer line breaks from.
 * @returns Whether the text has line breaks.
 */
export function inferLineBreak(layer: TextLayer): boolean {
  if (layer.textAutoResize === "HEIGHT" || layer.textAutoResize === "NONE") {
    return true;
  }
  return layer.characters.includes("\n");
}

/**
 * Infers the text leading (line height) for the GUI text node or label game object.
 * @param layer - The Figma layer to infer text leading from.
 * @returns The inferred text leading for the GUI text node or label game object.
 */
export function inferTextLeading(layer: TextLayer): number {
  const { lineHeight, fontSize } = layer;
  if (typeof lineHeight === "object" && "value" in lineHeight && typeof fontSize === "number") {
    if (lineHeight.unit == "PERCENT") {
      return (lineHeight.value / 100 * fontSize) / fontSize;
    }
    return lineHeight.value / fontSize;
  }
  return 1;
}

/**
 * Infers the text tracking (letter spacing) for the GUI text node or label game object.
 * @param layer - The Figma layer to infer text tracking from.
 * @returns The inferred text tracking for the GUI text node or label game object.
 */
export function inferTextTracking(layer: TextLayer): number {
  if (typeof layer.letterSpacing == "number") {
    return layer.letterSpacing;
  }
  return 0;
}

export function inferTextCase(layer: TextLayer): TextCase {
  if (typeof layer.textCase == "string") {
    return layer.textCase;
  }
  return "ORIGINAL";
}

/**
 * Infers the clipping visible property for the GUI node.
 * @param layer - The Figma layer to infer clipping visible property from.
 * @returns The inferred clipping visible property for the GUI node.
 */
export function inferClippingVisible(layer: BoxLayer) {
  return layer.clipsContent;
}

/**
 * Infers the text content for the GUI text node or label game object.
 * @param layer - The Figma layer to infer text content from.
 * @returns The inferred text content for the GUI text node or label game object.
 */
export function inferText(layer: TextLayer) {
  const text = layer.characters.trim();
  const resolvedText = resolveText(text);
  return resolvedText;
}

/**
 * Infers properties for the game objects.
 * @param layers - The Figma layers to infer properties from.
 */
export async function inferGameObjects(layers: readonly SceneNode[], inferChildren = true, forceInfer = false) {
  const inferencePromises = layers.map((layer) => inferGameObject(layer, inferChildren, forceInfer));
  await Promise.all(inferencePromises);
}

/**
 * Infers properties for the game object.
 * @param layer - The Figma layer to infer properties from.
 * @param inferChildren - Whether to infer children of the layer.
 * @param forceInfer - Whether to force inference even if the layer is already inferred.
 */
export async function inferGameObject(layer: SceneNode, inferChildren = true, forceInfer = false) {
  const shouldInfer = !isLayerInferred(layer, "defoldGameObject") || forceInfer;
  if (isFigmaBox(layer)) {
    if (shouldInfer && await isLayerSprite(layer)) {
      inferSpriteComponent(layer);
    } else {
      if (shouldInfer) {
        inferEmptyComponent(layer);
      }
      if (inferChildren && hasChildren(layer)) {
        inferGameObjects(resolveExportChildren(layer), inferChildren, forceInfer);
      }
    }
  } else if (isFigmaText(layer)) {
    if (shouldInfer) {
      inferLabelComponent(layer);
    }
  }
}

/**
 * Infers properties for the base game object and bounds the inferred data to the Figma layer.
 * @param layer - The Figma layer to infer properties from.
 * @param forceInfer - Whether to force inference even if the layer is already inferred.
 */
function inferEmptyComponent(layer: BoxLayer) {
  const pluginData = getPluginData(layer, "defoldGameObject");
  const inferredData = inferEmptyComponentData(layer, pluginData);
  const defaults = injectEmptyComponentDefaults();
  const data = {
    ...defaults,
    ...pluginData,
    ...inferredData,
    inferred: true,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
  const gameObjectData = { defoldGameObject: data };
  setPluginData(layer, gameObjectData);
}

/**
 * Infers properties for the base game object.
 * @param layer - The Figma layer to infer properties from.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The inferred base game object data.
 */
function inferEmptyComponentData(layer: BoxLayer, pluginData?: WithNull<PluginGameObjectData>) {
  const id = resolveId(layer, pluginData);
  const type = resolveType("TYPE_EMPTY", pluginData);
  const position = resolvePosition(pluginData);
  return {
    id,
    type,
    position,
  };
}

/**
 * Infers properties for the sprite game object and bounds the inferred data to the Figma layer.
 * @param layer - The Figma layer to infer properties from.
 */
async function inferSpriteComponent(layer: BoxLayer) {
  const pluginData = getPluginData(layer, "defoldGameObject");
  const inferredData = await inferSpriteComponentData(layer, pluginData);
  const defaults = injectSpriteComponentDefaults();
  const data = {
    ...defaults,
    ...pluginData,
    ...inferredData,
    inferred: true,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
  const gameObjectData = { defoldGameObject: data };
  setPluginData(layer, gameObjectData);
}

/**
 * Infers properties for the sprite game object.
 * @param layer - The Figma layer to infer properties from.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The inferred sprite game object data.
 */
async function inferSpriteComponentData(layer: BoxLayer, pluginData?: WithNull<PluginGameObjectData>) {
  const id = resolveId(layer, pluginData);
  const type = resolveType("TYPE_SPRITE", pluginData);
  const position = resolvePosition(pluginData);
  return {
    id,
    type,
    position,
  };
}

/**
 * Infers properties for the label game object and bounds the inferred data to the Figma layer.
 * @param layer - The Figma layer to infer properties from.
 */
export function inferLabelComponent(layer: TextNode) {
  const pluginData = getPluginData(layer, "defoldGameObject");
  const inferredData = inferLabelComponentData(layer, pluginData);
  const defaults = injectLabelComponentDefaults();
  const data = {
    ...defaults,
    ...pluginData,
    ...inferredData,
    inferred: true,
    figma_node_type: layer.type,
    figma_node_id: resolveFigmaNodeId(layer)
  };
  const gameObjectData = { defoldGameObject: data };
  setPluginData(layer, gameObjectData);
  inferTextStrokeWeight(layer);
}

/**
 * Infers properties for the label game object.
 * @param layer - The Figma layer to infer properties from.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The inferred label game object data.
 */
function inferLabelComponentData(layer: TextNode, pluginData?: WithNull<PluginGameObjectData>) {
  const id = resolveId(layer, pluginData);
  const type = resolveType("TYPE_LABEL", pluginData);
  const position = resolvePosition(pluginData);
  return {
    id,
    type,
    position,
  };
}

/**
 * Infers the game object type based on the Figma layer type.
 * @param layer - The Figma layer to infer game object type from.
 * @returns The inferred game object type.
 */
export async function inferGameObjectType(layer: SceneNode) {
  if (isFigmaText(layer)) {
    return "TYPE_LABEL";
  }
  if (await isLayerSprite(layer)) {
    return "TYPE_SPRITE";
  }
  return "TYPE_EMPTY";
}

/**
 * Infers the game collection parent transformations.
 * @param layer - The Figma layer to infer parent transformations from.
 * @returns The inferred game collection parent transformations.
 */
export function inferGameCollectionParentTransformations(layer: ExportableLayer): Pick<ExportParentData, "parentSize" | "parentTransform"> {
  if (hasParent(layer)) {
    const { parent } = layer;
    if ("width" in parent && "height" in parent) {
      const { width, height } = parent;
      return {
        parentSize: vector4(width, height, 0, 0),
        parentTransform: resolveLayerAbsoluteTransform(parent),
      };
    }
  }
  return {
    parentSize: vector4(0),
    parentTransform: createIdentityTransform(),
  };
}

/**
 * Infers the game object position.
 * @param layer - The Figma layer to infer position from.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The inferred game object position.
 */
export function resolveGameObjectPosition(layer: Exclude<ExportableLayer, TextLayer>, pluginData?: WithNull<PluginGameObjectData>): Vector4 {
  const backupPosition = pluginData?.position || config.gameObjectDefaultValues.position;
  const { parent } = layer;
  if (parent && isLayerExportable(parent)) {
    const size = inferSize(layer);
    const options = resolveGameObjectFigmaParentOptions(layer, pluginData);
    const { x, y } = calculateCenteredPosition(layer, size, options);
    const position = vector4(x, y, backupPosition.z, 0);
    return {
      ...config.gameObjectDefaultValues.position,
      ...pluginData?.position,
      ...position
    };
  }
  return backupPosition;
}

/**
 * Infers the label game object position.
 * @param layer - The Figma layer to infer position from.
 * @param pluginData - The plugin data already bound to the Figma layer.
 * @returns The inferred the label game object position.
 */
export function resolveLabelComponentPosition(layer: TextLayer, pluginData?: WithNull<PluginGameObjectData>): Vector4 {
  const backupPosition = pluginData?.position || config.gameObjectDefaultValues.position;
  const { parent } = layer;
  if (parent && isLayerExportable(parent)) {
    const options = resolveGameObjectFigmaParentOptions(layer, pluginData);
    const pivot = inferTextPivot(layer);
    const pivotedPosition = calculateChildPosition(layer, pivot, options);
    const position = vector4(pivotedPosition.x, pivotedPosition.y, backupPosition.z, 0);
    return {
      ...config.gameObjectDefaultValues.position,
      ...pluginData?.position,
      ...position
    };
  }
  return backupPosition;
}

/**
 * Infers the sprite for the sprite game object.
 * @param layer - The Figma layer to infer sprite from.
 * @returns The inferred sprite for the sprite game object.
 */
export async function inferSpriteComponentSprite(layer: ExportableLayer) {
  if (isFigmaComponentInstance(layer)) {
    const mainComponent = await findMainFigmaComponent(layer);
    if (mainComponent) {
      const { parent } = mainComponent;
      if (!!parent && isLayerAtlas(parent)) {
        return resolveGameObjectSprite(parent, mainComponent);
      }
    }
  }
  if (isFigmaSlice(layer)) {
    return resolveGameObjectImpliedSprite(layer);
  }
  return resolveGameObjectEmptySprite();
}

/**
 * Resolves the sprite for the sprite game object.
 * @param atlas - The atlas containing the sprite component.
 * @param sprite - The sprite component the layer is an instance of.
 * @returns The resolved sprite for the sprite game object (the animation uses the sprite alias when set).
 */
function resolveGameObjectSprite(atlas: ComponentSetNode, sprite: ComponentNode) {
  const atlasName = resolveAtlasName(atlas);
  const spriteName = convertSpriteName(sprite);
  return {
    image: spriteName ? atlasName : "",
    default_animation: spriteName
  };
}

/**
 * Resolves the implied sprite for the sprite game object.
 * @param layer - The slice layer to resolve implied sprite from.
 * @returns The resolved implied sprite for the sprite game object.
 */
function resolveGameObjectImpliedSprite(layer: SliceLayer) {
  const { parent } = layer;
  const atlasName = parent ? parent.name : layer.name;
  return {
    image: atlasName,
    default_animation: layer.name
  };
}

/**
 * Resolves the empty sprite for the sprite game object.
 * @returns The resolved empty sprite for the sprite game object.
 */
function resolveGameObjectEmptySprite() {
  return {
    image: undefined,
    default_animation: undefined
  };
}
