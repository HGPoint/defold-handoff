/**
 * Figma layer checks, properties and plugin data storage.
 * @packageDocumentation
 */

import config from "config/config.json";
import { LEGACY_MULTIPLY_BLEND_MODE } from "config/constants";
import { convertPaintToRGBA, isNonWhiteRGBColor, resolveBaseFill, resolveBaseTextOutline } from "utilities/color";
import { syncComponentGUINodeDataToInstances, trySyncGUINodeOverrides } from "utilities/guiOverrides";
import { absFloor, vector4 } from "utilities/math";
import { compareNames } from "utilities/nameComparison";
import { calculatePivotPreservingShift, mapCanvasSpacesToLocalSides } from "utilities/transform";
import { isSlice9PlaceholderLayer } from "utilities/slice9";

/**
 * Main component lookups of the export in progress, by instance id; null when no export runs. Lookups cross into Figma and can load pages, so each instance is looked up once per export.
 */
let mainComponentCache: WithNull<Map<string, Promise<WithNull<ComponentNode>>>> = null;

/**
 * Number of exports using the main component cache; exports can run inside one another.
 */
let mainComponentCacheUserCount = 0;

/**
 * Resolves the Figma node id of the node.
 * @param node - Figma node.
 * @returns Figma node id.
 */
export function resolveFigmaNodeId(node: BaseNode): FigmaNodeId {
  const figmaNodeId = node.id as FigmaNodeId;
  return figmaNodeId;
}

/**
 * Brands an untyped string as a Figma node id.
 * @param id - String holding a Figma node id.
 * @returns Figma node id.
 */
export function toFigmaNodeId(id: string): FigmaNodeId {
  const figmaNodeId = id as FigmaNodeId;
  return figmaNodeId;
}

/**
 * Checks whether the layer is a scene node.
 * @param layer - Layer to check.
 * @returns Whether the layer is a scene node.
 */
export function isFigmaSceneNode(layer: BaseNode): layer is SceneNode {
  return (
    isFigmaComponent(layer) ||
    isFigmaComponentSet(layer) ||
    isFigmaComponentInstance(layer) ||
    isFigmaFrame(layer) ||
    isFigmaText(layer) ||
    isFigmaSection(layer)
  );
}

/**
 * Checks whether the layer is the document.
 * @param layer - Layer to check.
 * @returns Whether the layer is the document.
 */
export function isFigmaDocument(layer: BaseNode): layer is DocumentNode {
  return layer.type === "DOCUMENT";
}

/**
 * Checks whether the layer is a page.
 * @param layer - Layer to check.
 * @returns Whether the layer is a Figma page.
 */
export function isFigmaPage(layer: BaseNode): layer is PageNode {
  return layer.type === "PAGE";
}

/**
 * Checks whether the layer is a group.
 * @param layer - Layer to check.
 * @returns Whether the layer is a group.
 */
export function isFigmaGroup(layer: BaseNode): layer is GroupNode {
  return layer.type === "GROUP";
}

/**
 * Checks whether the layer is a section.
 * @param layer - Layer to check.
 * @returns Whether the layer is a section.
 */
export function isFigmaSection(layer: BaseNode): layer is SectionNode {
  return layer.type === "SECTION";
}

/**
 * Checks whether the layer is a box node.
 * @param layer - Layer to check.
 * @returns Whether the layer is a box node.
 */
export function isFigmaBox(layer: BaseNode): layer is BoxLayer {
  return isFigmaFrame(layer) || isFigmaComponentInstance(layer) || isFigmaComponent(layer);
}

/**
 * Checks whether the layer is a slot of a component or an instance.
 * @param layer - Layer to check.
 * @returns Whether the layer is a slot.
 */
export function isFigmaSlot(layer: BaseNode): layer is SlotLayer {
  return layer.type === "SLOT";
}

/**
 * Checks whether the layer never becomes a node and exports its content in its place.
 * @param layer - Layer to check.
 * @returns Whether the layer is a group or a slot.
 */
export function isPassThroughLayer(layer: BaseNode): layer is GroupNode | SlotLayer {
  return isFigmaGroup(layer) || isFigmaSlot(layer);
}

/**
 * Checks whether the layer only masks its siblings.
 * @param layer - Layer to check.
 * @returns Whether the layer is a mask.
 */
function isMaskLayer(layer: SceneNode): boolean {
  return "isMask" in layer && layer.isMask;
}

/**
 * Replaces groups and slots with their content.
 * @param layers - Layers to resolve.
 * @returns Layers with groups and slots replaced by their (recursively resolved) children.
 */
export function flattenPassThroughLayers(layers: readonly SceneNode[]): SceneNode[] {
  return layers.flatMap(resolvePassThroughContent);
}

/**
 * Resolves the layer into the layers that take its place on export. A group's mask is left out: it draws nothing itself.
 * @param layer - Layer to resolve.
 * @returns Resolved children for groups and slots, otherwise the layer itself.
 */
