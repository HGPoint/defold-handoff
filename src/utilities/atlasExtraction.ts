/**
 * Pulls an atlas out of GUI components: every sprite they already use is copied from its atlas into a new atlas,
 * and every graphic inside them (vectors, shapes, groups of shapes, image or gradient rectangles and frame backgrounds) becomes a sprite of the new atlas.
 * By default the GUI is left as it is. When asked to (the generated-atlas export, on temporary copies), the GUI is switched to the new atlas:
 * sprite instances are moved to the copies and each graphic is replaced by an instance of its sprite.
 * @packageDocumentation
 */

import { createAtlasLayer, createSpriteLayer, packSpritesBySize } from "utilities/atlas";
import { convertLayerNameToSpriteName, createGraphicKey, groupByKey, hashBytes, hasNonPlainVisuals, resolveMovedInstanceName, resolvePulledAtlasName, resolveUniqueNames } from "utilities/atlasExtractionPlan";
import { copyMissingPluginData, removeTemporaryLayers } from "utilities/exportCopies";
import { findMainFigmaComponent, isFigmaBox, isFigmaSceneNode, isFigmaComponent, isFigmaComponentInstance, isFigmaFrame, isFigmaGroup, isFigmaRectangle, isFigmaSlice, isFigmaSlot, isFigmaText, isLayerSprite } from "utilities/figma";
import { isSlice9PlaceholderLayer, isSlice9ServiceLayer } from "utilities/slice9";
import { parseSpriteName } from "utilities/spriteName";
import { PROJECT_CONFIG } from "handoff/project";

type GraphicData = {
  layer: SceneNode,
  key: string,
}

type SpriteSource = {
  component: ComponentNode,
  instances: InstanceNode[],
}

type ReplacementCounts = {
  replacedCount: number,
  failedCount: number,
}

type ExtractionCollection = {
  graphics: SceneNode[],
  spriteInstances: InstanceNode[],
  backgrounds: (FrameNode | ComponentNode)[],
  maskedContainers: (FrameNode | ComponentNode)[],
  visitedComponentIds: Set<string>,
  followInstances: boolean,
  collectsSprites: boolean,
  skippedInstanceCount: number,
  skippedMaskedCount: number,
}

type PullAtlasOptions = {
  atlasName?: string,
  followInstances?: boolean,
  switchesLayersToAtlas?: boolean,
}

type GraphicStandIns = {
  layers: SceneNode[],
  temporaryLayers: SceneNode[],
}

type AtlasSprites = {
  graphicGroups: GraphicData[][],
  copies: ComponentNode[],
  copyNames: string[],
  graphicSprites: ComponentNode[],
  graphicSpriteNames: string[],
}

const SHAPE_TYPES: readonly NodeType[] = [ "VECTOR", "ELLIPSE", "POLYGON", "STAR", "LINE", "BOOLEAN_OPERATION" ];
const NON_GRAPHIC_TYPES: readonly NodeType[] = [ "TEXT", "FRAME", "COMPONENT", "INSTANCE", "SLICE", "SLOT" ];
const ATLAS_OFFSET = 200;

/**
 * Determines whether the layer is a vector shape (vector, ellipse, polygon, star, line or boolean operation).
 * @param layer - The layer to check.
 * @returns True if the layer is a shape, otherwise false.
 */
function isShapeLayer(layer: SceneNode): boolean {
  return SHAPE_TYPES.includes(layer.type);
}

/**
 * Determines whether the group holds only graphics (no text, frames, instances or slices), so it becomes a single sprite.
 * @param group - The group to check.
 * @returns True if the group is a pure graphic, otherwise false.
 */
function isGraphicGroup(group: GroupNode): boolean {
  const nonGraphicLayer = group.findOne(layer => NON_GRAPHIC_TYPES.includes(layer.type));
  return !nonGraphicLayer;
}

/**
 * Determines whether the rectangle needs a sprite: it has an image or gradient fill, a stroke or an effect.
 * Plain solid rectangles are exported as GUI boxes and stay as they are.
 * @param rectangle - The rectangle to check.
 * @returns True if the rectangle is a graphic, otherwise false.
 */
function isGraphicRectangle(rectangle: RectangleNode): boolean {
  return hasNonPlainVisuals(rectangle);
}

/**
 * Determines whether the frame's own background (fills, strokes, effects) needs a sprite.
 * @param layer - The frame or component to check.
 * @returns True if the background is a graphic, otherwise false.
 */
function hasGraphicBackground(layer: FrameNode | ComponentNode): boolean {
  return hasNonPlainVisuals(layer);
}

