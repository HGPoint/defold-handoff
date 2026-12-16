/**
 * Pulls a new atlas out of GUI layers: copies the sprites they use and turns their graphics into sprites.
 * @packageDocumentation
 */

import { createAtlasLayer, createSpriteLayer, packSpritesBySize } from "utilities/atlas";
import { convertLayerNameToSpriteName, createGraphicKey, groupByKey, hashBytes, hasNonPlainVisuals, resolveMovedInstanceName, resolvePulledAtlasName, resolveUniqueNames } from "utilities/atlasExtractionPlan";
import { copyMissingPluginData, removeTemporaryLayers } from "utilities/exportCopies";
import { findMainFigmaComponent, isFigmaBox, isFigmaSceneNode, isFigmaComponent, isFigmaComponentInstance, isFigmaFrame, isFigmaGroup, isFigmaRectangle, isFigmaSlice, isFigmaSlot, isFigmaText, isLayerSprite } from "utilities/figma";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { isSlice9PlaceholderLayer, isSlice9ServiceLayer } from "utilities/slice9";
import { parseSpriteName } from "utilities/spriteName";

/**
 * Graphic layer with its identity key.
 */
type GraphicData = {
  layer: SceneNode,
  key: string,
}

/**
 * Sprite component with the instances using it.
 */
type SpriteSource = {
  component: ComponentNode,
  instances: InstanceNode[],
}

/**
 * Counts of replaced and failed layers.
 */
type ReplacementCounts = {
  replacedCount: number,
  failedCount: number,
}

/**
 * Graphics, sprite instances and skip counts collected for a pull-out.
 */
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

/**
 * Pull-out options.
 */
type PullAtlasOptions = {
  atlasName?: string,
  followInstances?: boolean,
  switchesLayersToAtlas?: boolean,
}

/**
 * Layers rendered in place of backgrounds and masked content.
 */
type GraphicStandIns = {
  layers: SceneNode[],
  temporaryLayers: SceneNode[],
}

/**
 * Sprites made for the new atlas.
 */
type AtlasSprites = {
  graphicGroups: GraphicData[][],
  copies: ComponentNode[],
  copyNames: string[],
  graphicSprites: ComponentNode[],
  graphicSpriteNames: string[],
}

/**
 * Node types treated as vector shapes.
 */
const SHAPE_TYPES: readonly NodeType[] = [ "VECTOR", "ELLIPSE", "POLYGON", "STAR", "LINE", "BOOLEAN_OPERATION" ];

/**
 * Node types that are never graphics.
 */
const NON_GRAPHIC_TYPES: readonly NodeType[] = [ "TEXT", "FRAME", "COMPONENT", "INSTANCE", "SLICE", "SLOT" ];

/**
 * Gap between the GUI and the new atlas.
 */
const ATLAS_OFFSET = 200;

/**
 * Checks whether a layer is a vector shape.
 * @param layer - Layer to check.
 * @returns Whether the layer is a shape.
 */
function isShapeLayer(layer: SceneNode): boolean {
  return SHAPE_TYPES.includes(layer.type);
}

/**
 * Checks whether a group holds only graphics, making it one sprite.
 * @param group - Group to check.
 * @returns Whether the group is a pure graphic.
 */
function isGraphicGroup(group: GroupNode): boolean {
  const nonGraphicLayer = group.findOne(layer => NON_GRAPHIC_TYPES.includes(layer.type));
  return !nonGraphicLayer;
}

/**
 * Checks whether a rectangle needs a sprite (image or gradient fill, stroke or effect).
 * @param rectangle - Rectangle to check.
 * @returns Whether the rectangle is a graphic.
 */
function isGraphicRectangle(rectangle: RectangleNode): boolean {
  return hasNonPlainVisuals(rectangle);
}

/**
 * Checks whether a frame's own background needs a sprite.
 * @param layer - Frame or component to check.
 * @returns Whether the background is a graphic.
 */
function hasGraphicBackground(layer: FrameNode | ComponentNode): boolean {
  return hasNonPlainVisuals(layer);
}

/**
 * Checks whether a container holds a mask.
 * @param layer - Container to check.
 * @returns Whether a direct child is a mask.
 */
function hasMaskChild(layer: ChildrenMixin): boolean {
  return layer.children.some(child => "isMask" in child && child.isMask);
}

/**
 * Checks whether a layer and its ancestors up to the root are visible.
 * @param layer - Layer to check.
 * @param root - Search root.
 * @returns Whether the layer is shown.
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
 * Collects the graphics and backgrounds inside a container.
 * @param container - Container to walk.
 * @param collection - Collection to fill.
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
 * Checks whether a container holds only graphics, so it can be flattened.
 * @param container - Container to check.
 * @returns Whether the container holds only graphics.
 */
function holdsOnlyGraphics(container: SceneNode & ChildrenMixin): boolean {
  const nonGraphicLayer = container.findOne(layer => NON_GRAPHIC_TYPES.includes(layer.type));
  return !nonGraphicLayer;
}