function resolvePassThroughContent(layer: SceneNode): SceneNode[] {
  if (isFigmaGroup(layer)) {
    const shownChildren = layer.children.filter(child => !isMaskLayer(child));
    return flattenPassThroughLayers(shownChildren);
  }
  if (isFigmaSlot(layer)) {
    return flattenPassThroughLayers(layer.children);
  }
  return [layer];
}

/**
 * Resolves the children of the box layer for export, with groups and slots replaced by their content.
 * @param layer - Box layer to resolve children for.
 * @returns Exportable children of the layer.
 */
export function resolveExportChildren(layer: BoxLayer): SceneNode[] {
  return flattenPassThroughLayers(layer.children);
}

/**
 * Checks whether the layer is a component.
 * @param layer - Layer to check.
 * @returns Whether the layer is a component.
 */
export function isFigmaComponent(layer: BaseNode): layer is ComponentNode {
  return layer.type === "COMPONENT";
}

/**
 * Checks whether the layer is a component set.
 * @param layer - Layer to check.
 * @returns Whether the layer is a component set.
 */
export function isFigmaComponentSet(layer: BaseNode): layer is ComponentSetNode {
  return layer.type === "COMPONENT_SET";
}

/**
 * Checks whether the layer is a component instance.
 * @param layer - Layer to check.
 * @returns Whether the layer is a component instance.
 */
export function isFigmaComponentInstance(layer: BaseNode): layer is InstanceNode {
  return layer.type === "INSTANCE";
}

/**
 * Checks whether the layer is a frame.
 * @param layer - Layer to check.
 * @returns Whether the layer is a frame.
 */
export function isFigmaFrame(layer: BaseNode): layer is FrameNode {
  return layer.type === "FRAME";
}

/**
 * Checks whether the layer is a text layer.
 * @param layer - Layer to check.
 * @returns Whether the layer is a text layer.
 */
export function isFigmaText(layer: BaseNode): layer is TextNode {
  return layer.type === "TEXT";
}

/**
 * Checks whether the layer is a rectangle.
 * @param layer - Layer to check.
 * @returns Whether the layer is a rectangle.
 */
export function isFigmaRectangle(layer: BaseNode): layer is RectangleNode {
  return layer.type === "RECTANGLE";
}

/**
 * Checks whether the layer is a slice.
 * @param layer - Layer to check.
 * @returns Whether the layer is a slice.
 */
export function isFigmaSlice(layer: BaseNode): layer is SliceNode {
  return layer.type === "SLICE";
}

/**
 * Checks whether a node type is a component.
 * @param figmaNodeType - Node type.
 * @returns Whether it is a component.
 */
export function isFigmaComponentType(figmaNodeType: NodeType) {
  return figmaNodeType === "COMPONENT";
}

/**
 * Checks whether a node type is an instance.
 * @param figmaNodeType - Node type.
 * @returns Whether it is an instance.
 */
export function isFigmaComponentInstanceType(figmaNodeType: NodeType) {
  return figmaNodeType === "INSTANCE";
}

/**
 * Checks whether a node type is a frame.
 * @param figmaNodeType - Node type.
 * @returns Whether it is a frame.
 */
export function isFigmaFrameType(figmaNodeType: NodeType) {
  return figmaNodeType === "FRAME";
}

/**
 * Checks whether a node type is a section.
 * @param figmaNodeType - Node type.
 * @returns Whether it is a section.
 */
export function isFigmaSectionType(figmaNodeType: NodeType) {
  return figmaNodeType === "SECTION";
}

/**
 * Checks whether the Figma scene node has been removed.
 * @param layer - Figma scene node to check.
 * @returns Whether the Figma scene node has been removed.
 */
export function isFigmaRemoved(layer: SceneNode | RemovedNode): layer is RemovedNode {
  return layer.removed;
}

/**
 * Checks whether the layer can have data bound to it.
 * @param layer - Layer to check.
 * @returns Whether the layer can have data bound to it.
 */
export function isLayerData(layer: BaseNode): layer is DataLayer {
  return isLayerNode(layer) || isFigmaComponentSet(layer) || isFigmaSection(layer) || isFigmaDocument(layer);
}

/**
 * Checks whether the layer is exportable.
 * @param layer - Layer to check.
 * @returns Whether the layer is exportable.
 */
export function isLayerExportable(layer: BaseNode): layer is ExportableLayer {
  return isLayerNode(layer) || isFigmaSlice(layer) || isFigmaRectangle(layer);
}

/**
 * Checks whether a layer can supply export context.
 * @param layer - Layer to check.
 * @returns Whether it is a context layer.
 */
export function isLayerContext(layer: BaseNode): layer is ContextLayer {
  return isLayerExportable(layer) || isFigmaComponentSet(layer);
}