/**
 * Determines whether a container holds a mask; replacing its children would break the masking, so they are left alone.
 * @param layer - The container to check.
 * @returns True if a direct child is a mask, otherwise false.
 */
function hasMaskChild(layer: ChildrenMixin): boolean {
  return layer.children.some(child => "isMask" in child && child.isMask);
}

/**
 * Determines whether the layer is shown inside the root: neither it nor any ancestor up to the root is hidden.
 * The sprite inside a slice9 placeholder is hidden by design and counts as shown.
 * @param layer - The layer.
 * @param root - The layer the search started from.
 * @returns True if the layer is shown, otherwise false.
 */
function isShownWithin(layer: SceneNode, root: BaseNode): boolean {
  let current: WithNull<BaseNode> = layer;
  let isShown = true;
  while (isShown && current && current !== root && isFigmaSceneNode(current)) {
    const parent: WithNull<BaseNode> = current.parent;
    const isPlaceholderContent = !!parent && isSlice9PlaceholderLayer(parent);
    isShown = current.visible || isPlaceholderContent;
    current = parent;
  }
  return isShown;
}

/**
 * Collects the graphics and frame backgrounds of a container, walking into frames, non-graphic groups and slots.
 * Hidden layers (disabled nodes) are left out.
 * @param container - The container to walk.
 * @param collection - The collection being filled.
 */
async function collectContainerGraphics(container: SceneNode & ChildrenMixin, collection: ExtractionCollection) {
  if (hasMaskChild(container)) {
    await collectMaskedContainer(container, collection);
  } else {
    const shownChildren = container.children.filter(child => child.visible);
    for (const child of shownChildren) {
      await collectLayerGraphics(child, collection);
    }
  }
}

/**
 * Determines whether everything inside the container is a graphic (no text, frames, instances or slices), so it can be flattened into one sprite.
 * @param container - The container to check.
 * @returns True if the container holds only graphics, otherwise false.
 */
function holdsOnlyGraphics(container: SceneNode & ChildrenMixin): boolean {
  const nonGraphicLayer = container.findOne(layer => NON_GRAPHIC_TYPES.includes(layer.type));
  return !nonGraphicLayer;
}

/**
 * Collects a frame or component whose content is masked: when the content is all graphics and the frame has no auto layout,
 * the content is flattened into one sprite (masks don't exist in Defold); otherwise it is left alone and counted,
 * and only the sprite instances inside it are taken.
 * @param container - The container with a mask child.
 * @param collection - The collection being filled.
 */
async function collectMaskedContainer(container: SceneNode & ChildrenMixin, collection: ExtractionCollection) {
  const isFlattenable = (isFigmaFrame(container) || isFigmaComponent(container)) && container.layoutMode === "NONE" && holdsOnlyGraphics(container);
  if (isFlattenable) {
    collection.maskedContainers.push(container);
  } else {
    collection.skippedMaskedCount += container.children.length;
    await collectNestedSpriteInstances(container, collection);
  }
}

/**
 * Finds the page the layer is on.
 * @param layer - The layer.
 * @returns The page, or null if the layer is not on a page.
 */
function findLayerPage(layer: BaseNode): WithNull<PageNode> {
  let current: WithNull<BaseNode> = layer;
  while (current && current.type !== "PAGE") {
    current = current.parent;
  }
  return current;
}

/**
 * Loads the page the layer is on, so a main component kept on another page can be walked, measured and rendered.
 * @param layer - The layer.
 */
async function loadLayerPage(layer: BaseNode) {
  const page = findLayerPage(layer);
  if (page) {
    await page.loadAsync();
  }
}

/**
 * Takes a sprite instance to be moved to the new atlas, unless the walk is inside a main component followed only for its graphics:
 * there the sprites may differ from what the selection shows (swaps, other uses), so only the sprites seen in the selection are taken.
 * @param instance - The sprite instance.
 * @param collection - The collection being filled.
 */
function collectSpriteInstance(instance: InstanceNode, collection: ExtractionCollection) {
  if (collection.collectsSprites) {
    collection.spriteInstances.push(instance);
  }
}

/**
 * Collects every shown sprite instance inside the layer, wherever it is nested (slice9 placeholders and masked content included).
 * @param layer - The layer to search.
 * @param collection - The collection being filled.
 */
async function collectNestedSpriteInstances(layer: SceneNode & ChildrenMixin, collection: ExtractionCollection) {
  const instances = layer.findAllWithCriteria({ types: [ "INSTANCE" ] });
  const shownInstances = instances.filter(instance => isShownWithin(instance, layer));
  for (const instance of shownInstances) {
    const isSprite = await isLayerSprite(instance);
    if (isSprite) {
      collectSpriteInstance(instance, collection);
    }
  }
}

