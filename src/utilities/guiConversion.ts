/**
 * Converts layers into Defold GUI and GUI node properties.
 * @packageDocumentation
 */

import config from "config/config.json";
import { resolveBaseColor, splitColor } from "utilities/color";
import { generateContextData } from "utilities/context";
import { injectGUIDefaults, injectGUINodeDefaults } from "utilities/defaults";
import { getPluginData, resolveFigmaNodeId } from "utilities/figma";
import { inferBackgroundColor, inferClippingVisible, inferColor, inferFigmaPosition, inferFigmaSize, inferFont, inferGUIBoxTexture, inferGUIBoxVisible, inferGUINodeType, inferGUITextSizeMode, inferGUITextVisible, inferLineBreak, inferRotation, inferScale, inferSize, inferSizeMode, inferSlice9, inferText, inferTextBoxSize, inferTextCase, inferTextLeading, inferTextOutline, inferTextPivot, inferTextScale, inferTextShadow, inferTextTracking, resolveGUITextSpriteNodeImpliedSprite } from "utilities/inference";
import { divideVectorByValue, multiplyVectorByValue, readableNumber, readableVector, snapPositionToIntegers, vector4 } from "utilities/math";
import { applyOpacity, resolveBoxLayerOpacity, resolveLayerOpacity } from "utilities/opacity";
import { generateScriptPath, toResourcePath } from "utilities/path";
import { calculateChildPosition, calculateRootPosition } from "utilities/pivot";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { applySlice9SizeMode } from "utilities/slice9";
import { calculateGUITextNodeScale } from "utilities/text";

/**
 * Converts the GUI to a Defold structure.
 * @param rootData - Root plugin data of the GUI.
 * @returns GUI data.
 */
export function convertGUIData(rootData?: WithNull<PluginGUINodeData>): GUIDefoldData {
  const script = resolveGUIScript(rootData);
  const backgroundColor = inferBackgroundColor();
  const defaults = injectGUIDefaults();
  return {
    ...defaults,
    script,
    background_color: backgroundColor,
  };
}

/**
 * Converts the box GUI node to a Defold structure.
 * @param layer - Layer to convert.
 * @param options - Export options.
 * @returns GUI node data.
 */
export async function convertBoxGUINodeData(layer: BoxLayer, options: GUINodeDataExportOptions): Promise<GUINodeData> {
  const context = generateContextData(layer);
  const defaults = injectGUINodeDefaults();
  const data = getPluginData(layer, "defoldGUINode");
  const id = convertGUINodeId(layer, context.ignorePrefixes, options);
  const slice9 = convertGUINodeSlice9(layer, data);
  const type = convertGUINodeType(layer, options, data);
  const guiLayer = convertGUINodeLayer(context, data);
  const pivot = convertGUIBoxNodePivot(data);
  const visuals = await convertGUIBoxNodeVisuals(layer, options, data);
  const sizeMode = await convertGUIBoxNodeSizeMode(layer, data);
  const transformations = convertGUIBoxNodeTransformations(layer, pivot, options, data);
  const parent = convertGUINodeParent(options, data);
  const specialProperties = convertGUINodeSpecialProperties(layer, id, data);
  const nodeData: GUINodeData = {
    ...defaults,
    ...data,
    id,
    type,
    layer: guiLayer,
    ...specialProperties,
    ...parent,
    ...transformations,
    ...visuals,
    slice9,
    pivot,
    size_mode: sizeMode,
  };
  return applySlice9SizeMode(nodeData);
}

/**
 * Converts a rectangle into a box GUI node.
 * @param layer - Rectangle.
 * @param options - Export options.
 * @returns GUI node.
 */
export function convertImpliedBoxGUINodeData(layer: RectangleNode, options: GUINodeDataExportOptions): GUINodeData {
  const context = generateContextData(layer);
  const defaults = injectGUINodeDefaults();
  const data = getPluginData(layer, "defoldGUINode");
  const id = convertGUINodeId(layer, context.ignorePrefixes, options);
  const type = "TYPE_BOX";
  const visuals = convertGUIImpliedBoxNodeVisuals(layer, options);
  const sizeMode = "SIZE_MODE_MANUAL";
  const transformations = convertGUIImpliedBoxNodeTransformations(layer, "PIVOT_CENTER", options, data);
  const { parentId: parent } = options;
  const specialProperties = convertGUINodeSpecialProperties(layer, id, data);
  return {
    ...defaults,
    id,
    type,
    ...specialProperties,
    parent,
    ...transformations,
    ...visuals,
    size_mode: sizeMode,
    exportable_layer: layer,
    exportable_layer_id: resolveFigmaNodeId(layer),
    exportable_layer_name: layer.name,
  };
}