/**
 * Checks whether the layer is a node layer.
 * @param layer - Layer to check.
 * @returns Whether the layer is a node layer.
 */
export function isLayerNode(layer: BaseNode): layer is Exclude<ExportableLayer, SliceLayer> {
  return isFigmaBox(layer) || isFigmaText(layer) || isFigmaRectangle(layer);
}

/**
 * Checks whether the layer is a GUI node.
 * @param layer - Layer to check.
 * @returns Whether the layer is a GUI node.
 */
export function isLayerGUINode(layer: BaseNode) {
  return hasPluginData(layer, "defoldGUINode");
}

/**
 * Checks whether the layer is a game object.
 * @param layer - Layer to check.
 * @returns Whether the layer is a game object.
 */
export function isLayerGameObject(layer: BaseNode) {
  return hasPluginData(layer, "defoldGameObject");
}

/**
 * Checks whether the layer is a context section.
 * @param layer - Layer to check.
 * @returns Whether the layer is a context section.
 */
export function isLayerContextSection(layer: BaseNode): layer is SectionNode {
  return isFigmaSection(layer) && hasPluginData(layer, "defoldSection");
}

/**
 * Checks whether the layer is an atlas.
 * @param layer - Layer to check.
 * @returns Whether the layer is an atlas.
 */
export function isLayerAtlas(layer: BaseNode): layer is ComponentSetNode {
  return isFigmaComponentSet(layer) && hasPluginData(layer, "defoldAtlas");
}

/**
 * Checks whether the layer is a sprite.
 * @param layer - Layer to check.
 * @returns Whether the layer is a sprite.
 */
export function isLayerAtlasSprite(layer: BaseNode): boolean {
  const { parent } = layer;
  return !!parent && isLayerAtlas(parent);
}

/**
 * Checks whether the layer is a sprite.
 * @param layer - Layer to check.
 * @returns Whether the layer is a sprite.
 */
export async function isLayerSprite(layer: BaseNode): Promise<boolean> {
  if (isFigmaComponentInstance(layer)) {
    const mainComponent = await findMainFigmaComponent(layer);
    if (mainComponent) {
      const { parent } = mainComponent;
      return !!parent && isLayerAtlas(parent);
    }
  }
  return false;
}

/**
 * Checks whether the layer is a sprite holder.
 * @param layer - Layer to check.
 * @returns Whether the layer is a sprite holder.
 */
export async function isLayerSpriteHolder(layer: BaseNode): Promise<boolean> {
  if (isFigmaComponentInstance(layer)) {
    if (layer.children.length === 1) {
      const [child] = layer.children;
      if (!isSlice9PlaceholderLayer(child)) {
        const sameSize = layer.width === child.width && layer.height == child.height;
        return sameSize && await isLayerSprite(child);
      }
      return await isLayerSprite(child);
    }
  }
  return false;
}

/**
 * Checks whether an ancestor is still part of the scene, so a walk up the tree goes on.
 * @param layer - Ancestor to check.
 * @returns Whether it is a scene node, a group or a slot.
 */
function isSceneAncestor(layer: BaseNode): layer is SceneNode {
  return isFigmaSceneNode(layer) || isPassThroughLayer(layer);
}

/**
 * Checks whether a layer and all its ancestors are visible.
 * @param layer - Layer to check.
 * @returns Whether it is visible.
 */
export function isVisible(layer: SceneNode): boolean {
  let currentLayer: WithNull<BaseNode> = layer;
  do {
    if (!currentLayer.visible) {
      return false;
    }
    currentLayer = currentLayer.parent || null;
  }
  while (currentLayer && isSceneAncestor(currentLayer));
  return true;
}

/**
 * Checks whether the layer has a parent.
 * @param layer - Layer to check.
 * @returns Whether the layer has a parent.
 */
export function hasParent(layer: BaseNode): layer is SceneNode & { parent: SceneNode } {
  const { parent } = layer;
  return !!parent && isFigmaSceneNode(parent);
}

/**
 * Checks whether the layer has children.
 * @param layer - Layer to check.
 * @returns Whether the layer has children.
 */
export function hasChildren(layer: BoxLayer): boolean {
  return !!layer.children?.length;
}

/**
 * Checks whether a layer has render bounds.
 * @param layer - Layer to check.
 * @returns Whether it has render bounds.
 */
export function hasAbsoluteRenderBounds(layer: ExportableLayer): layer is ExportableLayer & { absoluteRenderBounds: Rect } {
  return !!layer.absoluteRenderBounds;
}

/**
 * Checks whether a layer has a bounding box.
 * @param layer - Layer to check.
 * @returns Whether it has a bounding box.
 */
export function hasAbsoluteBoundingBox(layer: ExportableLayer): layer is ExportableLayer & { absoluteBoundingBox: Rect } {
  return !!layer.absoluteBoundingBox;
}