/**
 * Collects a masked container, flattening it to one sprite when possible.
 * @param container - Container with a mask.
 * @param collection - Collection to fill.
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
 * Finds the page a layer is on.
 * @param layer - Layer.
 * @returns Page, or null.
 */
function findLayerPage(layer: BaseNode): WithNull<PageNode> {
  let current: WithNull<BaseNode> = layer;
  while (current && current.type !== "PAGE") {
    current = current.parent;
  }
  return current;
}

/**
 * Loads the page a layer is on.
 * @param layer - Layer.
 */
async function loadLayerPage(layer: BaseNode) {
  const page = findLayerPage(layer);
  if (page) {
    await page.loadAsync();
  }
}

/**
 * Collects a sprite instance to move to the new atlas.
 * @param instance - Sprite instance.
 * @param collection - Collection to fill.
 */
function collectSpriteInstance(instance: InstanceNode, collection: ExtractionCollection) {
  if (collection.collectsSprites) {
    collection.spriteInstances.push(instance);
  }
}

/**
 * Collects every visible sprite instance inside a layer.
 * @param layer - Layer to search.
 * @param collection - Collection to fill.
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
 * Gets an instance's main component.
 * @param instance - Component instance.
 * @returns Main component, or null for library components.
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
 * Collects the graphics of an instance's main component, once.
 * @param instance - Component instance.
 * @param collection - Collection to fill.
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
 * Collects the graphics and sprite instances of a layer.
 * @param layer - Layer to inspect.
 * @param collection - Collection to fill.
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
 * Collects the graphics of a layer included in the pull-out.
 * @param layer - Layer to inspect.
 * @param collection - Collection to fill.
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
 * Collects a sprite instance, or follows another instance into its component.
 * @param layer - Instance.
 * @param collection - Collection to fill.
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
 * Follows nested instances into their components, covering swapped instances.
 * @param instance - Instance.
 * @param collection - Collection to fill.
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
 * Collects a frame's background and graphics.
 * @param layer - Frame or component.
 * @param collection - Collection to fill.
 */
async function collectBoxGraphics(layer: FrameNode | ComponentNode, collection: ExtractionCollection) {
  if (hasGraphicBackground(layer)) {
    collection.backgrounds.push(layer);
  }
  await collectContainerGraphics(layer, collection);
}

/**
 * Collects a group as one graphic, or walks its children.
 * @param group - Group.
 * @param collection - Collection to fill.
 */
async function collectGroupGraphics(group: GroupNode, collection: ExtractionCollection) {
  if (isGraphicGroup(group)) {
    collection.graphics.push(group);
  } else {
    await collectContainerGraphics(group, collection);
  }
}

/**
 * Creates a rectangle with a frame's visuals and size.
 * @param frame - Source frame.
 * @returns Rectangle.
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
 * Moves a frame's visuals to a rectangle at its bottom.
 * @param frame - Source frame.
 * @returns Rectangle.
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
 * Renders a layer to PNG, showing it if hidden.
 * @param layer - Layer to render.
 * @returns PNG bytes.
 */
async function renderLayer(layer: SceneNode): Promise<Uint8Array> {
  const hiddenLayers = showLayerAndAncestors(layer);
  const bytes = await layer.exportAsync({ format: "PNG" });
  hideLayers(hiddenLayers);
  return bytes;
}

/**
 * Temporarily shows a layer and its hidden ancestors.
 * @param layer - Layer.
 * @returns Layers to hide again.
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
 * Hides layers.
 * @param layers - Layers to hide.
 */
function hideLayers(layers: SceneNode[]) {
  layers.forEach(layer => { layer.visible = false; });
}

/**
 * Gets a layer's render bounds, showing it if hidden.
 * @param layer - Layer to measure.
 * @returns Bounds, or null if nothing renders.
 */
function measureLayer(layer: SceneNode): WithNull<Rect> {
  const hiddenLayers = showLayerAndAncestors(layer);
  const bounds = "absoluteRenderBounds" in layer ? layer.absoluteRenderBounds : null;
  hideLayers(hiddenLayers);
  return bounds;
}

/**
 * Identifies a graphic by its rendered size and image.
 * @param layer - Graphic layer.
 * @returns Graphic data, or null if nothing renders.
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
 * Creates a sprite from a graphic.
 * @param graphic - Source graphic.
 * @param spriteName - Sprite name.
 * @returns Sprite.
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
 * Copies a graphic's placement to the instance replacing it.
 * @param instance - Sprite instance.
 * @param graphic - Replaced graphic.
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
 * Moves an instance so its image matches the replaced graphic.
 * @param instance - Sprite instance.
 * @param targetBounds - Replaced graphic's render bounds.
 */
function alignInstance(instance: InstanceNode, targetBounds: Rect) {
  const instanceBounds = measureLayer(instance);
  if (instanceBounds) {
    instance.x += targetBounds.x - instanceBounds.x;
    instance.y += targetBounds.y - instanceBounds.y;
  }
}