/**
 * Resolves the main component of an instance (only the variant in use, not the other variants of its set).
 * @param instance - The component instance.
 * @returns The main component, or null for library components, which can't be changed.
 */
async function resolveInstanceComponent(instance: InstanceNode): Promise<WithNull<ComponentNode>> {
  const mainComponent = await findMainFigmaComponent(instance);
  let component: WithNull<ComponentNode> = null;
  if (mainComponent && !mainComponent.remote) {
    await loadLayerPage(mainComponent);
    component = mainComponent;
  }
  return component;
}

/**
 * Collects the graphics of an instance's main component (once), so instances get the graphic sprites through their main component.
 * Sprites inside the main component are not taken: the ones the instance shows are taken from the instance itself.
 * @param instance - The component instance.
 * @param collection - The collection being filled.
 */
async function collectInstanceGraphics(instance: InstanceNode, collection: ExtractionCollection) {
  const component = await resolveInstanceComponent(instance);
  if (!component) {
    collection.skippedInstanceCount += 1;
  } else if (!collection.visitedComponentIds.has(component.id)) {
    collection.visitedComponentIds.add(component.id);
    const { collectsSprites } = collection;
    collection.collectsSprites = false;
    await collectBoxGraphics(component, collection);
    collection.collectsSprites = collectsSprites;
  }
}

/**
 * Collects the graphics and sprite instances of a single layer. A slice9 placeholder gives only its sprite instances; slice9 service frames,
 * text and slices are ignored. Layers named with the skip prefix are not: the prefix only drops the node itself from the export,
 * so the graphics inside it still count.
 * @param layer - The layer to inspect.
 * @param collection - The collection being filled.
 */
async function collectLayerGraphics(layer: SceneNode, collection: ExtractionCollection) {
  const isIgnored = isSlice9ServiceLayer(layer) || isFigmaText(layer) || isFigmaSlice(layer);
  if (isSlice9PlaceholderLayer(layer)) {
    await collectNestedSpriteInstances(layer, collection);
  } else if (!isIgnored) {
    await collectIncludedLayerGraphics(layer, collection);
  }
}

/**
 * Collects the graphics of a layer that takes part in the pull-out.
 * @param layer - The layer to inspect.
 * @param collection - The collection being filled.
 */
async function collectIncludedLayerGraphics(layer: SceneNode, collection: ExtractionCollection) {
  if (isFigmaComponentInstance(layer)) {
    await collectInstanceLayerGraphics(layer, collection);
  } else if (isFigmaBox(layer)) {
    await collectBoxGraphics(layer, collection);
  } else if (isFigmaGroup(layer)) {
    await collectGroupGraphics(layer, collection);
  } else if (isFigmaSlot(layer)) {
    await collectContainerGraphics(layer, collection);
  } else if (isFigmaRectangle(layer)) {
    if (isGraphicRectangle(layer)) {
      collection.graphics.push(layer);
    }
  } else if (isShapeLayer(layer)) {
    collection.graphics.push(layer);
  }
}

/**
 * Collects a component instance: a sprite instance is taken to be moved to the new atlas; other instances are followed into their main components when allowed.
 * When not allowed (temporary export copies), only the sprite instances the instance shows are taken: moving them makes overrides on the instance,
 * which leave the main components as they are.
 * @param layer - The instance.
 * @param collection - The collection being filled.
 */
async function collectInstanceLayerGraphics(layer: InstanceNode, collection: ExtractionCollection) {
  const isSprite = await isLayerSprite(layer);
  if (isSprite) {
    collectSpriteInstance(layer, collection);
  } else if (collection.followInstances) {
    await collectInstanceGraphics(layer, collection);
    await collectNestedInstanceGraphics(layer, collection);
  } else {
    collection.skippedInstanceCount += 1;
    await collectNestedSpriteInstances(layer, collection);
  }
}

/**
 * Follows the instances nested inside an instance into their components, so instances swapped on this instance
 * (which its main component doesn't show) are covered too. Components already visited are skipped. Nested sprite instances are taken as well,
 * so sprites swapped on this instance move too.
 * @param instance - The instance.
 * @param collection - The collection being filled.
 */
async function collectNestedInstanceGraphics(instance: InstanceNode, collection: ExtractionCollection) {
  const nestedInstances = instance.findAllWithCriteria({ types: [ "INSTANCE" ] });
  const shownInstances = nestedInstances.filter(nestedInstance => isShownWithin(nestedInstance, instance));
  for (const nestedInstance of shownInstances) {
    const isSprite = await isLayerSprite(nestedInstance);
    if (isSprite) {
      collectSpriteInstance(nestedInstance, collection);
    } else {
      await collectInstanceGraphics(nestedInstance, collection);
    }
  }
}

