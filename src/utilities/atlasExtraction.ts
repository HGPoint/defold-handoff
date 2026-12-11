/**
 * Pulls an atlas out of GUI components: every graphic inside them (vectors, shapes, groups of shapes, image or gradient
 * rectangles and frame backgrounds) becomes a sprite of a new atlas, and an instance of that sprite takes the graphic's place.
 * @packageDocumentation
 */

import { createAtlasLayer, createSpriteLayer, packSpritesBySize } from "utilities/atlas";
import { convertLayerNameToSpriteName, createGraphicKey, groupByKey, hashBytes, hasNonPlainVisuals, resolvePulledAtlasName, resolveUniqueNames } from "utilities/atlasExtractionPlan";
import { isLayerSkipped } from "utilities/data";
import { isFigmaBox, isFigmaComponentInstance, isFigmaGroup, isFigmaRectangle, isFigmaSlice, isFigmaSlot, isFigmaText, isLayerSprite } from "utilities/figma";
import { isSlice9ServiceLayer } from "utilities/slice9";

type GraphicData = {
  layer: SceneNode,
  key: string,
}

type ExtractionCollection = {
  graphics: SceneNode[],
  backgrounds: (FrameNode | ComponentNode)[],
  skippedInstanceCount: number,
  skippedMaskedCount: number,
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
 * Collects the graphics and frame backgrounds of a container, walking into frames, non-graphic groups and slots.
 * Component instances are skipped (their content belongs to their main components).
 * @param container - The container to walk.
 * @param collection - The collection being filled.
 */
async function collectContainerGraphics(container: SceneNode & ChildrenMixin, collection: ExtractionCollection) {
  if (hasMaskChild(container)) {
    collection.skippedMaskedCount += container.children.length;
  } else {
    for (const child of container.children) {
      await collectLayerGraphics(child, collection);
    }
  }
}

/**
 * Collects the graphics of a single layer. Skipped layers, slice9 helpers, text and slices are ignored.
 * @param layer - The layer to inspect.
 * @param collection - The collection being filled.
 */
async function collectLayerGraphics(layer: SceneNode, collection: ExtractionCollection) {
  const isIgnored = isLayerSkipped(layer) || isSlice9ServiceLayer(layer) || isFigmaText(layer) || isFigmaSlice(layer);
  if (!isIgnored) {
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
    const isSprite = await isLayerSprite(layer);
    collection.skippedInstanceCount += isSprite ? 0 : 1;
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
 * Copies the frame's own visuals to a new rectangle placed as the frame's bottom layer, stretched to it, and clears them from the frame.
 * The rectangle is then pulled out like any other graphic.
 * @param frame - The frame whose background is moved.
 * @returns The background rectangle.
 */
function moveBackgroundToRectangle(frame: FrameNode | ComponentNode): RectangleNode {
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
  const { visible } = layer;
  layer.visible = true;
  const bytes = await layer.exportAsync({ format: "PNG" });
  layer.visible = visible;
  return bytes;
}

/**
 * Resolves the render bounds of the layer (shown for the moment if it is hidden).
 * @param layer - The layer to measure.
 * @returns The absolute render bounds, or null if the layer renders nothing.
 */
function measureLayer(layer: SceneNode): WithNull<Rect> {
  const { visible } = layer;
  layer.visible = true;
  const bounds = "absoluteRenderBounds" in layer ? layer.absoluteRenderBounds : null;
  layer.visible = visible;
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
    instance.name = spriteName;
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
async function collectGraphics(roots: (FrameNode | ComponentNode)[]): Promise<ExtractionCollection> {
  const collection: ExtractionCollection = { graphics: [], backgrounds: [], skippedInstanceCount: 0, skippedMaskedCount: 0 };
  for (const root of roots) {
    await collectBoxGraphics(root, collection);
  }
  return collection;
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
 * Pulls an atlas out of GUI components. Identical graphics share one sprite.
 * @param roots - The GUI components (frames or main components; instances cannot be changed and are not accepted).
 * @param atlasName - The atlas name; by default the name of the single GUI component, otherwise "atlas".
 * @returns The report of what was done.
 */
export async function pullAtlasOutOfGUI(roots: (FrameNode | ComponentNode)[], atlasName?: string): Promise<AtlasExtractionReport> {
  const collection = await collectGraphics(roots);
  const backgroundRectangles = collection.backgrounds.map(moveBackgroundToRectangle);
  const layers = [ ...backgroundRectangles, ...collection.graphics ];
  const graphics = await identifyGraphics(layers);
  const groups = groupByKey(graphics, graphic => graphic.key);
  const baseNames = groups.map(([ first ]) => convertLayerNameToSpriteName(first.layer.name));
  const spriteNames = resolveUniqueNames(baseNames);
  const sprites = groups.map(([ first ], index) => createSpriteFromGraphic(first.layer, spriteNames[index]));
  let atlas: WithNull<ComponentSetNode> = null;
  let replacedCount = 0;
  let failedCount = 0;
  if (sprites.length) {
    const rootNames = roots.map(root => root.name);
    atlas = createAtlasLayer(sprites);
    atlas.name = atlasName ?? resolvePulledAtlasName(rootNames);
    packSpritesBySize(atlas);
    placeAtlas(atlas, roots);
    groups.forEach((group, index) => {
      group.forEach(({ layer }) => {
        try {
          replaceGraphicWithInstance(layer, sprites[index], spriteNames[index]);
          replacedCount += 1;
        } catch {
          failedCount += 1;
        }
      });
    });
  }
  const { skippedInstanceCount, skippedMaskedCount } = collection;
  return { atlas, spriteCount: sprites.length, replacedCount, skippedInstanceCount, skippedMaskedCount, failedCount };
}
