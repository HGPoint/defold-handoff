/**
 * Infers Defold properties from Figma layer properties.
 * @packageDocumentation
 */

import config from "config/config.json";
import { TEXT_SPRITES_ATLAS_NAME } from "config/constants";
import { resolveAtlasName } from "utilities/atlas";
import { convertSpriteName } from "utilities/atlasConversion";
import { PROJECT_CONFIG } from "utilities/projectSettings";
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
import { renderSpriteImage } from "utilities/spriteRender";
import { calculateRelativeTransform, createIdentityTransform, decomposeTransform, isLocalWidthVertical } from "utilities/transform";

/**
 * Infers GUI data for layers.
 * @param layers - Layers to infer for.
 * @param inferChildren - Whether to include children.
 * @param forceInfer - Whether to re-infer already inferred layers.
 */
export async function inferGUI(layers: readonly SceneNode[], inferChildren = true, forceInfer = false) {
  const inferencePromises = layers.map((layer) => inferGUINode(layer, inferChildren, forceInfer));
  await Promise.all(inferencePromises);
}

/**
 * Infers GUI data for a layer.
 * @param layer - Layer to infer properties from.
 * @param inferChildren - Whether to infer children of the layer.
 * @param forceInfer - Whether to re-infer an already inferred layer.
 */
export async function inferGUINode(layer: SceneNode, inferChildren = true, forceInfer = false) {
  const target = forceInfer ? layer : await resolveGUIInferenceTarget(layer);
  const shouldInfer = !isLayerInferred(target, "defoldGUINode") || forceInfer;
  if (isFigmaBox(target)) {
    if (shouldInfer) {
      await inferGUIBox(target);
    }
    if (inferChildren && target.children) {
      const children = resolveExportChildren(target);
      await inferGUI(children, inferChildren, forceInfer);
    }
  } else if (isFigmaText(target) && shouldInfer) {
    await inferGUIText(target);
  }
}

/**
 * Resolves which layer automatic inference writes to.
 * @param layer - Layer to infer.
 * @returns Layer to write the inferred settings to.
 */
export async function resolveGUIInferenceTarget(layer: SceneNode): Promise<SceneNode> {
  let target: SceneNode = layer;
  if (isFigmaComponentInstance(layer) && !hasOwnGUINodeSettings(layer)) {
    const mainComponent = await findMainFigmaComponent(layer);
    const isSprite = !!mainComponent?.parent && isLayerAtlas(mainComponent.parent);
    const writesToMainComponent = !!mainComponent && !mainComponent.remote && !isSprite;
    target = writesToMainComponent ? mainComponent : layer;
  }
  return target;
}

/**
 * Infers properties for the GUI text node and bounds the inferred data to the layer.
 * @param layer - Layer to infer properties from.
 */
export async function inferGUIText(layer: TextNode) {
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
  await setPluginData(layer, guiNodeData);
  inferTextStrokeWeight(layer);
}

/**
 * Infers properties for the GUI text node.
 * @param layer - Layer to infer properties from.
 * @param pluginData - Plugin data already bound to the layer.
 * @returns Inferred GUI text node data.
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
 * Infers properties for the GUI box node and bounds the inferred data to the layer.
 * @param layer - Layer to infer properties from.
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
  await setPluginData(layer, guiNodeData);
}

/**
 * Infers properties for the GUI box node.
 * @param layer - Layer to infer properties from.
 * @param pluginData - Plugin data already bound to the layer.
 * @returns Inferred GUI box node data.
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
 * @param layer - Layer to infer ID from.
 * @param pluginData - Plugin data already bound to the layer.
 * @returns ID for the GUI node or game object.
 */
function resolveId(layer: SceneNode, pluginData?: WithNull<PluginGUINodeData | PluginGameObjectData>) {
  return pluginData?.id || layer.name;
}

/**
 * Gets the stored node type, or the fallback.
 * @param fallbackType - Type to use if none is stored.
 * @param pluginData - Plugin data.
 * @returns Node type.
 */
function resolveType(fallbackType: GameObjectType, pluginData?: WithNull<PluginGameObjectData>): GameObjectType;
function resolveType(fallbackType: GUINodeType, pluginData?: WithNull<PluginGUINodeData>): GUINodeType;
function resolveType(fallbackType: GameObjectType | GUINodeType, pluginData?: WithNull<PluginGameObjectData | PluginGUINodeData>): GameObjectType | GUINodeType {
  return pluginData?.type || fallbackType;
}


/**
 * Infers the type of the GUI node based on the type of Figma layer.
 * @param layer - Layer to infer GUI node type from.
 * @returns Inferred GUI node type.
 */
export function inferGUINodeType(layer: SceneNode) {
  if (isFigmaText(layer)) {
    return "TYPE_TEXT";
  }
  return "TYPE_BOX";
}