/**
 * Collects the background and the graphics of a frame or a component.
 * @param layer - The frame or component.
 * @param collection - The collection being filled.
 */
async function collectBoxGraphics(layer: FrameNode | ComponentNode, collection: ExtractionCollection) {
  if (hasGraphicBackground(layer)) {
    collection.backgrounds.push(layer);
  }
  await collectContainerGraphics(layer, collection);
}

/**
 * Collects a group: a pure graphic group is one graphic, otherwise its children are inspected.
 * @param group - The group.
 * @param collection - The collection being filled.
 */
async function collectGroupGraphics(group: GroupNode, collection: ExtractionCollection) {
  if (isGraphicGroup(group)) {
    collection.graphics.push(group);
  } else {
    await collectContainerGraphics(group, collection);
  }
}

/**
 * Creates a rectangle on the current page with the frame's own visuals (fills, strokes, effects, corners) and size. The frame is left as it is.
 * @param frame - The frame whose background is copied.
 * @returns The background rectangle.
 */
function createBackgroundRectangle(frame: FrameNode | ComponentNode): RectangleNode {
  const rectangle = figma.createRectangle();
  rectangle.name = `${frame.name}_bg`;
  rectangle.resize(frame.width, frame.height);
  if (frame.fills !== figma.mixed) {
    rectangle.fills = frame.fills;
  }
  rectangle.strokes = frame.strokes;
  rectangle.strokeAlign = frame.strokeAlign;
  rectangle.dashPattern = frame.dashPattern;
  if (frame.strokeWeight !== figma.mixed) {
    rectangle.strokeWeight = frame.strokeWeight;
  } else {
    rectangle.strokeTopWeight = frame.strokeTopWeight;
    rectangle.strokeRightWeight = frame.strokeRightWeight;
    rectangle.strokeBottomWeight = frame.strokeBottomWeight;
    rectangle.strokeLeftWeight = frame.strokeLeftWeight;
  }
  rectangle.effects = frame.effects;
  rectangle.topLeftRadius = frame.topLeftRadius;
  rectangle.topRightRadius = frame.topRightRadius;
  rectangle.bottomRightRadius = frame.bottomRightRadius;
  rectangle.bottomLeftRadius = frame.bottomLeftRadius;
  rectangle.cornerSmoothing = frame.cornerSmoothing;
  return rectangle;
}

/**
 * Copies the frame's own visuals to a new rectangle placed as the frame's bottom layer, stretched to it, and clears them from the frame.
 * The rectangle is then pulled out like any other graphic.
 * @param frame - The frame whose background is moved.
 * @returns The background rectangle.
 */
function moveBackgroundToRectangle(frame: FrameNode | ComponentNode): RectangleNode {
  const rectangle = createBackgroundRectangle(frame);
  frame.insertChild(0, rectangle);
  if (frame.layoutMode !== "NONE") {
    rectangle.layoutPositioning = "ABSOLUTE";
  }
  rectangle.x = 0;
  rectangle.y = 0;
  rectangle.constraints = { horizontal: "STRETCH", vertical: "STRETCH" };
  frame.fills = [];
  frame.strokes = [];
  frame.effects = [];
  return rectangle;
}

/**
 * Renders the layer (shown for the moment if it is hidden).
 * @param layer - The layer to render.
 * @returns The rendered PNG bytes.
 */
async function renderLayer(layer: SceneNode): Promise<Uint8Array> {
  const hiddenLayers = showLayerAndAncestors(layer);
  const bytes = await layer.exportAsync({ format: "PNG" });
  hideLayers(hiddenLayers);
  return bytes;
}

/**
 * Shows the layer and any hidden ancestors for the moment, so a graphic inside a hidden frame (e.g. an inactive state) can be measured and rendered.
 * @param layer - The layer.
 * @returns The layers that were hidden, to hide again afterwards.
 */
function showLayerAndAncestors(layer: SceneNode): SceneNode[] {
  const hiddenLayers: SceneNode[] = [];
  let current: WithNull<BaseNode> = layer;
  while (current && isFigmaSceneNode(current)) {
    if (!current.visible) {
      current.visible = true;
      hiddenLayers.push(current);
    }
    current = current.parent;
  }
  return hiddenLayers;
}

/**
 * Hides the layers again.
 * @param layers - The layers to hide.
 */
function hideLayers(layers: SceneNode[]) {
  layers.forEach(layer => { layer.visible = false; });
}

/**
 * Resolves the render bounds of the layer (shown for the moment if it is hidden).
 * @param layer - The layer to measure.
 * @returns The absolute render bounds, or null if the layer renders nothing.
 */
