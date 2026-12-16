/**
 * Handles operations with atlases.
 * @packageDocumentation
 */

import config from "config/config.json";
import { exportAtlasData } from "utilities/atlasExport";
import { packItemsBySize, packItemsInRows } from "utilities/atlasPacking";
import { serializeAtlasData } from "utilities/atlasSerialization";
import { completeAtlasData, ensureAtlasLayer, extractAtlasOriginalData, updateAtlasData } from "utilities/atlasUpdate";
import { findSectionWithContextData } from "utilities/context";
import { findMainFigmaComponent, getPluginData, isFigmaComponent, isFigmaComponentSet, isFigmaSceneNode, isFigmaSlice, isFigmaText, isLayerAtlas, isLayerContextSection, layerSorterByName, lockFigmaLayer, removePluginData, setPluginData } from "utilities/figma";
import { reorderChildrenInLayersPanel } from "utilities/layerOrder";

export const ATLAS_EXPORT_PIPELINE: TransformPipeline<AtlasExportPipelineData, AtlasData> = {
  transform: exportAtlasData,
};

export const ATLAS_SERIALIZATION_PIPELINE: TransformPipeline<AtlasData, SerializedAtlasData> = {
  transform: serializeAtlasData,
};

export const ATLAS_UPDATE_PIPELINE: UpdatePipeline<PluginAtlasData> = {
  ensureLayer: ensureAtlasLayer,
  extractOriginalData: extractAtlasOriginalData,
  beforeUpdate: completeAtlasData,
  update: updateAtlasData,
};

/**
 * Determines whether the atlas is a static atlas.
 * @param layer - The atlas to check.
 * @returns True if the atlas is a static atlas, otherwise false.
 */
export function isAtlasStatic(layer: AtlasLayer): layer is ComponentSetNode {
  return !isAtlasDynamic(layer);
}

/**
 * Determines whether the atlas is a dynamic atlas.
 * @param layer - The atlas to check.
 * @returns True if the atlas is a dynamic atlas, otherwise false.
 */
export function isAtlasDynamic(layer: AtlasLayer): layer is DynamicAtlas {
  return "name" in layer && "images" in layer && Array.isArray(layer.images);
}

/**
 * Counts the sprites of the atlas.
 * @param atlas - The atlas to count sprites for.
 * @returns The number of sprites in the atlas.
 */
export function countAtlasSprites(atlas: AtlasLayer): number {
  return isAtlasStatic(atlas) ? atlas.children.length : atlas.images.length;
}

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
 * Resolves the name of the atlas.
 * @param atlas - The atlas to resolve the name for.
 * @returns The resolved name of the atlas.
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
 * Determines whether the atlas is excluded from export by its own settings.
 * @param atlas - The atlas to check.
 * @returns True if the atlas is excluded from export, otherwise false.
 */
function isAtlasExcludedFromExport(atlas: ComponentSetNode): boolean {
  const atlasData = getPluginData(atlas, "defoldAtlas");
  return atlasData?.ignore ?? false;
}

/**
 * Finds the atlases of a combined (jumbo) atlas section that are exported, leaving out atlases excluded from export.
 * @param section - The section combining its atlases into one atlas.
 * @returns The atlases whose sprites are packed into the combined atlas.
 */
function findExportedSectionAtlases(section: SectionNode): ComponentSetNode[] {
  const sectionAtlases = section.children.filter((child): child is ComponentSetNode => isFigmaSceneNode(child) && isLayerAtlas(child));
  return sectionAtlases.filter((atlas) => !isAtlasExcludedFromExport(atlas));
}

/**
 * Finds atlases based on their Ids.
 * @param textureAtlasesData - The texture atlases data.
 * @returns The found atlases.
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
 * Reduces atlas ids from texture data.
 * @param textures - The texture data.
 * @returns The reduced atlas ids.
 */
export function reduceAtlasIdsFromResources(textures: TextureResourceData) {
  return Object.values(textures).reduce(atlasIdReducer, [] as (FigmaNodeId | TextureDynamicAtlasSpritesData)[]);
}

/**
 * Reducer function that collects atlas ids from texture data.
 * @param textures - The cumulative atlas ids.
 * @returns The updated cumulative atlas ids.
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
 * Creates the atlas component from a set of sprites.
 * @param sprites - The sprites to create the atlas from.
 * @returns The created atlas Figma layer.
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
 * Creates atlas plugin data for the atlas.
 * @param layer - The atlas to create and bind the plugin data to.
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
 * Attempts to restore atlas data for the atlas.
 * @param layer - The atlas to restore the data for.
 */
export function tryRestoreAtlasLayer(layer: SceneNode) {
  if (isFigmaComponentSet(layer)) {
    createAtlasData(layer);
  }
}

/**
 * Removes the atlas plugin data from the atlas.
 * @param layer - The atlas to remove the plugin data from.
 */
export function removeAtlas(layer: DataLayer) {
  removePluginData(layer, "defoldAtlas");
}

/**
 * Applies styling to the atlas layer.
 * @param atlas - The atlas to style.
 */
async function styleAtlas(atlas: ComponentSetNode) {
  atlas.clipsContent = false;
  await createAtlasBackground(atlas);
}

/**
 * Creates a checkered pattern background for the atlas.
 * @param atlas - The atlas to create the background for.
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
  atlas.fills = [{ type: "IMAGE", scaleMode: "TILE", scalingFactor: 15, imageHash: fillImage.hash }];
  frame.remove();
}

/**
 * Fixes the atlas component.
 * @param layer - The atlas to fix.
 */
export function fixAtlas(layer: ComponentSetNode) {
  styleAtlas(layer);
  fitAtlas(layer);
  fixSprites(layer);
}

