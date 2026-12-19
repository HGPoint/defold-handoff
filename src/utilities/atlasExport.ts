/**
 * Exports atlas layers with their sprite images.
 * @packageDocumentation
 */

import { isAtlasStatic, resolveAtlasName } from "utilities/atlas";
import { convertAtlasData, convertSpriteData, convertSpriteName } from "utilities/atlasConversion";
import { isSpriteExcluded } from "utilities/atlasSprite";
import { isFigmaComponent, resolveExportFormat } from "utilities/figma";
import { checkMeaningfulSpriteSize } from "utilities/sprite";
import { renderSpriteImage } from "utilities/spriteRender";
import { isIdentityLinearTransform } from "utilities/transform";

/**
 * Exports an atlas with its sprites.
 * @param data - Atlas, image scale and ids of sprites to render (empty for all).
 * @returns Atlas data.
 */
export async function exportAtlasData({ layer, parameters: { scale, usedSprites } }: AtlasExportPipelineData): Promise<AtlasData> {
  const { name: directory } = layer;
  const atlas = convertAtlasData();
  const name = resolveAtlasName(layer);
  const staticAtlas = isAtlasStatic(layer);
  const images = staticAtlas ? layer.children : layer.images;
  usedSprites = staticAtlas ? usedSprites : [];
  const spriteData = await exportSpriteData(images, directory, scale, usedSprites);
  return {
    name,
    id: directory,
    atlas,
    images: spriteData,
  };
}

/**
 * Exports an atlas's sprites.
 * @param images - Sprite layers.
 * @param directory - Image directory.
 * @param scale - Image scale.
 * @param usedSprites - Ids of sprites to render; empty for all.
 * @returns Sprite data.
 */
async function exportSpriteData(images: readonly (SceneNode | SliceNode)[], directory: string, scale: number = 1, usedSprites: string[] = []): Promise<SpriteData[]> {
  const spriteData = [];
  for (const sprite of images) {
    if (!isSpriteExcluded(sprite)) {
      const exportedSprite = await exportListedSprite(sprite, directory, scale, usedSprites);
      if (exportedSprite) {
        spriteData.push(exportedSprite);
      }
    }
  }
  return spriteData;
}

/**
 * Checks whether a sprite's image is rendered.
 * @param layer - Sprite layer.
 * @param usedSprites - Ids of sprites to render; empty for all.
 * @returns Whether the sprite image should be exported.
 */
function shouldExportSpriteImage(layer: SceneNode, usedSprites: string[]) {
  return !usedSprites.length || usedSprites.includes(layer.id);
}

/**
 * Exports a sprite, rendering its image only if it is used.
 * @param layer - Sprite layer.
 * @param directory - Image directory.
 * @param scale - Image scale.
 * @param usedSprites - Ids of sprites to render.
 * @returns Sprite data.
 */
async function exportListedSprite(layer: SceneNode, directory: string, scale: number, usedSprites: string[]): Promise<WithNull<SpriteData>> {
  const exportImage = shouldExportSpriteImage(layer, usedSprites);
  if (exportImage) {
    return exportSprite(layer, directory, scale);
  }
  return exportSpriteEntry(layer, directory, scale);
}

/**
 * Exports a sprite with its image.
 * @param layer - Sprite layer.
 * @param directory - Image directory.
 * @param scale - Image scale.
 * @returns Sprite data.
 */
async function exportSprite(layer: SceneNode, directory: string, scale: number = 1): Promise<WithNull<SpriteData>> {
  const sprite = convertSpriteData();
  const name = convertSpriteName(layer);
  const parameters = await resolveExportParameters(layer, scale);
  const { format } = parameters;
  const data = await renderSpriteImage(layer, parameters);
  const image = figma.createImage(data);
  const size = await image.getSizeAsync();
  if (checkMeaningfulSpriteSize(size)) {
    const transformedOnAtlasPage = isSpriteTransformedOnAtlasPage(layer);
    return {
      name,
      format,
      directory,
      sprite,
      data,
      transformedOnAtlasPage,
    };
  }
  return null;
}

/**
 * Checks whether a sprite component is flipped or rotated on the atlas page. It is exported as it appears there, but its instances never show that transform.
 * @param layer - Sprite layer.
 * @returns Whether the sprite component has its own flip or rotation.
 */
function isSpriteTransformedOnAtlasPage(layer: SceneNode): boolean {
  return isFigmaComponent(layer) && !isIdentityLinearTransform(layer.relativeTransform);
}

/**
 * Exports a sprite as an atlas entry without an image.
 * @param layer - Sprite layer.
 * @param directory - Image directory.
 * @param scale - Image scale.
 * @returns Sprite data without an image.
 */
async function exportSpriteEntry(layer: SceneNode, directory: string, scale: number = 1): Promise<WithNull<SpriteData>> {
  const sprite = convertSpriteData();
  const name = convertSpriteName(layer);
  const parameters = await resolveExportParameters(layer, scale);
  const { format } = parameters;
  const size = { width: layer.width * scale, height: layer.height * scale };
  if (checkMeaningfulSpriteSize(size)) {
    return {
      name,
      format,
      directory,
      sprite,
      data: null,
    };
  }
  return null;
}

/**
 * Gets the image format and scale constraint for a sprite.
 * @param layer - Sprite layer.
 * @param scale - Image scale.
 * @returns Export format and constraint.
 */
async function resolveExportParameters(layer: SceneNode, scale: number) {
  const { exportSettings } = layer;
  const format = resolveExportFormat(exportSettings);
  const constraint: ExportSettingsConstraints = { type: "SCALE", value: scale }; 
  return { format, constraint };
}

/**
 * Prepares atlases for the export pipeline.
 * @param layers - Atlases.
 * @param scale - Image scale.
 * @param usedSprites - Ids of sprites to render.
 * @returns Pipeline inputs.
 */
export function packAtlases(layers: AtlasLayer[], scale = 1, usedSprites: string[] = []) {
  return layers.map((layer) => packAtlas(layer, scale, usedSprites));

}

/**
 * Prepares an atlas for the export pipeline.
 * @param layer - Atlas.
 * @param scale - Image scale.
 * @param usedSprites - Ids of sprites to render.
 * @returns Pipeline input.
 */
export function packAtlas(layer: AtlasLayer, scale = 1, usedSprites: string[] = []): AtlasExportPipelineData {
  const parameters = { scale, usedSprites };
  return { layer, parameters };
}