/**
 * Infers the visibility of the box GUI node.
 * @param layer - Layer to infer visibility from.
 * @param texture - The box GUI node texture.
 * @returns Inferred visibility of the box GUI node.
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
 * @returns Inferred visibility of the text GUI node, which is always true.
 */
export function inferGUITextVisible(): boolean {
  return true;
}

/**
 * Infers the size mode of a box node or game object.
 * @param layer - Layer.
 * @returns Size mode.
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
 * @param layer - Figam layer to infer size mode from.
 * @returns Inferred size mode for the box GUI node.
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
 * @returns Inferred size mode for the text GUI node, which is always manual.
 */
export function inferGUITextSizeMode(): SizeMode {
  return "SIZE_MODE_MANUAL";
}

/**
 * Infers the pivot point for the text GUI node.
 * @param layer - Layer to infer pivot point from.
 * @returns Inferred pivot point for the text GUI node.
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
 * @param pluginData - Plugin data bound to the layer.
 * @returns Inferred position for GUI node the game object.
 */
function resolvePosition(pluginData?: WithNull<PluginGameObjectData>) {
  return pluginData?.position || config.gameObjectDefaultValues.position;
}

/**
 * Gets a layer's Figma position, using the slice 9 placeholder if it has one.
 * @param layer - Layer.
 * @returns Position.
 */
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

/**
 * Gets a layer's Figma size, using the slice 9 placeholder if it has one.
 * @param layer - Layer.
 * @returns Size.
 */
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
 * Gets a layer's absolute transform, using the slice 9 placeholder if it has one.
 * @param layer - Layer to resolve absolute transform for.
 * @returns Absolute transform of the layer.
 */
export function resolveLayerAbsoluteTransform(layer: BaseNode): TransformMatrix {
  const actionableLayer = ensureActionableLayer(layer);
  if ("absoluteTransform" in actionableLayer) {
    return actionableLayer.absoluteTransform;
  }
  return createIdentityTransform();
}

/**
 * Gets the absolute transform of a layer's parent.
 * @param layer - Layer to resolve parent transform for.
 * @returns Parent transform, or identity.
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
 * @param layer - Layer to infer relative transform for.
 * @param parentTransform - Absolute transform of the reference parent.
 * @returns Transform of the layer relative to the parent.
 */
export function inferLayerRelativeTransform(layer: SceneNode, parentTransform: TransformMatrix): TransformMatrix {
  const layerTransform = resolveLayerAbsoluteTransform(layer);
  return calculateRelativeTransform(parentTransform, layerTransform);
}

/**
 * Infers the rotation for the GUI node or game object.
 * @param layer - Layer to infer rotation from.
 * @param parentTransform - Absolute transform of the export parent.
 * @returns Inferred rotation for the GUI node or game object.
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
 * Infers the scale for the GUI node or game object.
 * @param layer - Layer to infer scale from.
 * @param parentTransform - Absolute transform of the export parent.
 * @returns Inferred scale for the GUI node or game object.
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
 * Infers the scale of a text node or label.
 * @param layer - Layer to infer text scale from.
 * @param parentTransform - Parent's absolute transform.
 * @returns Text scale.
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
 * @param layer - Layer to infer size from.
 * @returns Inferred size of the GUI node or game object.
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
 * Infers the text box size of a text node or label.
 * @param layer - Text layer to infer text box size from.
 * @param scale - Scale of the text layer.
 * @returns Text box size.
 */
export function inferTextBoxSize(layer: TextLayer, scale: Vector4) {
  const { width, height } = layer;
  const scaledWidth = Math.ceil(width / Math.abs(scale.x));
  const scaledHeight = Math.ceil(height / Math.abs(scale.y));
  return vector4(scaledWidth, scaledHeight, 0, 0);
}

/**
 * Infers the slice9 data for the GUI node or game object.
 * @param layer - Layer to infer slice9 data from.
 * @param data - Plugin data bound to the layer.
 * @returns Inferred slice9 data for the GUI node or game object.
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
 * @param context - GUI context data.
 * @param pluginData - Plugin data bound to the layer.
 * @returns Inferred layer for the GUI node.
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
 * @param layer - Figam layer to infer font from.
 * @returns Inferred font for the GUI text node or label game object.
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
 * @param layer - Layer to infer texture from.
 * @returns Inferred texture for the GUI box node.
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
 * Builds a box node texture from an atlas and sprite.
 * @param atlas - Atlas.
 * @param sprite - Sprite.
 * @returns Texture name and size.
 */
