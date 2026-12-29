/**
 * Atlas and sprite layer operations, plus atlas pipelines.
 * @packageDocumentation
 */

import config from "config/config.json";
import { exportAtlasData } from "utilities/atlasExport";
import { packItemsBySize, packItemsInRows } from "utilities/atlasPacking";
import { serializeAtlasData } from "utilities/atlasSerialization";
import { completeAtlasData, ensureAtlasLayer, extractAtlasOriginalData, updateAtlasData } from "utilities/atlasUpdate";
import { findSectionWithContextData } from "utilities/context";
import { findMainFigmaComponent, getPluginData, isFigmaComponentSet, isFigmaRemoved, isFigmaSceneNode, isFigmaSlice, isFigmaText, isLayerAtlas, isLayerContextSection, layerSorterByName, lockFigmaLayer, removePluginData, setPluginData } from "utilities/figma";
import { editUnlocked } from "utilities/layer";
import { reorderChildrenInLayersPanel } from "utilities/layerOrder";
import { vector4 } from "utilities/math";
import { calculateTransformedRectangleBounds, isIdentityLinearTransform, moveLinearTransformToChild, removeLinearTransform, translateTransform } from "utilities/transform";

/**
 * Smallest side of a frame wrapping a rotated or flipped sprite source.
 */
const MIN_SPRITE_WRAPPER_SIZE = 0.01;

/**
 * Pipeline that turns atlas layers into export data.
 */
export const ATLAS_EXPORT_PIPELINE: TransformPipeline<AtlasExportPipelineData, AtlasData> = {
  transform: exportAtlasData,
};

/**
 * Pipeline that serializes atlas export data.
 */
export const ATLAS_SERIALIZATION_PIPELINE: TransformPipeline<AtlasData, SerializedAtlasData> = {
  transform: serializeAtlasData,
};

/**
 * Pipeline that applies UI edits to atlas layers.
 */
export const ATLAS_UPDATE_PIPELINE: UpdatePipeline<PluginAtlasData> = {
  ensureLayer: ensureAtlasLayer,
  extractOriginalData: extractAtlasOriginalData,
  beforeUpdate: completeAtlasData,
  update: updateAtlasData,
};

/**
 * Checks whether an atlas is a document atlas.
 * @param layer - Atlas to check.
 * @returns Whether the atlas is a static atlas.
 */
export function isAtlasStatic(layer: AtlasLayer): layer is ComponentSetNode {
  return !isAtlasDynamic(layer);
}

/**
 * Checks whether an atlas is generated at export time.
 * @param layer - Atlas to check.
 * @returns Whether the atlas is a dynamic atlas.
 */
export function isAtlasDynamic(layer: AtlasLayer): layer is DynamicAtlas {
  return "name" in layer && "images" in layer && Array.isArray(layer.images);
}

/**
 * Counts the sprites of the atlas.
 * @param atlas - Atlas to count sprites for.
 * @returns Number of sprites in the atlas.
 */
export function countAtlasSprites(atlas: AtlasLayer): number {
  return isAtlasStatic(atlas) ? atlas.children.length : atlas.images.length;
}

/**
 * Reads atlas data from a layer, filling in defaults.
 * @param layer - Atlas layer.
 * @returns Atlas data.
 */
export function getAtlasPluginData(layer: ComponentSetNode): PluginAtlasData {
  const pluginData = getPluginData(layer, "defoldAtlas");
  const id = pluginData?.id || layer.id;
  return {
    ...config.atlasDefaultSpecialValues,
    ...pluginData,
    id,
  };
}

/**
 * Checks whether an atlas may be exported. Generated atlases always are.
 * @param atlas - Atlas to check.
 * @returns Whether the atlas is not marked Don't Export.
 */
export function isAtlasExported(atlas: AtlasLayer): boolean {
  let exported = true;
  if (isAtlasStatic(atlas)) {
    const { exclude } = getAtlasPluginData(atlas);
    exported = !exclude;
  }
  return exported;
}

/**
 * Gets an atlas name.
 * @param atlas - Atlas to resolve the name for.
 * @returns Atlas name.
 */
