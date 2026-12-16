/**
 * Data validation helpers.
 * @packageDocumentation
 */

import config from "config/config.json";
import { isAtlasDynamic } from "utilities/atlas";

/**
 * Validates an array of atlases.
 * @param atlases - Atlases to validate.
 * @returns Whether all atlases are valid.
 */
export function validateAtlases(atlases: AtlasLayer[]): boolean {
  return atlases.every(validateAtlas);
}

/**
 * Validates an atlas.
 * @param atlas - Atlas to validate.
 * @returns Whether the atlas is valid.
 */
export function validateAtlas(atlas: AtlasLayer): boolean {
  try {
    if (isAtlasDynamic(atlas)) {
      return true;
    } else {
      return validateStaticAtlasSize(atlas);
    }
  } catch (error: unknown) {
    const { name } = atlas;
    console.error(`Error validating atlas: ${name}`);
    if (error instanceof Error) {
      console.error(error.message);
      if (error.stack) console.error(error.stack);
    } else {
      console.error(error);
    }
    return false;
  }
}

/**
 * Validates the size of an atlas.
 * @param atlas - Atlas to validate the size of.
 * @returns Whether the atlas size is valid.
 * @throws Will throw an error if the atlas size exceeds the maximum size.
 */
function validateStaticAtlasSize(atlas: ComponentSetNode): boolean {
  const atlasSize = calculateStaticAtlasSize(atlas);
  const atlasMaxSize = calculateStaticAtlasMaxSize();
  const isValid = atlasSize <= atlasMaxSize;
  if (!isValid) {
    throw new Error(`Atlas size exceeds maximum size: ${atlasSize} > ${atlasMaxSize}`);
  }
  return isValid;
}

/**
 * Calculates the maximum allowable size for an atlas based on the configuration.
 * @returns Maximum allowable size an atlas can have.
 */
function calculateStaticAtlasMaxSize(): number {
  const { atlasMaxSize } = config;
  const maxSize = atlasMaxSize * atlasMaxSize;
  return maxSize;
}

/**
 * Calculates the total size of an atlas.
 * @param atlas - Atlas to calculate the size of.
 * @returns Total size of the atlas.
 */
function calculateStaticAtlasSize(atlas: ComponentSetNode): number {
  const size = atlas.children.reduce(staticAtlasSizeReducer, 0);
  return size;
}

/**
 * Reducer to calculate the cumulative size of an atlas.
 * @param size - Current cumulative size of the atlas.
 * @param sprite - Sprite to add to the cumulative size.
 * @returns Size of the atlas.
 */
function staticAtlasSizeReducer(size: number, sprite: SceneNode): number {
  const spriteSize = Math.ceil(sprite.width * sprite.height);
  const updatedSize = size + spriteSize; 
  return updatedSize;
}