function resolveGUIBoxTexture(atlas: ComponentSetNode, sprite: ComponentNode) {
  const textureName = resolveGUIBoxTextureNameFromAtlas(atlas, sprite);
  const textureSize = resolveGUIBoxTextureSizeFromSprite(sprite);
  return {
    textureName,
    textureSize,
  };
}

/**
 * Builds a texture name from an atlas and sprite.
 * @param atlas - Atlas.
 * @param sprite - Sprite.
 * @returns Texture name.
 */
function resolveGUIBoxTextureNameFromAtlas(atlas: ComponentSetNode, sprite: ComponentNode) {
  const spriteName = convertSpriteName(sprite);
  const atlasName = resolveAtlasName(atlas);
  const textureName = `${atlasName}/${spriteName}`;
  return textureName;
}

/**
 * Gets a sprite's size as a texture size.
 * @param sprite - Sprite.
 * @returns Texture size.
 */
function resolveGUIBoxTextureSizeFromSprite(sprite: ComponentNode) {
  const { width, height } = sprite;
  const textureSize = vector4(width, height, 0, 0);
  return textureSize;
}

/**
 * Resolves the empty texture property for the GUI box node.
 * @returns Empty texture property, which is always an empty string.
 */
function resolveEmptyGUIBoxTexture() {
  return {
    textureName: "",
    textureSize: vector4(0),
  };
}

/**
 * Gets a text sprite's texture name and size.
 * @param layer - Text layer.
 * @returns Texture name and size.
 */
export async function resolveGUITextSpriteNodeImpliedSprite(layer: TextNode) {
  const textureName = resolveGUITextSpriteNodeImpliedTextureName(layer);
  const textureSize = await resolveGUITextSpriteNodeImpliedTextureSize(layer);
  return {
    textureName,
    textureSize
  };
}

/**
 * Gets a text sprite's texture name in the text atlas.
 * @param layer - Text layer.
 * @returns Texture name.
 */
function resolveGUITextSpriteNodeImpliedTextureName(layer: TextNode) {
  const spriteName = convertSpriteName(layer);
  const textureName = `${TEXT_SPRITES_ATLAS_NAME}/${spriteName}`;
  return textureName;
}

/**
 * Gets a text sprite's texture size from its bounds or render.
 * @param layer - Text layer.
 * @returns Texture size.
 */
async function resolveGUITextSpriteNodeImpliedTextureSize(layer: TextNode) {
  if (hasAbsoluteRenderBounds(layer)) {
    return resolveGUITextSpriteNodeImpliedTextureSizeFromBounds(layer);
  }
  return await resolveGUITextSpriteNodeImpliedTextureSizeFromExport(layer);
}

/**
 * Gets a text sprite's texture size from its render bounds, in the text's own orientation (the texture is rendered without the text's rotation and flips).
 * @param layer - Text layer.
 * @returns Texture size.
 */
function resolveGUITextSpriteNodeImpliedTextureSizeFromBounds(layer: TextNode & { absoluteRenderBounds: Rect }) {
  const { absoluteRenderBounds: { width, height }, absoluteTransform } = layer;
  const isSwapped = isLocalWidthVertical(absoluteTransform);
  const textureSize = isSwapped ? vector4(height, width, 0, 0) : vector4(width, height, 0, 0);
  return textureSize;
}

/**
 * Gets a text sprite's texture size by rendering it.
 * @param layer - Text layer.
 * @returns Texture size.
 */
async function resolveGUITextSpriteNodeImpliedTextureSizeFromExport(layer: TextNode) {
  const bytes = await renderSpriteImage(layer, { format: "PNG" });
  const image = figma.createImage(bytes);
  const { width, height } = await image.getSizeAsync();
  const textureSize = vector4(width, height, 0, 0);
  return textureSize;
}

/**
 * Infers the color for the GUI node or game object.
 * @param layer - Layer to infer color from.
 * @returns Inferred color for the GUI node or game object.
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
 * @returns Inferred background color for the GUI.
 */
export function inferBackgroundColor() {
  return resolveBaseBackgroundColor();
}

/**
 * Infers the outline for the GUI text node or label game object.
 * @param layer - Layer to infer outline from.
 * @returns Inferred outline for the GUI text node or label game object.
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
 * @param layer - Layer to infer stroke weight from.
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
 * @param layer - Layer to infer shadow from.
 * @returns Inferred shadow for the GUI text node or label game object.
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
 * @param layer - Layer to infer line breaks from.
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
 * @param layer - Layer to infer text leading from.
 * @returns Inferred text leading for the GUI text node or label game object.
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
 * @param layer - Layer to infer text tracking from.
 * @returns Inferred text tracking for the GUI text node or label game object.
 */
export function inferTextTracking(layer: TextLayer): number {
  if (typeof layer.letterSpacing == "number") {
    return layer.letterSpacing;
  }
  return 0;
}