export function resolveAtlasName(atlas: AtlasLayer) {
  if (isAtlasDynamic(atlas)) {
    return atlas.name;
  }
  const contextSection = findSectionWithContextData(atlas);
  if (contextSection) {
    const atlasContextData = getPluginData(contextSection, "defoldSection");
    if (atlasContextData?.jumbo) {
      return atlasContextData.jumbo;
    }
  }
  return atlas.name;
}

/**
 * Checks whether an atlas is left out of bundles by its own settings.
 * @param atlas - Atlas to check.
 * @returns Whether the atlas is left out of bundles.
 */
function isAtlasLeftOutOfBundles(atlas: ComponentSetNode): boolean {
  const atlasData = getPluginData(atlas, "defoldAtlas");
  return atlasData?.ignore ?? false;
}

/**
 * Finds the exported atlases of a combined (jumbo) atlas section.
 * @param section - Jumbo atlas section.
 * @returns Atlases packed into the combined atlas.
 */
function findExportedSectionAtlases(section: SectionNode): ComponentSetNode[] {
  const sectionAtlases = section.children.filter((child): child is ComponentSetNode => isFigmaSceneNode(child) && isLayerAtlas(child));
  return sectionAtlases.filter((atlas) => !isAtlasLeftOutOfBundles(atlas));
}

/**
 * Finds atlas layers referenced by texture data.
 * @param textureAtlasesData - Texture data.
 * @returns Atlases.
 */
export async function findAtlases(textureAtlasesData: (FigmaNodeId | TextureDynamicAtlasSpritesData)[]): Promise<AtlasLayer[]> {
  const atlases = [];
  for (const textureAtlasData of textureAtlasesData) {
    if (typeof textureAtlasData === "string") {
      const layer = await figma.getNodeByIdAsync(textureAtlasData);
      if (layer) {
        if (isLayerAtlas(layer)) {
          atlases.push(layer);
        } else if (isLayerContextSection(layer)) {
          const sectionData = getPluginData(layer, "defoldSection");
          if (sectionData?.jumbo) {
            const exportedAtlases = findExportedSectionAtlases(layer);
            atlases.push(...exportedAtlases);
          }
        }
      }
    } else {
      const dynamicAtlas = {
        name: textureAtlasData.atlasName,
        images: [] as (SliceNode | TextNode)[],
      };
      for (const id of textureAtlasData.ids) {
        const layer = await figma.getNodeByIdAsync(id);
        if (layer && (isFigmaSlice(layer) || isFigmaText(layer))) {
          dynamicAtlas.images.push(layer);
        }
      }
      atlases.push(dynamicAtlas);
    }
  }
  return atlases;
}

/**
 * Collects atlas ids from texture data.
 * @param textures - Texture data.
 * @returns Atlas ids.
 */
export function reduceAtlasIdsFromResources(textures: TextureResourceData) {
  return Object.values(textures).reduce(atlasIdReducer, [] as (FigmaNodeId | TextureDynamicAtlasSpritesData)[]);
}

/**
 * Adds a texture's atlas id to the list.
 * @param textures - Collected atlas ids.
 * @param texture - Texture entry.
 * @returns Collected atlas ids.
 */
function atlasIdReducer(textures: (FigmaNodeId | TextureDynamicAtlasSpritesData)[], texture: TextureAtlasData) {
  if ("id" in texture && !texture.ignore) {
    textures.push(texture.id);
  }
  if ("sprites" in texture) {
    textures.push(texture.sprites);
  }
  return textures;
}

/**
 * Creates an atlas component set from sprites.
 * @param sprites - Sprites to create the atlas from.
 * @returns Atlas layer.
 */
export function createAtlasLayer(sprites: ComponentNode[]) {
  const atlas = figma.combineAsVariants(sprites, figma.currentPage);
  atlas.name = "atlas";
  createAtlasData(atlas);
  styleAtlas(atlas);
  fitAtlas(atlas);
  return atlas;
}

/**
 * Stores default atlas data on a layer.
 * @param layer - Atlas layer.
 */
function createAtlasData(layer: ComponentSetNode) {
  const data = {
    ...config.atlasDefaultSpecialValues,
    id: layer.id
  };
  const atlasData = { defoldAtlas: data };
  setPluginData(layer, atlasData);
}