/**
 * Checks whether there are solid fills among the fills of a layer.
 * @param fills - Fills to check.
 * @returns Whether there are solid fills among the fills.
 */
export function hasSolidVisibleFills(fills: readonly Paint[] | typeof figma.mixed) {
  return typeof fills === "object" && !!fills.length && fills.some(isVisibleSolidFill);
}

/**
 * Checks whether the fill is a visible solid fill.
 * @param fill - Fill to check.
 * @returns Whether the fill is a visible solid fill.
 */
function isVisibleSolidFill(fill: Paint): fill is SolidPaint {
  return !!fill.visible && fill.type === "SOLID";
}

/**
 * Checks whether there are solid non-white fills among the fills of a layer.
 * @param fills - Fills to check.
 * @returns Whether there are solid non-white fills among the fills.
 */
export function hasSolidNonWhiteFills(fills: readonly Paint[] | typeof figma.mixed) {
  return typeof fills === "object" && !!fills.length && fills.some(isVisibleSolidNonWhiteFill);
}

/**
 * Checks whether the fill is a visible solid non-white fill.
 * @param fill - Fill to check.
 * @returns Whether the fill is a visible solid non-white fill.
 */
function isVisibleSolidNonWhiteFill(fill: Paint): fill is SolidPaint {
  return isVisibleSolidFill(fill) && isNonWhiteRGBColor(fill.color);
}

/**
 * Checks whether text is right-aligned.
 * @param layer - Text layer.
 * @returns Whether it is right-aligned.
 */
function isTextAlignedRight(layer: TextNode) {
  return layer.textAlignHorizontal === "RIGHT";
}

/**
 * Checks whether text is left-aligned.
 * @param layer - Text layer.
 * @returns Whether it is left-aligned.
 */
function isTextAlignedLeft(layer: TextNode) {
  return layer.textAlignHorizontal === "LEFT";
}

/**
 * Checks whether text is top-aligned.
 * @param layer - Text layer.
 * @returns Whether it is top-aligned.
 */
function isTextAlignedTop(layer: TextNode) {
  return layer.textAlignVertical === "TOP";
}

/**
 * Checks whether text is bottom-aligned.
 * @param layer - Text layer.
 * @returns Whether it is bottom-aligned.
 */
function isTextAlignedBottom(layer: TextNode) {
  return layer.textAlignVertical === "BOTTOM";
}

/**
 * Resolves the fill color.
 * @param fills - Fills to resolve the color from.
 * @returns Fill color.
 */
export function resolveFillColor(fills: readonly Paint[] | typeof figma.mixed) {
  if (Array.isArray(fills)) {
    const fill: SolidPaint | undefined = fills.find(isSolidPaint);
    if (fill) {
      return convertPaintToRGBA(fill);
    }
  }
  return resolveBaseFill();
}

/**
 * Resolves the outline color.
 * @param strokes - Strokes to resolve the color from.
 * @returns Outline color.
 */
export function resolveTextOutlineColor(strokes: readonly Paint[]) {
  const stroke: SolidPaint | undefined = strokes.find(isSolidPaint);
  if (stroke) {
    return convertPaintToRGBA(stroke);
  }
  return resolveBaseTextOutline();
}

/**
 * Resolves the shadow color.
 * @param effect - Drop shadow effect to resolve the shadow color from.
 * @returns Shadow color.
 */
export function resolveTextShadowColor(effect: DropShadowEffect) {
  const { color: { r, g, b, a } } = effect;
  return vector4(r, g, b, a);
}

/**
 * Gets a text layer's font size, using the first character for mixed sizes.
 * @param layer - Text layer.
 * @returns Font size.
 */
export function resolveFontSize(layer: TextNode) {
  const { fontSize } = layer;
  if (typeof fontSize === "number") {
    return fontSize;
  }
  const firstCharacterFontSize = layer.getRangeFontSize(0, 1);
  if (typeof firstCharacterFontSize === "number") {
    return firstCharacterFontSize;
  }
  return 12;
}

/**
 * Checks whether there are solid strokes among the strokes of a layer.
 * @param strokes - Strokes to check.
 * @returns Whether there are solid strokes among the strokes.
 */
export function hasSolidStrokes(strokes: readonly Paint[] | typeof figma.mixed) {
  return typeof strokes == "object" && !!strokes.length && strokes.some(isSolidStroke);
}

/**
 * Checks whether the stroke is a solid stroke.
 * @param stroke - Stroke to check.
 * @returns Whether the stroke is a solid stroke.
 */
function isSolidStroke(stroke: Paint): stroke is SolidPaint {
  return stroke.type === "SOLID";
}

/**
 * Checks whether the paint is a solid color.
 * @param paint - Paint to check.
 * @returns Whether the paint is a solid color.
 */
export function isSolidPaint(paint: Paint): paint is SolidPaint {
  return paint.type === "SOLID";
}