function measureLayer(layer: SceneNode): WithNull<Rect> {
  const hiddenLayers = showLayerAndAncestors(layer);
  const bounds = "absoluteRenderBounds" in layer ? layer.absoluteRenderBounds : null;
  hideLayers(hiddenLayers);
  return bounds;
}

/**
 * Identifies the graphic by its rendered size and image.
 * @param layer - The graphic layer.
 * @returns The graphic data, or null if the layer renders nothing.
 */
async function identifyGraphic(layer: SceneNode): Promise<WithNull<GraphicData>> {
  const bounds = measureLayer(layer);
  let graphic: WithNull<GraphicData> = null;
  if (bounds && bounds.width > 0 && bounds.height > 0) {
    const bytes = await renderLayer(layer);
    const imageHash = hashBytes(bytes);
    const width = Math.ceil(bounds.width);
    const height = Math.ceil(bounds.height);
    const key = createGraphicKey(width, height, imageHash);
    graphic = { layer, key };
  }
  return graphic;
}

/**
 * Creates the sprite for a group of identical graphics from a copy of the first one.
 * @param graphic - The first graphic of the group.
 * @param spriteName - The sprite name.
 * @returns The sprite component.
 */
function createSpriteFromGraphic(graphic: SceneNode, spriteName: string): ComponentNode {
  const copy = graphic.clone();
  figma.currentPage.appendChild(copy);
  copy.visible = true;
  copy.name = spriteName;
  if ("constraints" in copy) {
    copy.constraints = { horizontal: "MIN", vertical: "MIN" };
  }
  const sprite = createSpriteLayer(copy);
  return sprite;
}

/**
 * Copies how the graphic sits in its parent to the instance replacing it.
 * @param instance - The sprite instance.
 * @param graphic - The graphic being replaced.
 */
function copyPlacement(instance: InstanceNode, graphic: SceneNode) {
  if ("layoutPositioning" in graphic && graphic.layoutPositioning === "ABSOLUTE") {
    instance.layoutPositioning = "ABSOLUTE";
  }
  if ("constraints" in graphic) {
    instance.constraints = graphic.constraints;
  }
}

/**
 * Moves the instance so its rendered image lands exactly where the graphic's rendered image was.
 * @param instance - The sprite instance.
 * @param targetBounds - The render bounds of the replaced graphic.
 */
function alignInstance(instance: InstanceNode, targetBounds: Rect) {
  const instanceBounds = measureLayer(instance);
  if (instanceBounds) {
    instance.x += targetBounds.x - instanceBounds.x;
    instance.y += targetBounds.y - instanceBounds.y;
  }
}

/**
 * Names the sprite instance after its sprite, keeping the skip prefix of a graphic that was left out of exports.
 * @param graphicName - The name of the replaced graphic.
 * @param spriteName - The sprite name.
 * @returns The instance name.
 */
function resolveReplacementName(graphicName: string, spriteName: string): string {
  const { autoskip } = PROJECT_CONFIG;
  const isSkipped = !!autoskip && graphicName.startsWith(autoskip);
  return isSkipped ? `${autoskip}${spriteName}` : spriteName;
}

/**
 * Replaces the graphic with an instance of its sprite, keeping its place in the layer order, its position and visibility.
 * @param graphic - The graphic to replace.
 * @param sprite - The sprite component.
 * @param spriteName - The sprite name, used as the instance name.
 */
function replaceGraphicWithInstance(graphic: SceneNode, sprite: ComponentNode, spriteName: string) {
  const { parent } = graphic;
  const targetBounds = measureLayer(graphic);
  if (parent && targetBounds) {
    const index = parent.children.indexOf(graphic);
    const instance = sprite.createInstance();
    parent.insertChild(index, instance);
    copyPlacement(instance, graphic);
    alignInstance(instance, targetBounds);
    instance.name = resolveReplacementName(graphic.name, spriteName);
    instance.visible = graphic.visible;
    graphic.remove();
  }
}

/**
 * Places the atlas to the right of the GUI components it was pulled out of.
 * @param atlas - The atlas.
 * @param roots - The GUI components.
 */
function placeAtlas(atlas: ComponentSetNode, roots: SceneNode[]) {
  const bounds = roots.map(root => root.absoluteBoundingBox).filter((box): box is Rect => !!box);
  if (bounds.length) {
    const right = Math.max(...bounds.map(box => box.x + box.width));
    const top = Math.min(...bounds.map(box => box.y));
    atlas.x = right + ATLAS_OFFSET;
    atlas.y = top;
  }
}