/**
 * Restores atlas data on a layer, if possible.
 * @param layer - Atlas to restore the data for.
 */
export function tryRestoreAtlasLayer(layer: SceneNode) {
  if (isFigmaComponentSet(layer)) {
    createAtlasData(layer);
  }
}

/**
 * Removes atlas data from a layer.
 * @param layer - Atlas to remove the plugin data from.
 */
export function removeAtlas(layer: DataLayer) {
  removePluginData(layer, "defoldAtlas");
}

/**
 * Styles an atlas layer.
 * @param atlas - Atlas to style.
 */
async function styleAtlas(atlas: ComponentSetNode) {
  editUnlocked(atlas, () => { atlas.clipsContent = false; });
  await createAtlasBackground(atlas);
}

/**
 * Adds a checkered background to an atlas.
 * @param atlas - Atlas to create the background for.
 */
async function createAtlasBackground(atlas: ComponentSetNode) {
  const frame = figma.createFrame();
  frame.resize(2, 2);
  frame.fills = [{ type: "SOLID", color: { r: 0.70, g: 0.73, b: 0.75 } }];
  const rectTopLeft = figma.createRectangle();
  rectTopLeft.resize(1, 1);
  rectTopLeft.fills = [{ type: "SOLID", color: { r: 0.56, g: 0.57, b: 0.59 } }];
  rectTopLeft.x = 0;
  rectTopLeft.y = 0;
  frame.appendChild(rectTopLeft);
  const rectBottomRight = figma.createRectangle();
  rectBottomRight.resize(1, 1);
  rectBottomRight.fills = [{ type: "SOLID", color: { r: 0.56, g: 0.57, b: 0.59 } }];
  rectBottomRight.x = 1;
  rectBottomRight.y = 1;
  frame.appendChild(rectBottomRight);
  const bytes = await frame.exportAsync({ format: "PNG" });
  const fillImage = figma.createImage(bytes);
  const backgroundFill: ImagePaint = { type: "IMAGE", scaleMode: "TILE", scalingFactor: 15, imageHash: fillImage.hash };
  editUnlocked(atlas, () => { atlas.fills = [ backgroundFill ]; });
  frame.remove();
}

/**
 * Fixes an atlas's look and size, without its sprites.
 * @param layer - Atlas to fix.
 */
export async function fixAtlas(layer: ComponentSetNode): Promise<void> {
  fitAtlas(layer);
  await styleAtlas(layer);
}

/**
 * Fits an atlas to its sprites, locked or not.
 * @param atlas - Atlas to fit.
 */
export function fitAtlas(atlas: ComponentSetNode) {
  editUnlocked(atlas, fitUnlockedAtlas);
}

/**
 * Fits an unlocked atlas to its sprites.
 * @param atlas - Atlas to fit.
 */
function fitUnlockedAtlas(atlas: ComponentSetNode) {
  fitAtlasBounds(atlas);
  fitAtlasSprites(atlas);
}

/**
 * Grows an atlas to cover its render bounds.
 * @param atlas - Atlas to resize.
 */
function fitAtlasBounds(atlas: ComponentSetNode) {
  const bounds = atlas.absoluteRenderBounds;
  if (bounds !== null) {
    const { width: atlasWidth, height: atlasHeight } = atlas;
    const { width, height } = bounds;
    const fittedWidth = width > atlasWidth ? width + config.atlasPadding : atlasWidth;
    const fittedHeight = height > atlasHeight ? height + config.atlasPadding : atlasHeight;
    atlas.resizeWithoutConstraints(fittedWidth, fittedHeight);
  }
}

/**
 * Moves sprites so none sit inside the atlas padding.
 * @param atlas - Atlas to adjust.
 */
function fitAtlasSprites(atlas: ComponentSetNode) {
  let closestX = Infinity;
  let closestY = Infinity;
  for (const sprite of atlas.children) {
    const { x, y } = sprite;
    if (x < config.atlasPadding && x < closestX) {
      closestX = x;
    }
    if (y < config.atlasPadding && y < closestY) {
      closestY = y;
    }
  }
  const shiftX = closestX < Infinity ? config.atlasPadding - closestX : 0;
  const shiftY = closestY < Infinity ? config.atlasPadding - closestY : 0;
  if (closestX || closestY) {
    for (const sprite of atlas.children) {
      sprite.x += shiftX;
      sprite.y += shiftY;
    }
  }
}