/**
 * Converts the text GUI node to a Defold structure.
 * @param layer - Layer to convert.
 * @param options - Export options.
 * @returns GUI node data.
 */
export function convertTextGUINodeData(layer: TextLayer, options: GUINodeDataExportOptions): GUINodeData {
  const context = generateContextData(layer);
  const defaults = injectGUINodeDefaults();
  const data = getPluginData(layer, "defoldGUINode");
  const id = convertGUINodeId(layer, context.ignorePrefixes, options);
  const type = convertGUINodeType(layer, options, data);
  const guiLayer = convertGUINodeLayer(context, data);
  const pivot = inferTextPivot(layer);
  const visuals = convertGUITextNodeVisuals(layer, options, data);
  const sizeMode = convertGUITextNodeSizeMode(data);
  const transformations = convertGUITextNodeTransformations(layer, pivot, options, data);
  const parent = convertGUINodeParent(options);
  const text = inferText(layer);
  const textParameters = convertGUITextNodeParameters(layer);
  const specialProperties = convertGUINodeSpecialProperties(layer, id, data);
  return {
    ...defaults,
    ...data,
    id,
    type,
    layer: guiLayer,
    text,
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
 * Converts a text exported as a sprite into a box GUI node.
 * @param layer - Text layer.
 * @param options - Export options.
 * @returns GUI node.
 */
export async function convertTextSpriteGUINodeData(layer: TextLayer, options: GUINodeDataExportOptions): Promise<GUINodeData> {
  const context = generateContextData(layer);
  const defaults = injectGUINodeDefaults();
  const data = getPluginData(layer, "defoldGUINode");
  const id = convertGUINodeId(layer, context.ignorePrefixes, options);
  const slice9 = vector4(0);
  const type = "TYPE_BOX";
  const guiLayer = convertGUINodeLayer(context, data);
  const pivot = inferTextPivot(layer);
  const visuals = await convertGUITextSpriteNodeVisuals(layer, options);
  const sizeMode = "SIZE_MODE_MANUAL";
  const transformations = await convertGUITextSpriteNodeTransformations(layer, pivot, options, data);
  const parent = convertGUINodeParent(options, data);
  const specialProperties = convertGUINodeSpecialProperties(layer, id, data);
  return {
    ...defaults,
    ...data,
    id,
    type,
    layer: guiLayer,
    ...specialProperties,
    ...parent,
    ...transformations,
    ...visuals,
    slice9,
    pivot,
    size_mode: sizeMode,
  };
}

/**
 * Gets a GUI node's parent id.
 * @param options - Export options.
 * @param pluginData - GUI node data.
 * @returns GUI node parent data.
 */
function convertGUINodeParent(options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const { collapseTemplates, parentId } = options;
  if (!collapseTemplates && pluginData?.cloneable) {
    return {};
  }
  return parentId ? { parent: parentId } : {};
}

/**
 * Resolves the script path for a GUI component.
 * @param pluginData - Root GUI node data.
 * @returns Script path.
 */
function resolveGUIScript(pluginData?: WithNull<PluginGUINodeData>) {
  if (pluginData?.script) {
    const scriptPath = toResourcePath(pluginData.script_path);
    return generateScriptPath(scriptPath, pluginData.script_name);
  }
  return config.guiDefaultValues.script;
}

/**
 * Gets a GUI node id.
 * @param layer - Layer to convert ID for.
 * @param ignorePrefixes - Whether to ignore prefixes.
 * @param options - Export options.
 * @returns GUI node ID.
 */
function convertGUINodeId(layer: SceneNode, ignorePrefixes: boolean, options: GUINodeDataExportOptions) {
  const { forcedName, namePrefix, variantPrefix } = options;
  const name = forcedName || layer.name;
  if (!ignorePrefixes) {
    return `${namePrefix || ""}${name}${variantPrefix ? `_${variantPrefix.toLowerCase()}` : ""}`;
  }
  return name;
}

/**
 * Gets a GUI node type.
 * @param layer - Layer.
 * @param options - Export options.
 * @param pluginData - GUI node data.
 * @returns Node type.
 */
function convertGUINodeType(layer: ExportableLayer, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>): GUINodeType {
  if (pluginData?.template && (!options.atRoot || !options.asTemplate)) {
    return "TYPE_TEMPLATE";
  }
  if (options.textAsSprites) {
    return "TYPE_BOX";
  }
  return inferGUINodeType(layer);
}

/**
 * Converts a box node's transform.
 * @param layer - Layer to convert transformations for.
 * @param pivot - Pivot point of the layer.
 * @param options - Export options.
 * @param pluginData - GUI node data.
 * @returns Box GUI node transformations.
 */
function convertGUIBoxNodeTransformations(layer: BoxLayer, pivot: Pivot, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const size = convertGUINodeSize(layer, options, pluginData);
  const scale = convertGUINodeScale(layer, options, pluginData);
  const guiNodeTransformations = convertGUINodeTransformations(layer, pivot, options, pluginData);
  return {
    ...guiNodeTransformations,
    size,
    scale,
  };
}

/**
 * Converts a rectangle box node's transform.
 * @param layer - Rectangle.
 * @param pivot - Pivot.
 * @param options - Export options.
 * @param pluginData - GUI node data.
 * @returns Transform properties.
 */
function convertGUIImpliedBoxNodeTransformations(layer: RectangleNode, pivot: Pivot, options: GUINodeDataExportOptions, pluginData: WithNull<PluginGUINodeData>) {
  const size = convertGUINodeSize(layer, options, pluginData);
  const scale = convertGUINodeScale(layer, options, pluginData);
  const position = convertGUINodePosition(layer, pivot, options, pluginData);
  const figmaPosition = inferFigmaPosition(layer);
  const figmaSize = inferFigmaSize(layer);
  const rotation = inferRotation(layer, options.parentTransform);
  return {
    size,
    scale,
    position,
    rotation,
    figma_position: figmaPosition,
    figma_size: figmaSize,
  };
}

/**
 * Converts a text node's transform.
 * @param layer - Layer to convert transformations for.
 * @param pivot - Pivot point of the layer.
 * @param options - Export options.
 * @param pluginData - GUI node plugin data.
 * @returns Text GUI node transformations.
 */
function convertGUITextNodeTransformations(layer: TextLayer, pivot: Pivot, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const scale = convertGUITextNodeScale(layer, options);
  const size = convertGUITextNodeSize(layer, options);
  const guiNodeTransformations = convertGUINodeTransformations(layer, pivot, options, pluginData);
  return {
    ...guiNodeTransformations,
    size,
    scale,
  };
}

/**
 * Converts a GUI node's transform.
 * @param layer - Layer to convert base transformations for.
 * @param pivot - Pivot point of the layer.
 * @param options - Export options.
 * @param pluginData - GUI node plugin data.
 * @returns GUI node base transformations.
 */
function convertGUINodeTransformations(layer: ExportableLayer, pivot: Pivot, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const figmaPosition = inferFigmaPosition(layer);
  const figmaSize = inferFigmaSize(layer);
  const position = convertGUINodePosition(layer, pivot, options, pluginData);
  const rotation = inferRotation(layer, options.parentTransform);
  return {
    position,
    rotation,
    figma_position: figmaPosition,
    figma_size: figmaSize,
  };
}

/**
 * Converts a text sprite node's transform.
 * @param layer - Text layer.
 * @param pivot - Pivot.
 * @param options - Export options.
 * @param pluginData - GUI node data.
 * @returns Transform properties.
 */
async function convertGUITextSpriteNodeTransformations(layer: TextLayer, pivot: Pivot, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const size = convertGUINodeSize(layer, options, pluginData);
  const scale = convertGUINodeScale(layer, options, pluginData);
  const figmaPosition = inferFigmaPosition(layer);
  const figmaSize = inferFigmaSize(layer);
  const position = convertGUINodePosition(layer, pivot, options, pluginData);
  const rotation = inferRotation(layer, options.parentTransform);
  return {
    position,
    size,
    scale,
    rotation,
    figma_position: figmaPosition,
    figma_size: figmaSize,
  };
}

/**
 * Converts the box GUI node pivot point to Defold data.
 * @param pluginData - GUI node plugin data.
 * @returns Box GUI node pivot point.
 */
function convertGUIBoxNodePivot(pluginData?: WithNull<PluginGUINodeData>) {
  const pivot = pluginData?.pivot;
  if (pivot) {
    return pivot;
  }
  return config.guiNodeDefaultValues.pivot;
}

/**
 * Converts a GUI node's position.
 * @param layer - Layer to convert position for.
 * @param pivot - Pivot point of the layer.
 * @param options - Export options.
 * @param pluginData - GUI node plugin data.
 * @returns GUI node position.
 */
function convertGUINodePosition(layer: SceneNode, pivot: Pivot, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const position = options.atRoot ? calculateRootPosition(layer, pivot, options, pluginData) : calculateChildPosition(layer, pivot, options, pluginData);
  const snappedPosition = snapPositionToIntegers(position);
  const readablePosition = readableVector(snappedPosition);
  return readablePosition;
}

/**
 * Converts the GUI node scale to Defold data.
 * @param layer - Layer to convert scale for.
 * @param options - Export options.
 * @param pluginData - GUI node plugin data.
 * @returns GUI node scale.
 */
function convertGUINodeScale(layer: SceneNode, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const layerScale = inferScale(layer, options.parentTransform);
  const layerScaleFactor = pluginData?.scale_factor || config.guiNodeDefaultSpecialValues.scale_factor;
  const scale = multiplyVectorByValue(layerScale, layerScaleFactor);
  return vector4(readableNumber(scale.x), readableNumber(scale.y), 1, 1);
}

/**
 * Converts the text GUI node scale to Defold data.
 * @param layer - Layer to convert scale for.
 * @param options - Export options.
 * @returns Text GUI node scale.
 */
function convertGUITextNodeScale(layer: TextNode, options: GUINodeDataExportOptions): Vector4 {
  const layerScale = inferTextScale(layer, options.parentTransform);
  return calculateGUITextNodeScale(layerScale, options.parentScaleFactor);
}

/**
 * Converts a layer's size, divided by the scale factor.
 * @param layer - Layer.
 * @param options - Export options.
 * @param pluginData - GUI node data.
 * @returns Size.
 */
function convertGUINodeSize(layer: SceneNode, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const { parentScaleFactor } = options;
  const layerSize = inferSize(layer);
  const layerScaleFactor = pluginData?.scale_factor || config.guiNodeDefaultSpecialValues.scale_factor;
  const scaleFactor = parentScaleFactor * layerScaleFactor;
  const size = divideVectorByValue(layerSize, scaleFactor);
  return readableVector(size);
}

/**
 * Converts the text GUI node size to Defold data.
 * @param layer - Layer to convert size for.
 * @param options - Export options.
 * @returns Text GUI node size.
 */
function convertGUITextNodeSize(layer: TextNode, options: GUINodeDataExportOptions): Vector4 {
  const layerScale = inferTextScale(layer, options.parentTransform);
  const size = inferTextBoxSize(layer, layerScale);
  return readableVector(size);
}

/**
 * Gets a box node's size mode.
 * @param layer - Layer.
 * @param pluginData - GUI node data.
 * @returns Size mode.
 */
async function convertGUIBoxNodeSizeMode(layer: BoxLayer, pluginData?: WithNull<PluginGUINodeData>): Promise<SizeMode> {
  if (pluginData?.size_mode && Object.values(config.sizeModes).includes(pluginData.size_mode)) {
    return pluginData.size_mode;
  }
  return await inferSizeMode(layer);
}

/**
 * Converts the text GUI node size mode to Defold data.
 * @param pluginData - GUI node plugin data.
 * @returns Size mode.
 */
function convertGUITextNodeSizeMode(pluginData?: WithNull<PluginGUINodeData>) {
  if (pluginData?.size_mode && Object.values(config.sizeModes).includes(pluginData.size_mode)) {
    return pluginData.size_mode;
  }
  return inferGUITextSizeMode();
}

/**
 * Converts the GUI node slice 9 borders to Defold data.
 * @param layer - Layer to convert slice 9 for.
 * @param pluginData - GUI node plugin data.
 * @returns Slice 9 borders.
 */
function convertGUINodeSlice9(layer: BoxLayer, pluginData?: WithNull<PluginGUINodeData>) {
  const slice9 = inferSlice9(layer, pluginData);
  return readableVector(slice9);
}

/**
 * Resolves the opacity of a box GUI node. The root of a template file gets none of its own: the node that places the template has it.
 * @param layer - Box layer.
 * @param options - Export options.
 * @param pluginData - GUI node plugin data.
 * @returns Opacity.
 */
async function resolveGUIBoxNodeOpacity(layer: BoxLayer, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>): Promise<number> {
  const { atRoot, asTemplate, inheritedOpacity = 1 } = options;
  const isTemplateRoot = !!pluginData?.template && atRoot && !!asTemplate;
  const opacity = isTemplateRoot ? 1 : await resolveBoxLayerOpacity(layer);
  return opacity * inheritedOpacity;
}

/**
 * Converts the box GUI node visuals to Defold data.
 * @param layer - Layer to convert visuals for.
 * @param options - Export options.
 * @param pluginData - GUI node plugin data.
 * @returns Visuals.
 */
async function convertGUIBoxNodeVisuals(layer: BoxLayer, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const opacity = await resolveGUIBoxNodeOpacity(layer, options, pluginData);
  const fillColor = inferColor(layer);
  const color = applyOpacity(fillColor, opacity);
  const { colorHue, colorAlpha } = splitColor(color);
  const { textureName, textureSize } = await inferGUIBoxTexture(layer);
  const visible = convertGUIBoxNodeVisible(layer, textureName, pluginData);
  const clippingVisible = inferClippingVisible(layer);
  return {
    visible,
    color: colorHue,
    alpha: colorAlpha,
    fill_alpha: readableNumber(fillColor.w),
    layer_opacity: readableNumber(opacity),
    texture: textureName,
    texture_size: textureSize,
    clipping_visible: clippingVisible,
  };
}

/**
 * Converts a rectangle's fill into box node visuals.
 * @param layer - Rectangle.
 * @param options - Export options.
 * @returns Visual properties.
 */
function convertGUIImpliedBoxNodeVisuals(layer: RectangleNode, options: GUINodeDataExportOptions) {
  const { inheritedOpacity = 1 } = options;
  const opacity = resolveLayerOpacity(layer) * inheritedOpacity;
  const fillColor = inferColor(layer);
  const color = applyOpacity(fillColor, opacity);
  const { colorHue, colorAlpha } = splitColor(color);
  const visible = true;
  const clippingVisible = true;
  return {
    visible,
    color: colorHue,
    alpha: colorAlpha,
    clipping_visible: clippingVisible,
  };
}

/**
 * Converts the text GUI node visuals to Defold data.
 * @param layer - Layer to convert visuals for.
 * @param options - Export options.
 * @param pluginData - GUI node plugin data.
 * @returns Visuals.
 */
function convertGUITextNodeVisuals(layer: TextLayer, options: GUINodeDataExportOptions, pluginData?: WithNull<PluginGUINodeData>) {
  const { inheritedOpacity = 1 } = options;
  const opacity = resolveLayerOpacity(layer) * inheritedOpacity;
  const fillColor = inferColor(layer);
  const color = applyOpacity(fillColor, opacity);
  const { colorHue, colorAlpha } = splitColor(color);
  const visible = convertGUITextNodeVisible(layer, pluginData);
  const font = convertGUITextNodeFont(layer, pluginData);
  const outline = inferTextOutline(layer);
  const { colorHue: outlineHue, colorAlpha: outlineAlpha } = splitColor(outline);
  const shadow = inferTextShadow(layer);
  const { colorHue: shadowHue, colorAlpha: shadowAlpha } = splitColor(shadow);
  return {
    visible,
    color: colorHue,
    alpha: colorAlpha,
    outline: outlineHue,
    outline_alpha: outlineAlpha,
    shadow: shadowHue,
    shadow_alpha: shadowAlpha,
    font
  };
}

/**
 * Converts a text sprite's visuals, including its texture. The text's own opacity is already in the image.
 * @param layer - Text layer.
 * @param options - Export options.
 * @returns Visual properties.
 */
async function convertGUITextSpriteNodeVisuals(layer: TextLayer, options: GUINodeDataExportOptions) {
  const { inheritedOpacity = 1 } = options;
  const baseColor = resolveBaseColor();
  const color = applyOpacity(baseColor, inheritedOpacity);
  const { colorHue, colorAlpha } = splitColor(color);
  const { textureName, textureSize } = await resolveGUITextSpriteNodeImpliedSprite(layer);
  const visible = true;
  const clippingVisible = false;
  return {
    visible,
    color: colorHue,
    alpha: colorAlpha,
    texture: textureName,
    texture_size: textureSize,
    clipping_visible: clippingVisible,
  };
}

/**
 * Converts the box GUI node visibility to Defold data.
 * @param layer - Layer to convert visibility for.
 * @param texture - Box GUI node texture.
 * @param pluginData - GUI node plugin data.
 * @returns Visibility.
 */
function convertGUIBoxNodeVisible(layer: BoxLayer, texture?: string, pluginData?: WithNull<PluginGUINodeData>) {
  if (pluginData?.visible !== undefined) {
    return pluginData.visible;
  }
  return inferGUIBoxVisible(layer, texture);
}

/**
 * Converts the text GUI node visibility to Defold data.
 * @param layer - Layer to convert visibility for.
 * @param pluginData - GUI node plugin data.
 * @returns Visibility.
 */
function convertGUITextNodeVisible(layer: TextLayer, pluginData?: WithNull<PluginGUINodeData>) {
  if (pluginData?.visible !== undefined) {
    return pluginData.visible;
  }
  return inferGUITextVisible();
}

/**
 * Converts the GUI node layer to Defold data.
 * @param context - Context data to convert the layer names from.
 * @param pluginData - GUI node plugin data.
 * @returns Layer name.
 */
function convertGUINodeLayer(context: PluginContextData, pluginData?: WithNull<PluginGUINodeData>) {
  if (pluginData?.layer) {
    if (pluginData.layer.toUpperCase() === "DEFAULT") {
      return "";
    }
    const layerData = context.layers.find(guiLayer => guiLayer.id === pluginData.layer);
    if (layerData) {
      return layerData.name;
    }
  }
  return "";
}

/**
 * Converts the GUI node font to Defold data.
 * @param layer - Layer to convert font for.
 * @param pluginData - GUI node plugin data.
 * @returns Font.
 */
export function convertGUITextNodeFont(layer: TextLayer, pluginData?: WithNull<PluginGUINodeData>) {
  if (pluginData?.font) {
    const fontData = PROJECT_CONFIG.fontFamilies.find(fontFamily => fontFamily.id === pluginData.font);
    if (fontData) {
      return fontData.name;
    }
  }
  const inferredFont = inferFont(layer);
  if (inferredFont) {
    const inferredFontData = PROJECT_CONFIG.fontFamilies.find(fontFamily => fontFamily.id === inferredFont);
    if (inferredFontData) {
      return inferredFontData.name;
    }
  }
  return "";
}

/**
 * Converts the GUI node text properties to Defold data.
 * @param layer - Layer to convert text properties for.
 * @returns Text properties.
 */
function convertGUITextNodeParameters(layer: TextLayer) {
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
 * Converts the GUI node special properties to Defold data.
 * @param layer - Layer to convert special properties for.
 * @param id - ID of the layer.
 * @param pluginData - GUI node plugin data.
 * @returns Special properties.
 */
function convertGUINodeSpecialProperties(layer: ExportableLayer | RectangleNode, id: string, pluginData?: WithNull<PluginGUINodeData>) {
  return {
    screen: !!pluginData?.screen,
    skip: !!pluginData?.skip,
    cloneable: !!pluginData?.cloneable,
    fixed: !!pluginData?.fixed,
    path: pluginData?.path || config.guiNodeDefaultSpecialValues.path,
    template: !!pluginData?.template,
    template_path: pluginData?.template ? pluginData.template_path ?? "" : config.guiNodeDefaultSpecialValues.template_path,
    template_name: pluginData?.template && pluginData?.template_name ? pluginData.template_name : id,
    script: !!pluginData?.script || false,
    script_path: pluginData?.script && pluginData?.script_path ? pluginData.script_path : config.guiNodeDefaultSpecialValues.script_path,
    script_name: pluginData?.script && pluginData?.script_name ? pluginData.script_name : id,
    wrapper: !!pluginData?.wrapper,
    wrapper_padding: pluginData?.wrapper_padding || vector4(0),
    exclude: !!pluginData?.exclude,
    inferred: !!pluginData?.inferred,
    figma_node_id: resolveFigmaNodeId(layer),
    figma_node_type: layer.type,
    exportable_layer: layer,
    exportable_layer_id: resolveFigmaNodeId(layer),
    exportable_layer_name: layer.name,
    export_variants: pluginData?.export_variants || "",
  };
}