/**
 * Checks whether the effect is a drop shadow effect.
 * @param effect - Effect to check.
 * @returns Whether the effect is a drop shadow effect.
 */
export function isShadowEffect(effect: Effect): effect is DropShadowEffect {
  return effect.type === "DROP_SHADOW";
}

/**
 * Checks whether the font name is provided.
 * @param fontName - Font name to check.
 * @returns Whether the font name is provided.
 */
export function hasFont(fontName: FontName | typeof figma.mixed): fontName is FontName {
  return typeof fontName === "object" && !!fontName.family;
}

/**
 * Gets the sprite format from export settings.
 * @param settings - Export settings.
 * @returns Sprite format; PNG by default.
 */
export function resolveExportFormat(settings: readonly ExportSettings[]): SpriteFormat {
  if (!settings || !settings.length) {
    return "PNG";
  }
  const { format } = settings[0];
  if (format === "JPG") {
    return "JPG";
  } else if (format === "SVG") {
    return "SVG";
  }
  return "PNG";
}

/**
 * Checks whether a change scaled the layer.
 * @param change - Property change.
 * @returns Whether it was scaled.
 */
export function hasScalePropertyChanged(change: PropertyChange) {
  if (change.properties.length == 6) {
    const scaleProperties: NodeChangeProperty[] = ["strokeWeight", "width", "height", "relativeTransform", "x", "y"];
    return scaleProperties.every(property => change.properties.includes(property));
  }
  return false;
}

/**
 * Checks whether the property has changed.
 * @param change - Property change to check.
 * @param property - Property to check.
 * @returns Whether the property has changed.
 */
function hasPropertyChanged(change: PropertyChange, property: NodeChangeProperty) {
  return change.properties.some(changeProperty => changeProperty === property);
}

/**
 * Checks whether the variant (or another component property) of an instance has changed.
 * @param change - Property change to check.
 * @returns Whether the component properties have changed.
 */
export function hasVariantPropertyChanged(change: PropertyChange) {
  return hasPropertyChanged(change, "componentProperties");
}

/**
 * Checks whether the name property has changed.
 * @param change - Property change to check.
 * @returns Whether the name property has changed.
 */
export function hasNamePropertyChanged(change: PropertyChange) {
  return hasPropertyChanged(change, "name");
}

/**
 * Checks whether width or height properties have changed.
 * @param change - Property change to check.
 * @returns Whether width or height properties have changed.
 */
export function hasSizePropertyChanged(change: PropertyChange) {
  return hasPropertyChanged(change, "width") || hasPropertyChanged(change, "height");
}

/**
 * Checks whether the document change is a property change.
 * @param change - Document change to check.
 * @returns Whether the document change is a property change.
 */
export function isDocumentPropertyChange(change: DocumentChange): change is PropertyChange {
  return change.type === "PROPERTY_CHANGE";
}

/**
 * Checks whether the document change is a delete change.
 * @param change - Document change to check.
 * @returns Whether the document change is a delete change.
 */
export function isDocumentDeleteChange(change: DocumentChange): change is DeleteChange {
  return change.type === "DELETE";
}

/**
 * Checks whether a document change is a create change.
 * @param change - Document change.
 * @returns Whether it is a create change.
 */
export function isDocumentCreateChange(change: DocumentChange): change is CreateChange {
  return change.type === "CREATE";
}

/**
 * Checks whether two component properties are equal.
 * @param property1 - First component property to compare.
 * @param property2 - Second component property to compare.
 * @returns Whether the component properties are equal.
 */
export function areEqualComponentProperties(property1: ComponentProperties[keyof ComponentProperties], property2: ComponentProperties[keyof ComponentProperties]) {
  return (property1.type == "TEXT" && property2.type == "TEXT") || property1.value === property2.value;
}

/**
 * Checks whether two sets of component properties are equal.
 * @param properties1 - First set of component properties to compare.
 * @param properties2 - Second set of component properties to compare.
 * @returns Whether the component property sets are equal.
 */
export function areEqualComponentPropertySets(properties1: ComponentProperties, properties2: ComponentProperties) {
  if (properties1 == null && properties1 === properties2) {
    return true;
  }
  if (properties1 && properties2) {
    return Object.keys(properties1).every(key => areEqualComponentProperties(properties1[key], properties2[key]));
  }
  return false;
}

/**
 * Checks whether two exposed instances have equal properties.
 * @param exposedInstance1 - First instance.
 * @param exposedInstance2 - Second instance.
 * @returns Whether they are equal.
 */
export function haveEqualExposedComponentProperties(exposedInstance1: InstanceNode, exposedInstance2: InstanceNode) {
  return (
    (!isVisible(exposedInstance1) && !isVisible(exposedInstance2)) ||
    (
      isVisible(exposedInstance1) &&
      isVisible(exposedInstance2) &&
      areEqualComponentPropertySets(exposedInstance1.componentProperties, exposedInstance2.componentProperties)
    )
  );
}