/**
 * Duplicates an atlas beside the original.
 * @param atlas - Atlas to copy.
 * @returns Copy.
 */
export function copyAtlas(atlas: ComponentSetNode) {
  const atlasCopy = atlas.clone();
  const { parent } = atlas;
  if (parent) {
    parent.appendChild(atlasCopy);
    const { name, width, x } = atlas;
    atlasCopy.name = `Copy of ${name}`;
    atlasCopy.x = x + width + 100;
  }
  return atlasCopy;
}

/**
 * Creates sprite components from layers.
 * @param layers - Layers to create the sprites from.
 * @returns Sprites.
 */
export function createSpriteLayers(layers: SceneNode[]) {
  return layers.map(createSpriteLayer);
}

/**
 * Wraps a rotated or flipped layer in an axis-aligned frame, so the sprite made from it has no rotation or flip of its own. Instances never show their main component's own transform, while its export does, so a transformed sprite would look different in Figma and in Defold.
 * @param layer - Layer to make a sprite from.
 * @returns The layer, or the frame wrapping it.
 */
function ensureUntransformedSpriteSource(layer: SceneNode): SceneNode {
  const { relativeTransform } = layer;
  const isTransformed = !isIdentityLinearTransform(relativeTransform);
  return isTransformed ? wrapTransformedSpriteSource(layer) : layer;
}

/**
 * Puts a rotated or flipped layer into a frame around its bounds, keeping where it is drawn.
 * @param layer - Rotated or flipped layer.
 * @returns Wrapping frame.
 */
function wrapTransformedSpriteSource(layer: SceneNode): FrameNode {
  const { parent, relativeTransform, width, height, name } = layer;
  const size = vector4(width, height, 0, 0);
  const bounds = calculateTransformedRectangleBounds(relativeTransform, size);
  const wrapper = figma.createFrame();
  wrapper.name = name;
  wrapper.fills = [];
  wrapper.clipsContent = false;
  if (parent) {
    const index = parent.children.indexOf(layer);
    parent.insertChild(index, wrapper);
  }
  if ("layoutPositioning" in layer && layer.layoutPositioning === "ABSOLUTE") {
    wrapper.layoutPositioning = "ABSOLUTE";
  }
  const wrapperWidth = Math.max(bounds.width, MIN_SPRITE_WRAPPER_SIZE);
  const wrapperHeight = Math.max(bounds.height, MIN_SPRITE_WRAPPER_SIZE);
  wrapper.resizeWithoutConstraints(wrapperWidth, wrapperHeight);
  wrapper.x = bounds.x;
  wrapper.y = bounds.y;
  wrapper.appendChild(layer);
  const wrappedTransform = translateTransform(relativeTransform, -bounds.x, -bounds.y);
  layer.relativeTransform = wrappedTransform;
  return wrapper;
}

/**
 * Creates a sprite component from a layer.
 * @param layer - Layer to create the sprite from.
 * @returns Sprite.
 */
export function createSpriteLayer(layer: SceneNode) {
  const trimData = layer.getPluginData("defoldSlice9Trim");
  const spriteSource = ensureUntransformedSpriteSource(layer);
  const sprite = figma.createComponentFromNode(spriteSource);
  if (trimData) {
    sprite.setPluginData("defoldSlice9Trim", trimData);
  }
  sprite.name = `Sprite=${sprite.name}`;
  sprite.fills = [];
  editUnlocked(sprite, fitSprite);
  lockSprite(sprite);
  return sprite;
}

/**
 * Adds sprites to an atlas.
 * @param atlas - Atlas to append the sprites to.
 * @param sprites - Sprites to append.
 */
export function appendSprites(atlas: ComponentSetNode, sprites: ComponentNode[]) {
  let nextSpritePositionX = 0;
  sprites.forEach((sprite) => {
    appendSprite(atlas, sprite, nextSpritePositionX);
    nextSpritePositionX += sprite.width + config.atlasSpritePadding;
  });
  fitAtlas(atlas);
}