/**
 * Fits the atlas to its render bounds.
 * @param atlas - The atlas to fit.
 */
export function fitAtlas(atlas: ComponentSetNode) {
  fitAtlasBounds(atlas);
  fitAtlasSprites(atlas);
}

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
 * Creates the sprites from a set of Figma layers.
 * @param layers - The Figma layers to create the sprites from.
 * @returns The created sprite components.
 */
export function createSpriteLayers(layers: SceneNode[]) {
  return layers.map(createSpriteLayer);
}

/**
 * Creates the sprite component from the Figma layer.
 * @param layer - The Figma layer to create the sprite from.
 * @returns The created sprite component.
 */
export function createSpriteLayer(layer: SceneNode) {
  const trimData = layer.getPluginData("defoldSlice9Trim");
  const sprite = figma.createComponentFromNode(layer);
  if (trimData) {
    sprite.setPluginData("defoldSlice9Trim", trimData);
  }
  sprite.name = `Sprite=${sprite.name}`;
  sprite.fills = [];
  lockSprite(sprite);
  fitSprite(sprite);
  return sprite;
}

/**
 * Appends the sprites to the atlas.
 * @param atlas - The atlas to append the sprites to.
 * @param sprites - The sprites to append.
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
 * Appends a sprite component to an atlas component.
 * @param atlas - The atlas component to append the sprite component to.
 * @param sprite - Figma layer to append as a sprite component.
 * @param positionX - The x position to append the sprite component at.
 */
function appendSprite(atlas: ComponentSetNode, sprite: ComponentNode, positionX: number) {
  atlas.appendChild(sprite);
  sprite.x = positionX;
  sprite.y = atlas.height + config.atlasSpritePadding;
}

/**
 * Determines whether the Figma layer can be extracted as a sprite.
 * @param layer - The Figma layer to check.
 * @returns True if the Figma layer can be extracted as a sprite, otherwise false.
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
 * Extracts the sprite from the Figma layer.
 * @param layer - The Figma layer to extract the sprite from.
 * @returns The extracted sprite image.
 */
export async function extractSprite(layer: InstanceNode) {
  const { visible } = layer;
  layer.visible = true;
  const image = await layer.exportAsync({ format: "PNG" });
  layer.visible = visible;
  return image;
}

/**
 * Packs the atlas sprites as tightly as possible and fits the atlas to them.
 * @param atlas - The atlas to pack.
 */
export function packSpritesBySize(atlas: ComponentSetNode) {
  const items = atlas.children.map(convertSpriteToPackingItem);
  const layout = packItemsBySize(items, resolvePackingOptions(config.atlasMaxSize));
  applyPackingLayout(atlas, layout);
}

/**
 * Packs the atlas sprites in rows in alphabetical order, keeping the current atlas width, and fits the atlas to them.
 * The sprites are put in the same order in the layers panel.
 * @param atlas - The atlas to pack.
 */
export function packSpritesAlphabetically(atlas: ComponentSetNode) {
  const sprites = [...atlas.children].sort(layerSorterByName);
  const items = sprites.map(convertSpriteToPackingItem);
  const layout = packItemsInRows(items, resolvePackingOptions(atlas.width));
  applyPackingLayout(atlas, layout);
  reorderChildrenInLayersPanel(atlas, sprites);
}

/**
 * Resolves the packing options for the atlas of the given outer width.
 * @param atlasWidth - The outer width of the atlas, including its margins.
 * @returns The packing options.
 */
function resolvePackingOptions(atlasWidth: number): PackingOptions {
  return {
    spacing: config.atlasSpritePadding,
    maxWidth: atlasWidth - config.atlasPadding * 2,
  };
}

/**
 * Converts the sprite into a packing item.
 * @param sprite - The sprite to convert.
 * @returns The packing item with the sprite's id and whole-pixel size.
 */
function convertSpriteToPackingItem(sprite: SceneNode): PackingItem {
  const { id, width, height } = sprite;
  return { id, width: Math.ceil(width), height: Math.ceil(height) };
}

/**
 * Moves the sprites to their packed positions (offset by the atlas margin) and resizes the atlas to fit them.
 * @param atlas - The atlas to apply the layout to.
 * @param layout - The packed layout.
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
 * Fixes the sprites within the atlas.
 * @param layer - The atlas to fix the sprites within.
 */
function fixSprites(layer: ComponentSetNode) {
  layer.children.forEach(tryFixSprite);
}

/**
 * Attempts to fix the sprite.
 * @param layer - The Figma layer to fix.
 */
function tryFixSprite(layer: SceneNode) {
  if (isFigmaComponent(layer)) {
    fixSprite(layer);
  }
}

/**
 * Fixes the sprite.
 * @param sprite - The sprite to fix.
 */
export function fixSprite(sprite: ComponentNode) {
  fixSpriteName(sprite);
  lockSprite(sprite);
  fitSprite(sprite);
  removePluginData(sprite, "defoldGUINode");
  removePluginData(sprite, "defoldGameObject");
  removePluginData(sprite, "defoldSlice9");
}

/**
 * Fixes the name of the sprite.
 * @param sprite - The sprite to fix the name for.
 */
function fixSpriteName(sprite: ComponentNode) {
  const [, name] = sprite.name.split("=");
  if (name) {
    sprite.name = `Sprite=${name}`;
  }
}

/**
 * Locks the sprite.
 * @param sprite - The sprite to lock.
 */
function lockSprite(sprite: ComponentNode) {
  sprite.children.forEach(lockFigmaLayer);
}

/**
 * Fits the sprite to its render bounds.
 * @param sprite - The sprite to fit.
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