/**
 * Checks whether two lists of exposed instances have equal properties.
 * @param exposedInstances1 - First list.
 * @param exposedInstances2 - Second list.
 * @returns Whether they are equal.
 */
export function equalExposedComponentProperties(exposedInstances1: InstanceNode[], exposedInstances2: InstanceNode[]) {
  if ((exposedInstances1 == null && exposedInstances1 === exposedInstances2) || (exposedInstances1.length === 0 && exposedInstances1.length === exposedInstances2.length)) {
    return true;
  }
  if (exposedInstances1 && exposedInstances2) {
    return exposedInstances1.every((instance1, index) => haveEqualExposedComponentProperties(instance1, exposedInstances2[index]));
  }
  return false;
}

/**
 * Replaces the Multiply blend mode name saved by older versions with Defold's.
 * @param data - Saved plugin data, an object or a plain flag.
 * @returns Data with a valid blend mode; the same data if nothing changed.
 */
function correctLegacyBlendMode<T extends object | boolean>(data: T): T {
  const hasLegacyBlendMode = typeof data === "object" && "blend_mode" in data && data.blend_mode === LEGACY_MULTIPLY_BLEND_MODE;
  return hasLegacyBlendMode ? { ...data, blend_mode: config.blendModes.Multiply } : data;
}

/**
 * Retrieves the bound plugin data from the layer.
 * @param layer - Layer to retrieve plugin data from.
 * @param key - Key of the plugin data to retrieve.
 * @returns Plugin data, or null.
 */
export function getPluginData<T extends PluginDataKey>(layer: DataLayer, key: T): WithNull<NonNullable<PluginData[T]>> {
  const value = layer.getPluginData(key);
  if (value) {
    const data: PluginData[T] = JSON.parse(value);
    if (data) {
      return correctLegacyBlendMode(data);
    }
  }
  return null;
}

/**
 * Checks whether the layer has plugin data bound to it.
 * @param layer - Layer to check.
 * @param key - Key of the plugin data to check.
 * @returns Whether the layer has plugin data bound to it.
 */
export function hasPluginData(layer: BaseNode, key: PluginDataKey): layer is DataLayer {
  return !!layer.getPluginData(key);
}

/**
 * Checks whether the layer has GUI node plugin data bound to it.
 * @param data - Plugin data to check.
 * @returns Whether the layer has GUI node plugin data bound to it.
 */
function hasGUINodePluginData(data: PluginData): data is PluginData & { defoldGUINode: PluginGUINodeData } {
  return "defoldGUINode" in data && !!data.defoldGUINode;
}

/**
 * Sets the plugin data for the layer.
 * @param layer - Layer to set plugin data for.
 * @param data - Plugin data to set.
 */
export async function setPluginData(layer: DataLayer, data: PluginData) {
  const entries = Object.entries(data) as [PluginDataKey, PluginData[PluginDataKey]][];
  entries.forEach(([key, value]) => { pluginDataSetter(layer, key, value); });
  trySetOverridesPluginData(layer, data);
}

/**
 * Stores one plugin data entry as JSON.
 * @param layer - Layer.
 * @param key - Plugin data key.
 * @param value - Plugin data.
 */
function pluginDataSetter<TKey extends PluginDataKey>(layer: DataLayer, key: TKey, value: PluginData[TKey]) {
  layer.setPluginData(key, JSON.stringify(value));
}

/**
 * Syncs an instance's GUI overrides with plugin data just set.
 * @param layer - Layer the plugin data was set for.
 * @param data - Plugin data that was set.
 */
function trySetOverridesPluginData(layer: DataLayer, data: PluginData) {
  if (hasGUINodePluginData(data)) {
    trySyncGUINodeOverrides(layer);
    if (isFigmaComponent(layer)) {
      syncComponentGUINodeDataToInstances(layer);
    }
  }
}

/**
 * Removes the bound plugin data from the layer.
 * @param layer - Layer to remove bound plugin data from.
 * @param key - Key of the plugin data to remove.
 */
export function removePluginData<T extends PluginDataKey>(layer: DataLayer, key: T) {
  if (hasPluginData(layer, key)) {
    layer.setPluginData(key, "");
  }
}

/**
 * Resizes the parent layer to fit the child layer.
 * @param parent - Parent layer to resize.
 * @param layer - Layer to fit the parent to.
 */
export function fitLayerToChildLayer(parent: BoxLayer, layer: ExportableLayer) {
  const { width, height, x, y } = layer;
  parent.resizeWithoutConstraints(width, height);
  parent.x += x;
  parent.y += y;
  layer.x = 0;
  layer.y = 0;
  for (const child of parent.children) {
    if (child != layer) {
      child.x -= x;
      child.y -= y;
    }
  }
}