/**
 * Adds a sprite to an atlas at a position.
 * @param atlas - Atlas.
 * @param sprite - Sprite to add.
 * @param positionX - X position.
 */
function appendSprite(atlas: ComponentSetNode, sprite: ComponentNode, positionX: number) {
  atlas.appendChild(sprite);
  sprite.x = positionX;
  sprite.y = atlas.height + config.atlasSpritePadding;
}

/**
 * Checks whether a layer can be exported as a sprite image.
 * @param layer - Layer to check.
 * @returns Whether the layer can be extracted as a sprite.
 */
export async function canExtractSprite(layer: InstanceNode) {
  const mainComponent = await findMainFigmaComponent(layer);
  if (mainComponent) {
    const { parent } = mainComponent;
    return !!parent && isLayerAtlas(parent);
  }
  return false;
}

/**
 * Exports a layer as a sprite image.
 * @param layer - Layer to extract the sprite from.
 * @returns Image.
 */
export async function extractSprite(layer: InstanceNode) {
  const { visible } = layer;
  layer.visible = true;
  const image = await layer.exportAsync({ format: "PNG" });
  layer.visible = visible;
  return image;
}

/**
 * Packs sprites tightly and fits the atlas.
 * @param atlas - Atlas to pack.
 */
export function packSpritesBySize(atlas: ComponentSetNode) {
  const items = atlas.children.map(convertSpriteToPackingItem);
  const layout = packItemsBySize(items, resolvePackingOptions(config.atlasMaxSize));
  applyPackingLayout(atlas, layout);
}

/**
 * Packs sprites in name order, keeping the atlas width.
 * @param atlas - Atlas to pack.
 */
export function packSpritesAlphabetically(atlas: ComponentSetNode) {
  const sprites = [...atlas.children].sort(layerSorterByName);
  const items = sprites.map(convertSpriteToPackingItem);
  const layout = packItemsInRows(items, resolvePackingOptions(atlas.width));
  applyPackingLayout(atlas, layout);
  reorderChildrenInLayersPanel(atlas, sprites);
}

/**
 * Gets packing options for an atlas width.
 * @param atlasWidth - Atlas width, margins included.
 * @returns Packing options.
 */
function resolvePackingOptions(atlasWidth: number): PackingOptions {
  return {
    spacing: config.atlasSpritePadding,
    maxWidth: atlasWidth - config.atlasPadding * 2,
  };
}

/**
 * Converts a sprite to a packing item.
 * @param sprite - Sprite to convert.
 * @returns Packing item.
 */
function convertSpriteToPackingItem(sprite: SceneNode): PackingItem {
  const { id, width, height } = sprite;
  return { id, width: Math.ceil(width), height: Math.ceil(height) };
}

/**
 * Moves sprites to their packed positions and resizes the atlas.
 * @param atlas - Atlas to apply the layout to.
 * @param layout - Packed layout.
 */
function applyPackingLayout(atlas: ComponentSetNode, layout: PackingLayout) {
  const margin = config.atlasPadding;
  const sprites = new Map(atlas.children.map(sprite => [sprite.id, sprite]));
  layout.placements.forEach(({ id, x, y }) => {
    const sprite = sprites.get(id);
    if (sprite) {
      sprite.x = margin + x;
      sprite.y = margin + y;
    }
  });
  atlas.resizeWithoutConstraints(layout.width + margin * 2, layout.height + margin * 2);
}

/**
 * Fixes a sprite's name, lock, flip or rotation, and size.
 * @param sprite - Sprite to fix.
 * @returns Whether its own flip or rotation was moved to its children.
 */
export function fixSprite(sprite: ComponentNode): boolean {
  fixSpriteName(sprite);
  const straightened = editUnlocked(sprite, straightenAndFitSprite);
  lockSprite(sprite);
  removePluginData(sprite, "defoldGUINode");
  removePluginData(sprite, "defoldGameObject");
  removePluginData(sprite, "defoldSlice9");
  return straightened;
}

