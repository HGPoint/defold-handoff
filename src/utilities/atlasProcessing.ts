/**
 * Combines and deduplicates exported atlases.
 * @packageDocumentation
 */

import { convertAtlasData } from "utilities/atlasConversion";

/**
 * Merges the atlases of jumbo sections into single atlases.
 * @param atlases - Atlases to combine.
 * @returns Combined atlases.
 */
export function combineAtlases(atlases: AtlasData[]) {
  const uniqueAtlases = filterUniqueAtlases(atlases);
  const atlasCombinationData = generateAtlasCombinationData(uniqueAtlases);
  const combinedAtlases = processAtlasCombinationData(atlasCombinationData, uniqueAtlases);
  return combinedAtlases;
}

/**
 * Removes duplicate atlases by id.
 * @param atlases - Atlases.
 * @returns Unique atlases.
 */
function filterUniqueAtlases(atlases: AtlasData[]) {
  return atlases.reduce(uniqueAtlasesReducer, [] as AtlasData[]);
}

/**
 * Adds an atlas unless one with the same id is already listed.
 * @param filteredAtlases - Unique atlases so far.
 * @param atlas - Atlas to add.
 * @returns Unique atlases.
 */
function uniqueAtlasesReducer(filteredAtlases: AtlasData[], atlas: AtlasData) {
  if (filteredAtlases.every((filteredAtlas) => uniqueAtlasFilter(filteredAtlas, atlas))) {
    filteredAtlases.push(atlas);
  }
  return filteredAtlases;
}

/**
 * Checks whether two atlases have different ids.
 * @param filteredAtlas - Listed atlas.
 * @param atlas - Atlas to compare.
 * @returns Whether the ids differ.
 */
function uniqueAtlasFilter(filteredAtlas: AtlasData, atlas: AtlasData) {
  return atlas.id != filteredAtlas.id;
}

/**
 * Maps combined atlas names to the indexes of their source atlases.
 * @param atlases - Atlases.
 * @returns Source indexes by combined atlas name.
 */
function generateAtlasCombinationData(atlases: AtlasData[]) {
  return atlases.reduce(atlasCombinationDataReducer, {});
}

/**
 * Adds an atlas index under its combined atlas name.
 * @param combinationData - Indexes so far.
 * @param atlas - Atlas.
 * @param index - Atlas index.
 * @returns Indexes by combined atlas name.
 */
function atlasCombinationDataReducer(combinationData: Record<string, number[]>, atlas: AtlasData, index: number) {
  const { name } = atlas;
  if (combinationData[name]) {
    combinationData[name].push(index);
  } else {
    combinationData[name] = [index];
  }
  return combinationData;
}

/**
 * Builds combined atlases from the combination data.
 * @param atlasCombinationData - Source indexes by combined atlas name.
 * @param atlases - Source atlases.
 * @returns Combined atlases.
 */
function processAtlasCombinationData(atlasCombinationData: Record<string, number[]>, atlases: AtlasData[]) {
  return Object.entries(atlasCombinationData).reduce((combinedAtlases, [combinedAtlasName, combinedAtlasIndexes]) => combinedAtlasReducer(combinedAtlases, combinedAtlasName, combinedAtlasIndexes, atlases), [] as AtlasData[]);
}

/**
 * Adds a combined atlas built from its source atlases.
 * @param combinedAtlases - Combined atlases so far.
 * @param combineAtlasName - Combined atlas name.
 * @param atlasIndexes - Source atlas indexes.
 * @param atlases - Source atlases.
 * @returns Combined atlases.
 */
function combinedAtlasReducer(combinedAtlases: AtlasData[], combineAtlasName: string, atlasIndexes: number[], atlases: AtlasData[]) {
  if (atlasIndexes.length === 1) {
    const [ index ] = atlasIndexes;
    combinedAtlases.push(atlases[index]);
  } else {
    const name = combineAtlasName;
    const atlas = convertAtlasData();
    const images = combineAtlasSprites(atlasIndexes, atlases);
    const combinedAtlas: AtlasData = {
      name,
      id: name,
      atlas,
      images
    };
    combinedAtlases.push(combinedAtlas);
  }
  return combinedAtlases;
}

/**
 * Gathers the sprites of several atlases.
 * @param atlasIndexes - Source atlas indexes.
 * @param atlases - Source atlases.
 * @returns Sprites.
 */
function combineAtlasSprites(atlasIndexes: number[], atlases: AtlasData[]) {
  return atlasIndexes.reduce((atlasesImages, atlasIndex) => combinedAtlasSpriteReducer(atlasesImages, atlasIndex, atlases), [] as SpriteData[]);
}

/**
 * Adds an atlas's sprites to the list.
 * @param atlasImages - Sprites so far.
 * @param atlasIndex - Source atlas index.
 * @param atlases - Source atlases.
 * @returns Sprites.
 */
function combinedAtlasSpriteReducer(atlasImages: SpriteData[], atlasIndex: number, atlases: AtlasData[]) {
  const { images } = atlases[atlasIndex];
  return [ ...atlasImages, ...images ];
}

/**
 * Flattens atlas groups.
 * @param atlasLayerGroups - Atlas groups.
 * @returns Atlases.
 */
export function spreadAtlasGroups(atlasLayerGroups: AtlasLayer[][]): AtlasLayer[] {
  return atlasLayerGroups.reduce(atlasGroupSpreadReducer, [] as AtlasLayer[]);
}

/**
 * Adds a group's atlases to the list.
 * @param atlasLayers - Atlases so far.
 * @param atlasLayerGroup - Atlas group.
 * @returns Atlases.
 */
function atlasGroupSpreadReducer(atlasLayers: AtlasLayer[], atlasLayerGroup: AtlasLayer[]) {
  return [ ...atlasLayers, ...atlasLayerGroup ];
}