/**
 * Gets a text layer's text case.
 * @param layer - Text layer.
 * @returns Text case; ORIGINAL if mixed.
 */
export function inferTextCase(layer: TextLayer): TextCase {
  if (typeof layer.textCase == "string") {
    return layer.textCase;
  }
  return "ORIGINAL";
}

/**
 * Infers the clipping visible property for the GUI node.
 * @param layer - Layer to infer clipping visible property from.
 * @returns Inferred clipping visible property for the GUI node.
 */
export function inferClippingVisible(layer: BoxLayer) {
  return layer.clipsContent;
}

/**
 * Infers the text content for the GUI text node or label game object.
 * @param layer - Layer to infer text content from.
 * @returns Inferred text content for the GUI text node or label game object.
 */
export function inferText(layer: TextLayer) {
  const text = layer.characters.trim();
  const resolvedText = resolveText(text);
  return resolvedText;
}

/**
 * Infers game object data for layers.
 * @param layers - Layers to infer for.
 * @param inferChildren - Whether to include children.
 * @param forceInfer - Whether to re-infer already inferred layers.
 */
export async function inferGameObjects(layers: readonly SceneNode[], inferChildren = true, forceInfer = false) {
  const inferencePromises = layers.map((layer) => inferGameObject(layer, inferChildren, forceInfer));
  await Promise.all(inferencePromises);
}

/**
 * Infers game object data for a layer.
 * @param layer - Layer to infer properties from.
 * @param inferChildren - Whether to infer children of the layer.
 * @param forceInfer - Whether to re-infer an already inferred layer.
 */
export async function inferGameObject(layer: SceneNode, inferChildren = true, forceInfer = false) {
  const shouldInfer = !isLayerInferred(layer, "defoldGameObject") || forceInfer;
  if (isFigmaBox(layer)) {
    const isSprite = await isLayerSprite(layer);
    if (isSprite) {
      if (shouldInfer) {
        await inferSpriteComponent(layer);
      }
    } else {
      if (shouldInfer) {
        await inferEmptyComponent(layer);
      }
      if (inferChildren && hasChildren(layer)) {
        const children = resolveExportChildren(layer);
        await inferGameObjects(children, inferChildren, forceInfer);
      }
    }
  } else if (isFigmaText(layer)) {
    if (shouldInfer) {
      await inferLabelComponent(layer);
    }
  }
}

/**
 * Infers empty game object data and stores it on the layer.
 * @param layer - Layer to infer properties from.
 */
async function inferEmptyComponent(layer: BoxLayer) {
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
  await setPluginData(layer, gameObjectData);
}

/**
 * Infers properties for the base game object.
 * @param layer - Layer to infer properties from.
 * @param pluginData - Plugin data already bound to the layer.
 * @returns Inferred base game object data.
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
 * Infers properties for the sprite game object and bounds the inferred data to the layer.
 * @param layer - Layer to infer properties from.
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
  await setPluginData(layer, gameObjectData);
}

/**
 * Infers properties for the sprite game object.
 * @param layer - Layer to infer properties from.
 * @param pluginData - Plugin data already bound to the layer.
 * @returns Inferred sprite game object data.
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
 * Infers properties for the label game object and bounds the inferred data to the layer.
 * @param layer - Layer to infer properties from.
 */
export async function inferLabelComponent(layer: TextNode) {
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
  await setPluginData(layer, gameObjectData);
  inferTextStrokeWeight(layer);
}

/**
 * Infers properties for the label game object.
 * @param layer - Layer to infer properties from.
 * @param pluginData - Plugin data already bound to the layer.
 * @returns Inferred label game object data.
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
 * Infers the game object type based on the layer type.
 * @param layer - Layer to infer game object type from.
 * @returns Inferred game object type.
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
 * @param layer - Layer to infer parent transformations from.
 * @returns Inferred game collection parent transformations.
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
 * @param layer - Layer to infer position from.
 * @param pluginData - Plugin data already bound to the layer.
 * @returns Inferred game object position.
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
 * @param layer - Layer to infer position from.
 * @param pluginData - Plugin data already bound to the layer.
 * @returns Inferred the label game object position.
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
 * @param layer - Layer to infer sprite from.
 * @returns Inferred sprite for the sprite game object.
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
 * Gets a sprite game object's sprite, using its alias if set.
 * @param atlas - Atlas containing the sprite component.
 * @param sprite - Sprite component the layer is an instance of.
 * @returns Sprite.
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
 * @param layer - Slice layer to resolve implied sprite from.
 * @returns Implied sprite for the sprite game object.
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
 * @returns Empty sprite for the sprite game object.
 */
function resolveGameObjectEmptySprite() {
  return {
    image: undefined,
    default_animation: undefined
  };
}