/**
 * Resizes the child layer to fit the parent layer.
 * @param parent - Parent layer to fit the child to.
 * @param layer - Child layer to resize.
 */
export function fitLayerToParentLayer(parent: BoxLayer, layer: BoxLayer) {
  const { width, height } = parent;
  layer.resizeWithoutConstraints(width, height);
  layer.x = 0;
  layer.y = 0;
}

/**
 * Runs an export with main component lookups cached; the cache is dropped when the outermost export ends.
 * @param run - Export to run.
 * @returns Result of the export.
 */
export async function withMainComponentCache<TResult>(run: () => Promise<TResult>): Promise<TResult> {
  mainComponentCacheUserCount += 1;
  mainComponentCache = mainComponentCache ?? new Map();
  try {
    const result = await run();
    return result;
  } finally {
    mainComponentCacheUserCount -= 1;
    if (mainComponentCacheUserCount === 0) {
      mainComponentCache = null;
    }
  }
}

/**
 * Forgets cached main components; call it after switching a variant or swapping a component.
 */
export function clearMainComponentCache() {
  mainComponentCache?.clear();
}

/**
 * Looks up a main component, remembering the lookup while an export runs.
 * @param layer - Instance.
 * @returns Main component lookup.
 */
function lookUpMainFigmaComponent(layer: InstanceNode): Promise<WithNull<ComponentNode>> {
  const lookup = layer.getMainComponentAsync();
  mainComponentCache?.set(layer.id, lookup);
  return lookup;
}

/**
 * Finds the main component of a Figma instance node.
 * @param layer - Figma instance node to find the main component for.
 * @returns Main component of the Figma instance node.
 */
export async function findMainFigmaComponent(layer: InstanceNode) {
  const cachedLookup = mainComponentCache?.get(layer.id);
  const lookup = cachedLookup ?? lookUpMainFigmaComponent(layer);
  const mainComponent = await lookup;
  return mainComponent;
}

/**
 * Finds the closest Figma component instance in the parent hierarchy.
 * @param layer - Layer to find the closest component instance for.
 * @returns Closest Figma component instance.
 */
export function findClosestFigmaComponentInstance(layer: SceneNode): WithNull<InstanceNode> {
  let currentLayer: WithNull<BaseNode> = layer;
  do {
    if (isFigmaComponentInstance(currentLayer)) {
      return currentLayer;
    }
    currentLayer = currentLayer.parent || null;
  }
  while (currentLayer && isSceneAncestor(currentLayer));
  return null;
}

/**
 * Finds the reflection of the layer in the Figma component from the Figma instance node.
 * @param component - Figma component to find the reflection in.
 * @param layer - Layer to find the reflection for.
 * @returns Reflection of the layer in the Figma component.
 */
export function findFigmaLayerReflection(component: ComponentNode, layer: SceneNode): WithNull<SceneNode> {
  const { id } = layer;
  const { children } = component;
  if (!children || !children.length) {
    return null;
  }
  const reflection = children.find((child) => figmaLayerReflectionChecker(child, id));
  if (reflection) {
    return reflection;
  }
  return null;
}

/**
 * Checks whether a node id refers to the layer inside an instance.
 * @param layer - Layer.
 * @param id - Node id.
 * @returns Whether the id reflects the layer.
 */
function figmaLayerReflectionChecker(layer: SceneNode, id: string) {
  return id.includes(`;${layer.id}`);
}

/**
 * Attempts to update the name of the layer.
 * @param layer - Layer to update the name for.
 * @param name - New name to set for the layer.
 */
export function tryUpdateFigmaLayerName(layer: ExportableLayer, name?: string) {
  if (!!name && layer.name !== name) {
    layer.name = name;
  }
}

/**
 * Rescales a layer if its scale factor changed, keeping its pivot in place.
 * @param layer - Layer to rescale.
 * @param scaleFactor - New scale factor.
 * @param originalScaleFactor - Previous scale factor.
 * @param pivot - Pivot point to scale around; the top-left corner by default.
 */
export function tryUpdateFigmaLayerScale(layer: ExportableLayer, scaleFactor: number, originalScaleFactor?: number, pivot: Pivot = "PIVOT_NW") {
  if (!originalScaleFactor || originalScaleFactor !== scaleFactor) {
    const normalizedOriginalScaleFactor = originalScaleFactor || 1;
    const rescaleFactor = scaleFactor / normalizedOriginalScaleFactor;
    const size = vector4(layer.width, layer.height, 0, 0);
    const shift = calculatePivotPreservingShift(layer.relativeTransform, size, pivot, rescaleFactor);
    layer.rescale(rescaleFactor);
    layer.x += shift.x;
    layer.y += shift.y;
  }
}

/**
 * Selects layers and scrolls to them.
 * @param layers - Layers to select.
 * @param dontFocus - Whether to skip scrolling.
 */