/**
 * Straightens an unlocked sprite and fits it to its render bounds.
 * @param sprite - Sprite to adjust.
 * @returns Whether its own flip or rotation was moved to its children.
 */
function straightenAndFitSprite(sprite: ComponentNode): boolean {
  const straightened = tryStraightenSprite(sprite);
  fitSprite(sprite);
  return straightened;
}

/**
 * Turns off a sprite's auto layout, which would override the transforms of its children.
 * @param sprite - Sprite to change.
 */
function removeSpriteAutoLayout(sprite: ComponentNode) {
  if (sprite.layoutMode !== "NONE") {
    sprite.layoutMode = "NONE";
  }
}

/**
 * Moves a sprite's own flip and rotation to its children, so it looks the same on the atlas page and its instances match it.
 * @param sprite - Flipped or rotated sprite.
 */
function moveSpriteTransformToChildren(sprite: ComponentNode) {
  const { relativeTransform, width, height, children } = sprite;
  const size = vector4(width, height, 0, 0);
  const bounds = calculateTransformedRectangleBounds(relativeTransform, size);
  const straightenedTransform = removeLinearTransform(relativeTransform, size);
  const childTransforms = children.map(child => moveLinearTransformToChild(relativeTransform, size, child.relativeTransform));
  removeSpriteAutoLayout(sprite);
  sprite.relativeTransform = straightenedTransform;
  sprite.resizeWithoutConstraints(bounds.width, bounds.height);
  children.forEach((child, index) => { child.relativeTransform = childTransforms[index]; });
}

/**
 * Straightens a sprite that is flipped or rotated on the atlas page, keeping its look.
 * @param sprite - Sprite to straighten.
 * @returns Whether it was flipped or rotated.
 */
function tryStraightenSprite(sprite: ComponentNode): boolean {
  const isTransformed = !isIdentityLinearTransform(sprite.relativeTransform);
  if (isTransformed) {
    moveSpriteTransformToChildren(sprite);
  }
  return isTransformed;
}

/**
 * Normalizes a sprite name.
 * @param sprite - Sprite to fix the name for.
 */
function fixSpriteName(sprite: ComponentNode) {
  const [, name] = sprite.name.split("=");
  if (name) {
    sprite.name = `Sprite=${name}`;
  }
}

/**
 * Locks a sprite's children.
 * @param sprite - Sprite to lock.
 */
function lockSprite(sprite: ComponentNode) {
  sprite.children.forEach(lockFigmaLayer);
}

/**
 * Fits a sprite to its render bounds.
 * @param sprite - Sprite to fit.
 */
function fitSprite(sprite: ComponentNode) {
  const renderBounds = sprite.absoluteRenderBounds;
  const boxBounds = sprite.absoluteBoundingBox;
  if (renderBounds !== null && boxBounds !== null) {
    const { x: prevX, y: prevY } = boxBounds;
    const { width: newWidth, height: newHeight, x: newX, y: newY } = renderBounds;
    const normalizedX = Math.ceil(newX);
    const normalizedY = Math.ceil(newY);
    const normalizedWidth = Math.ceil(newWidth);
    const normalizedHeight = Math.ceil(newHeight);
    const changePositionX = Math.floor((normalizedX - prevX));
    const changePositionY = Math.floor((normalizedY - prevY));
    sprite.resizeWithoutConstraints(normalizedWidth, normalizedHeight);
    sprite.children.forEach(child => {
      child.x -= changePositionX;
      child.y -= changePositionY;
    });
  }
}

/**
 * Fixes sprites one by one, skipping those deleted meanwhile.
 * @param sprites - Sprites to fix.
 * @param reportProgress - Job progress reporter.
 * @returns Number of sprites whose own flip or rotation was moved to their contents.
 */
export async function fixSprites(sprites: ComponentNode[], reportProgress: JobProgressReporter): Promise<number> {
  const total = sprites.length;
  let straightenedCount = 0;
  for (const [ index, sprite ] of sprites.entries()) {
    const straightened = !isFigmaRemoved(sprite) && fixSprite(sprite);
    straightenedCount += straightened ? 1 : 0;
    await reportProgress({ completed: index + 1, total });
  }
  return straightenedCount;
}