/**
 * Collects the graphics of the GUI components.
 * @param roots - The GUI components (frames or main components).
 * @returns The collected graphics, backgrounds and skip counts.
 */
async function collectGraphics(roots: SceneNode[], followInstances: boolean): Promise<ExtractionCollection> {
  const visitedComponentIds = new Set(roots.filter(isFigmaComponent).map(root => root.id));
  const collection: ExtractionCollection = { graphics: [], spriteInstances: [], backgrounds: [], maskedContainers: [], visitedComponentIds, followInstances, collectsSprites: true, skippedInstanceCount: 0, skippedMaskedCount: 0 };
  for (const root of roots) {
    await collectRootGraphics(root, collection);
  }
  return collection;
}

/**
 * Collects the graphics of a selected layer: a frame or component is walked, an instance is followed into its components,
 * and anything else (a group, shape or image rectangle) is collected like any layer inside a GUI.
 * @param root - The selected layer.
 * @param collection - The collection being filled.
 */
async function collectRootGraphics(root: SceneNode, collection: ExtractionCollection) {
  if (isFigmaFrame(root) || isFigmaComponent(root)) {
    await collectBoxGraphics(root, collection);
  } else {
    await collectLayerGraphics(root, collection);
  }
}

/**
 * Groups the content of a masked frame, so the masked result becomes one graphic.
 * @param container - The frame or component with masked graphics.
 * @returns The group holding the content.
 */
function groupMaskedContent(container: FrameNode | ComponentNode): GroupNode {
  const content = [ ...container.children ];
  const group = figma.group(content, container);
  group.name = `${container.name}_masked`;
  return group;
}

/**
 * Copies a masked frame or component to the current page, shown, so its content can be grouped and rendered without changing the original.
 * @param container - The frame or component with masked graphics.
 * @returns The temporary copy.
 */
function copyMaskedContainer(container: FrameNode | ComponentNode): FrameNode | ComponentNode {
  const copy = container.clone();
  figma.currentPage.appendChild(copy);
  copy.visible = true;
  return copy;
}

/**
 * Turns frame backgrounds and masked content into layers that can be rendered as graphics. When the GUI is switched to the atlas,
 * this is done in place (backgrounds move to rectangles inside the frames, masked content is grouped). Otherwise it is done on temporary
 * layers (background rectangles and copies of the masked frames on the current page), to be removed once the sprites are made.
 * @param collection - The collected graphics.
 * @param switchesLayersToAtlas - Whether the GUI is switched to the atlas.
 * @returns The layers to render as graphics, and the temporary layers to remove afterwards.
 */
function createGraphicStandIns(collection: ExtractionCollection, switchesLayersToAtlas: boolean): GraphicStandIns {
  let standIns: GraphicStandIns;
  if (switchesLayersToAtlas) {
    const maskedGroups = collection.maskedContainers.map(groupMaskedContent);
    const backgroundRectangles = collection.backgrounds.map(moveBackgroundToRectangle);
    standIns = { layers: [ ...backgroundRectangles, ...maskedGroups ], temporaryLayers: [] };
  } else {
    const maskedCopies = collection.maskedContainers.map(copyMaskedContainer);
    const maskedGroups = maskedCopies.map(groupMaskedContent);
    const backgroundRectangles = collection.backgrounds.map(createBackgroundRectangle);
    standIns = { layers: [ ...backgroundRectangles, ...maskedGroups ], temporaryLayers: [ ...backgroundRectangles, ...maskedCopies ] };
  }
  return standIns;
}

/**
 * Identifies every graphic; graphics that render nothing are dropped.
 * @param layers - The graphic layers.
 * @returns The identified graphics.
 */
async function identifyGraphics(layers: SceneNode[]): Promise<GraphicData[]> {
  const graphics: GraphicData[] = [];
  for (const layer of layers) {
    const graphic = await identifyGraphic(layer);
    if (graphic) {
      graphics.push(graphic);
    }
  }
  return graphics;
}

/**
 * Groups the sprite instances by the sprite they use, each instance once. The page of each sprite's atlas is loaded, so the sprite can be copied.
 * @param instances - The sprite instances.
 * @returns The sprites used, with their instances, in the order first met.
 */
async function resolveSpriteSources(instances: InstanceNode[]): Promise<SpriteSource[]> {
  const uniqueInstances = [ ...new Map(instances.map(instance => [ instance.id, instance ])).values() ];
  const sources = new Map<string, SpriteSource>();
  for (const instance of uniqueInstances) {
    const component = await findMainFigmaComponent(instance);
    if (component) {
      await loadLayerPage(component);
      const source = sources.get(component.id);
      if (source) {
        source.instances.push(instance);
      } else {
        sources.set(component.id, { component, instances: [ instance ] });
      }
    }
  }
  return [ ...sources.values() ];
}