export function selectFigmaLayers(layers: SceneNode[], dontFocus?: boolean) {
  figma.currentPage.selection = layers;
  if (!dontFocus) {
    figma.viewport.scrollAndZoomIntoView(layers);
  }
}

/**
 * Selects a layer and scrolls to it.
 * @param layer - Layer to select.
 * @param dontFocus - Whether to skip scrolling.
 */
export function selectFigmaLayer(layer: SceneNode, dontFocus?: boolean) {
  selectFigmaLayers([layer], dontFocus);
}

/**
 * Locks a layer, unless it was removed.
 * @param layer - Layer to lock.
 */
export function lockFigmaLayer(layer: SceneNode) {
  if (!isFigmaRemoved(layer)) {
    layer.locked = true;
  }
}

/**
 * Calculates the offset of a text sprite from its text box, by alignment.
 * @param layer - Text layer.
 * @returns Offset.
 */
export function calculateTextSpriteAdjustment(layer: TextNode): Vector4 {
  if (hasAbsoluteRenderBounds(layer) && hasAbsoluteBoundingBox(layer)) {
    const { absoluteBoundingBox, absoluteRenderBounds, absoluteTransform } = layer;
    const { x: boundingBoxX, y: boundingBoxY, width: boundingBoxWidth, height: boundingBoxHeight } = absoluteBoundingBox;
    const { x: renderBoundsX, y: renderBoundsY, width: renderBoundsWidth, height: renderBoundsHeight } = absoluteRenderBounds;
    const canvasSpaces: BoxSides = {
      left: Math.ceil(renderBoundsX) - boundingBoxX,
      right: (boundingBoxX + boundingBoxWidth) - (Math.ceil(renderBoundsX) + Math.ceil(renderBoundsWidth)),
      top: Math.ceil(renderBoundsY) - boundingBoxY,
      bottom: (boundingBoxY + boundingBoxHeight) - (Math.ceil(renderBoundsY) + Math.ceil(renderBoundsHeight)),
    };
    const { left, right, top, bottom } = mapCanvasSpacesToLocalSides(canvasSpaces, absoluteTransform);
    const x = calculateTextSpriteHorizontalAdjustmentShift(layer, left, right);
    const y = calculateTextSpriteVerticalAdjustmentShift(layer, top, bottom);
    return vector4(x, y, 0, 0);
  }
  return vector4(0);
}

/**
 * Calculates the horizontal text sprite offset.
 * @param layer - Text layer.
 * @param leftSpace - Space left of the rendered text.
 * @param rightSpace - Space right of the rendered text.
 * @returns Horizontal offset.
 */
function calculateTextSpriteHorizontalAdjustmentShift(layer: TextNode, leftSpace: number, rightSpace: number) {
  if (isTextAlignedRight(layer)) {
    return -absFloor(rightSpace);
  }
  if (isTextAlignedLeft(layer)) {
    return absFloor(leftSpace);
  }
  const shift = (leftSpace + rightSpace) / 2 - rightSpace;
  return absFloor(shift);
}

/**
 * Calculates the vertical text sprite offset.
 * @param layer - Text layer.
 * @param topSpace - Space above the rendered text.
 * @param bottomSpace - Space below the rendered text.
 * @returns Vertical offset.
 */
function calculateTextSpriteVerticalAdjustmentShift(layer: TextNode, topSpace: number, bottomSpace: number) {
  if (isTextAlignedTop(layer)) {
    return -absFloor(topSpace);
  }
  if (isTextAlignedBottom(layer)) {
    return absFloor(bottomSpace);
  }
  const shift = (topSpace + bottomSpace) / 2 - bottomSpace;
  return absFloor(shift);
}

/**
 * Sorts layers by area, largest first, then by name.
 * @param layerA - First layer.
 * @param layerB - Second layer.
 * @returns Sort order.
 */
export function layerSorterByArea(layerA: SceneNode, layerB: SceneNode) {
  const areaDifference = layerB.width * layerB.height - layerA.width * layerA.height;
  if (areaDifference == 0) {
    return layerSorterByName(layerA, layerB);
  }
  return areaDifference;
}

/**
 * Sorts layers by name in natural order: case-insensitive, with numbers compared by value.
 * @param layerA - First layer.
 * @param layerB - Second layer.
 * @returns Sort order.
 */
export function layerSorterByName(layerA: SceneNode, layerB: SceneNode) {
  return compareNames(layerA.name, layerB.name);
}

/**
 * Finds the page the layer is on.
 * @param layer - Layer.
 * @returns Page, or null if the layer is not on a page.
 */
export function findLayerPage(layer: BaseNode): WithNull<PageNode> {
  let current: WithNull<BaseNode> = layer;
  while (current && !isFigmaPage(current)) {
    current = current.parent;
  }
  return current && isFigmaPage(current) ? current : null;
}