/**
 * Names a replacement instance after its sprite, keeping the skip prefix.
 * @param graphicName - Replaced graphic's name.
 * @param spriteName - Sprite name.
 * @returns Instance name.
 */
function resolveReplacementName(graphicName: string, spriteName: string): string {
  const { autoskip } = PROJECT_CONFIG;
  const isSkipped = !!autoskip && graphicName.startsWith(autoskip);
  return isSkipped ? `${autoskip}${spriteName}` : spriteName;
}

/**
 * Replaces a graphic with an instance of its sprite.
 * @param graphic - Graphic to replace.
 * @param sprite - Sprite.
 * @param spriteName - Instance name.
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
 * Places an atlas to the right of the GUI.
 * @param atlas - Atlas.
 * @param roots - GUI layers.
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
 * Collects the graphics of GUI layers.
 * @param roots - GUI layers.
 * @param followInstances - Whether to follow instances into their components.
 * @returns Collection.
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
 * Collects the graphics of a selected layer.
 * @param root - Selected layer.
 * @param collection - Collection to fill.
 */
async function collectRootGraphics(root: SceneNode, collection: ExtractionCollection) {
  if (isFigmaFrame(root) || isFigmaComponent(root)) {
    await collectBoxGraphics(root, collection);
  } else {
    await collectLayerGraphics(root, collection);
  }
}

/**
 * Groups a masked frame's content.
 * @param container - Frame or component with masked graphics.
 * @returns Group.
 */
function groupMaskedContent(container: FrameNode | ComponentNode): GroupNode {
  const content = [ ...container.children ];
  const group = figma.group(content, container);
  group.name = `${container.name}_masked`;
  return group;
}

/**
 * Copies a masked frame to the current page.
 * @param container - Frame or component with masked graphics.
 * @returns Copy.
 */
function copyMaskedContainer(container: FrameNode | ComponentNode): FrameNode | ComponentNode {
  const copy = container.clone();
  figma.currentPage.appendChild(copy);
  copy.visible = true;
  return copy;
}

/**
 * Turns backgrounds and masked content into renderable layers.
 * @param collection - Collection.
 * @param switchesLayersToAtlas - Whether the GUI is switched to the atlas in place.
 * @returns Stand-ins and temporary layers.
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
 * Identifies graphics, dropping those that render nothing.
 * @param layers - Graphic layers.
 * @returns Graphics.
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
 * Groups sprite instances by their sprite.
 * @param instances - Sprite instances.
 * @returns Sprites with their instances.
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
 * Copies a sprite with its settings.
 * @param component - Sprite to copy.
 * @param spriteName - New name.
 * @returns Copy.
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
 * Checks whether a layer is inside an instance.
 * @param layer - Layer.
 * @returns Whether an ancestor is an instance.
 */
function isInsideInstance(layer: SceneNode): boolean {
  let current: WithNull<BaseNode> = layer.parent;
  while (current && !isFigmaComponentInstance(current)) {
    current = current.parent;
  }
  return !!current;
}

/**
 * Switches a sprite instance to a sprite copy.
 * @param instance - Sprite instance.
 * @param sprite - Sprite copy.
 * @param previousSpriteName - Old sprite name.
 * @param spriteName - New sprite name.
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
 * Switches sprite instances to their copies.
 * @param sources - Sprites with their instances.
 * @param copies - Sprite copies, in order.
 * @param spriteNames - Copy names, in order.
 * @returns Moved and failed counts.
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
 * Identifies graphics and groups identical ones.
 * @param collection - Collection.
 * @param standInLayers - Stand-in layers.
 * @returns Groups of identical graphics.
 */
async function prepareGraphicGroups(collection: ExtractionCollection, standInLayers: SceneNode[]): Promise<GraphicData[][]> {
  const layers = [ ...standInLayers, ...collection.graphics ];
  const graphics = await identifyGraphics(layers);
  const groups = groupByKey(graphics, graphic => graphic.key);
  return groups;
}

/**
 * Replaces graphics with instances of their sprites.
 * @param groups - Groups of identical graphics.
 * @param sprites - Sprites, one per group.
 * @param spriteNames - Sprite names, one per group.
 * @returns Replaced and failed counts.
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
 * Creates, packs and places the new atlas.
 * @param sprites - Sprites.
 * @param roots - GUI layers.
 * @param atlasName - Atlas name; defaults to the GUI name.
 * @returns Atlas.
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
 * Makes the new atlas's sprites: copies of used sprites and one per graphic group.
 * @param spriteSources - Used sprites with their instances.
 * @param collection - Collection.
 * @param standIns - Stand-ins.
 * @returns Sprites and names.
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
 * Pulls a new atlas out of GUI layers.
 * @param roots - Selected GUI layers or game objects.
 * @param options - Atlas name, instance following and GUI switching.
 * @returns Pull-out report.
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