/**
 * Copies a sprite of another atlas, with its sprite settings, to become a sprite of the new atlas. The original atlas is left as it is.
 * @param component - The sprite component to copy.
 * @param spriteName - The sprite name in the new atlas.
 * @returns The sprite copy.
 */
function copySprite(component: ComponentNode, spriteName: string): ComponentNode {
  const copy = component.clone();
  figma.currentPage.appendChild(copy);
  copyMissingPluginData(component, copy);
  copy.visible = true;
  copy.name = `Sprite=${spriteName}`;
  return copy;
}

/**
 * Determines whether the layer sits inside a component instance.
 * @param layer - The layer.
 * @returns True if an ancestor is an instance, otherwise false.
 */
function isInsideInstance(layer: SceneNode): boolean {
  let current: WithNull<BaseNode> = layer.parent;
  while (current && !isFigmaComponentInstance(current)) {
    current = current.parent;
  }
  return !!current;
}

/**
 * Moves a sprite instance to the sprite copy. An instance inside another instance that already follows its main component to the copy is left as it is,
 * so no needless override is made. An instance named after its old sprite takes the new sprite name.
 * @param instance - The sprite instance.
 * @param sprite - The sprite copy.
 * @param previousSpriteName - The name of the sprite it used.
 * @param spriteName - The name of the sprite copy.
 */
async function moveSpriteInstance(instance: InstanceNode, sprite: ComponentNode, previousSpriteName: string, spriteName: string) {
  const currentComponent = await findMainFigmaComponent(instance);
  if (currentComponent?.id !== sprite.id) {
    instance.swapComponent(sprite);
  }
  const { autoskip } = PROJECT_CONFIG;
  const instanceName = resolveMovedInstanceName(instance.name, previousSpriteName, spriteName, autoskip ?? "");
  if (instanceName !== instance.name) {
    instance.name = instanceName;
  }
}

/**
 * Moves every instance of the sprites to their copies in the new atlas. Instances in main components go first, so instances of those components follow by themselves.
 * @param sources - The sprites used, with their instances.
 * @param copies - The sprite copies, in the same order.
 * @param spriteNames - The names of the copies, in the same order.
 * @returns The counts of moved and failed instances.
 */
async function moveSpriteInstances(sources: SpriteSource[], copies: ComponentNode[], spriteNames: string[]): Promise<ReplacementCounts> {
  const moves = sources.flatMap((source, index) => source.instances.map(instance => ({ instance, source, index })));
  const outerMoves = moves.filter(move => !isInsideInstance(move.instance));
  const nestedMoves = moves.filter(move => isInsideInstance(move.instance));
  const orderedMoves = [ ...outerMoves, ...nestedMoves ];
  const counts: ReplacementCounts = { replacedCount: 0, failedCount: 0 };
  for (const { instance, source, index } of orderedMoves) {
    try {
      const previousSpriteName = parseSpriteName(source.component.name);
      await moveSpriteInstance(instance, copies[index], previousSpriteName, spriteNames[index]);
      counts.replacedCount += 1;
    } catch {
      counts.failedCount += 1;
    }
  }
  return counts;
}

/**
 * Prepares the graphics for the atlas: every graphic (and background or masked stand-in) is identified,
 * and identical graphics are grouped to share one sprite.
 * @param collection - The collected graphics.
 * @param standInLayers - The layers standing in for frame backgrounds and masked content.
 * @returns The groups of identical graphics.
 */
async function prepareGraphicGroups(collection: ExtractionCollection, standInLayers: SceneNode[]): Promise<GraphicData[][]> {
  const layers = [ ...standInLayers, ...collection.graphics ];
  const graphics = await identifyGraphics(layers);
  const groups = groupByKey(graphics, graphic => graphic.key);
  return groups;
}

/**
 * Replaces every graphic with an instance of its sprite.
 * @param groups - The groups of identical graphics.
 * @param sprites - The sprites, one for each group.
 * @param spriteNames - The sprite names, one for each group.
 * @returns The counts of replaced and failed graphics.
 */
function replaceGraphics(groups: GraphicData[][], sprites: ComponentNode[], spriteNames: string[]): ReplacementCounts {
  const counts: ReplacementCounts = { replacedCount: 0, failedCount: 0 };
  groups.forEach((group, index) => {
    group.forEach(({ layer }) => {
      try {
        replaceGraphicWithInstance(layer, sprites[index], spriteNames[index]);
        counts.replacedCount += 1;
      } catch {
        counts.failedCount += 1;
      }
    });
  });
  return counts;
}

/**
 * Creates the new atlas from the sprites, names it, packs it and places it next to the GUI components.
 * @param sprites - The sprites.
 * @param roots - The GUI components.
 * @param atlasName - The atlas name; by default it is named after the GUI components.
 * @returns The atlas.
 */
function createPulledAtlas(sprites: ComponentNode[], roots: SceneNode[], atlasName?: string): ComponentSetNode {
  const rootNames = roots.map(root => root.name);
  const atlas = createAtlasLayer(sprites);
  atlas.name = atlasName ?? resolvePulledAtlasName(rootNames);
  packSpritesBySize(atlas);
  placeAtlas(atlas, roots);
  return atlas;
}

/**
 * Makes the sprites of the new atlas: a copy of each sprite in use, then one sprite for each group of identical graphics.
 * The temporary stand-in layers are removed once the sprites are made, even if a step fails.
 * @param spriteSources - The sprites in use, with their instances.
 * @param collection - The collected graphics.
 * @param standIns - The stand-ins for frame backgrounds and masked content.
 * @returns The sprite copies and graphic sprites with their names, and the graphic groups they were made from.
 */
async function createAtlasSprites(spriteSources: SpriteSource[], collection: ExtractionCollection, standIns: GraphicStandIns): Promise<AtlasSprites> {
  try {
    const graphicGroups = await prepareGraphicGroups(collection, standIns.layers);
    const sourceNames = spriteSources.map(source => parseSpriteName(source.component.name));
    const graphicNames = graphicGroups.map(([ first ]) => convertLayerNameToSpriteName(first.layer.name));
    const spriteNames = resolveUniqueNames([ ...sourceNames, ...graphicNames ]);
    const copyNames = spriteNames.slice(0, spriteSources.length);
    const graphicSpriteNames = spriteNames.slice(spriteSources.length);
    const copies = spriteSources.map((source, index) => copySprite(source.component, copyNames[index]));
    const graphicSprites = graphicGroups.map(([ first ], index) => createSpriteFromGraphic(first.layer, graphicSpriteNames[index]));
    return { graphicGroups, copies, copyNames, graphicSprites, graphicSpriteNames };
  } finally {
    removeTemporaryLayers(standIns.temporaryLayers);
  }
}

/**
 * Pulls an atlas out of GUI components. Every sprite they use is copied into the new atlas and every graphic becomes a sprite of it
 * (identical graphics share one sprite). The GUI is left as it is, unless asked to switch it to the atlas: then sprite instances move to the copies
 * and graphics are replaced by instances of their sprites.
 * @param roots - The selected GUI layers or game objects: frames, components, instances or graphics.
 * @param options - The atlas name (by default the name of the single GUI component, otherwise "atlas"); whether instances are followed into
 * their main components (only the variant in use), so that every graphic ends up in the atlas (off for temporary export copies, where switching
 * the main components would change the document); and whether the GUI is switched to the atlas (only for temporary export copies).
 * @returns The report of what was done.
 */
export async function pullAtlasOutOfGUI(roots: SceneNode[], options: PullAtlasOptions = {}): Promise<AtlasExtractionReport> {
  const { atlasName, followInstances = true, switchesLayersToAtlas = false } = options;
  const collection = await collectGraphics(roots, followInstances);
  const spriteSources = await resolveSpriteSources(collection.spriteInstances);
  const standIns = createGraphicStandIns(collection, switchesLayersToAtlas);
  const { graphicGroups, copies, copyNames, graphicSprites, graphicSpriteNames } = await createAtlasSprites(spriteSources, collection, standIns);
  const sprites = [ ...copies, ...graphicSprites ];
  let atlas: WithNull<ComponentSetNode> = null;
  let moveCounts: ReplacementCounts = { replacedCount: 0, failedCount: 0 };
  let replaceCounts: ReplacementCounts = { replacedCount: 0, failedCount: 0 };
  if (sprites.length) {
    atlas = createPulledAtlas(sprites, roots, atlasName);
  }
  if (atlas && switchesLayersToAtlas) {
    moveCounts = await moveSpriteInstances(spriteSources, copies, copyNames);
    replaceCounts = replaceGraphics(graphicGroups, graphicSprites, graphicSpriteNames);
  }
  const { skippedInstanceCount, skippedMaskedCount } = collection;
  const failedCount = moveCounts.failedCount + replaceCounts.failedCount;
  return {
    atlas,
    spriteCount: sprites.length,
    replacedCount: replaceCounts.replacedCount,
    movedSpriteCount: copies.length,
    movedInstanceCount: moveCounts.replacedCount,
    skippedInstanceCount,
    skippedMaskedCount,
    failedCount,
  };
}
