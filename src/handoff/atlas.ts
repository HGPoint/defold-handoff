/**
 * Atlas endpoints: creating, editing, sorting and exporting atlases.
 * @packageDocumentation
 */

import { appendSprites, ATLAS_EXPORT_PIPELINE, ATLAS_SERIALIZATION_PIPELINE, ATLAS_UPDATE_PIPELINE, canExtractSprite, copyAtlas, createAtlasLayer, createSpriteLayers, extractSprite, fitAtlas, findAtlases, fixAtlas, fixSprites, getAtlasPluginData, isAtlasExported, packSpritesAlphabetically, packSpritesBySize, removeAtlas, tryRestoreAtlasLayer } from "utilities/atlas";
import { packAtlases } from "utilities/atlasExport";
import { keepAtlasLayers } from "utilities/atlasExtractionPlan";
import { combineAtlases, spreadAtlasGroups } from "utilities/atlasProcessing";
import { resolveProjectTargetScaleRatio } from "utilities/projectSettings";
import { resolveAtlasImageExportScale } from "utilities/targetScale";
import { isFigmaComponent, isFigmaComponentInstance } from "utilities/figma";
import { ignoreJobProgress } from "utilities/jobs";
import { GAME_COLLECTION_ATLASES_EXTRACT_PIPELINE } from "utilities/gameCollection";
import { GUI_ATLASES_EXTRACT_PIPELINE } from "utilities/gui";
import { packGUI } from "utilities/guiExport";
import { extractUsedSpriteData } from "utilities/sprite";
import { pullAtlasOutOfGUI } from "utilities/atlasExtraction";
import { cloneLayersWithAtlas } from "utilities/layerClone";
import { fixAtlasSprites, updateSprite, updateSpriteSharedSettings } from "utilities/atlasSprite";
import { pullSpriteNames } from "utilities/spriteRename";
import { runTransformPipelines } from "utilities/transformPipeline";
import { runUpdatePipeline } from "utilities/updatePipeline";

/**
 * Exports atlas layers with their sprite images, without those marked Don't Export.
 * @param layers - Atlases and dynamic atlases to export.
 * @param scale - Sprite scale factor.
 * @param usedSprites - Names of sprites used by GUI or game objects.
 * @returns Serialized atlases.
 */
export async function exportAtlases(layers: AtlasLayer[], scale: number = 1, usedSprites: string[] = []): Promise<SerializedAtlasData[]> {
  const exportedLayers = layers.filter(isAtlasExported);
  const data = packAtlases(exportedLayers, scale, usedSprites);
  const exportAtlasData = await runTransformPipelines(ATLAS_EXPORT_PIPELINE, data);
  const combinedAtlasData = combineAtlases(exportAtlasData);
  const serializedAtlasData = await runTransformPipelines(ATLAS_SERIALIZATION_PIPELINE, combinedAtlasData);
  return serializedAtlasData;
}

/**
 * Keeps only the atlases with the given ids, plus every dynamic atlas.
 * @param atlasLayers - Atlases found.
 * @param atlasIds - Ids to keep, or undefined to keep all.
 * @returns Atlases to export.
 */
async function limitAtlasLayers(atlasLayers: AtlasLayer[], atlasIds?: FigmaNodeId[]): Promise<AtlasLayer[]> {
  let limitedAtlasLayers = atlasLayers;
  if (atlasIds) {
    const dynamicAtlasLayers = keepAtlasLayers(atlasLayers, []);
    const keptAtlasLayers = await findAtlases(atlasIds);
    limitedAtlasLayers = [ ...dynamicAtlasLayers, ...keptAtlasLayers ];
  }
  return limitedAtlasLayers;
}

/**
 * Exports the atlases used by GUI layers.
 * @param layers - GUI nodes to collect atlases from.
 * @param onlyUsedSprites - Whether to export only the sprites the GUI uses.
 * @param options - GUI pack options.
 * @returns Serialized atlases.
 */
export async function exportGUIAtlases(layers: Exclude<ExportableLayer, SliceLayer>[], onlyUsedSprites: boolean, options: GUIPackOptions): Promise<SerializedAtlasData[]> {
  const { collapseTemplates, textureAtlasIds, skipTargetScale = false } = options;
  const guiData = packGUI(layers, options);
  const guiAtlasLayers = await runTransformPipelines(GUI_ATLASES_EXTRACT_PIPELINE, guiData);
  const foundAtlasLayers = spreadAtlasGroups(guiAtlasLayers);
  const atlasLayers = await limitAtlasLayers(foundAtlasLayers, textureAtlasIds);
  const usedSprites = onlyUsedSprites ? await extractUsedSpriteData(layers, collapseTemplates) : [];
  const ratio = resolveProjectTargetScaleRatio();
  const scale = resolveAtlasImageExportScale(ratio, skipTargetScale);
  const serializedAtlasData = await exportAtlases(atlasLayers, scale, usedSprites);
  return serializedAtlasData;
}

/**
 * Exports the atlases used by game objects or collections.
 * @param layers - Game objects or collections to collect atlases from.
 * @param onlyUsedSprites - Whether to export only the sprites the game objects use.
 * @param atlasIds - Atlas ids to export, or undefined for all; dynamic atlases always are.
 * @returns Serialized atlases.
 */
export async function exportGameCollectionAtlases(layers: Exclude<ExportableLayer, SliceLayer>[], onlyUsedSprites: boolean = false, atlasIds?: FigmaNodeId[]): Promise<SerializedAtlasData[]> {
  const gameCollectionAtlasLayers = await runTransformPipelines(GAME_COLLECTION_ATLASES_EXTRACT_PIPELINE, layers);
  const foundAtlasLayers = spreadAtlasGroups(gameCollectionAtlasLayers);
  const atlasLayers = await limitAtlasLayers(foundAtlasLayers, atlasIds);
  const usedSprites = onlyUsedSprites ? await extractUsedSpriteData(layers, false) : [];
  const scale = resolveProjectTargetScaleRatio();
  const serializedAtlasData = await exportAtlases(atlasLayers, scale, usedSprites);
  return serializedAtlasData;
}

/**
 * Creates an atlas from layers used as sprites.
 * @param layers - Layers to turn into sprites.
 * @returns Atlas layer.
 */
export function createAtlas(layers: SceneNode[]): ComponentSetNode {
  const sprites = createSpriteLayers(layers);
  const atlas = createAtlasLayer(sprites);
  return atlas;
}

/**
 * Restores atlas data on layers where possible.
 * @param layers - Layers to restore.
 */
export function tryRestoreAtlases(layers: SceneNode[]): void {
  layers.forEach(tryRestoreAtlasLayer);
}

/**
 * Adds layers to an atlas as sprites.
 * @param atlas - Target atlas.
 * @param layers - Layers to add.
 */
export function addSprites(atlas: ComponentSetNode, layers: SceneNode[]): void {
  const sprites = createSpriteLayers(layers);
  appendSprites(atlas, sprites);
}

/**
 * Applies UI edits to an atlas.
 * @param atlas - Atlas to update.
 * @param update - Edited atlas data.
 * @returns Whether the atlas was updated.
 */
export async function updateAtlas(atlas: ComponentSetNode, update: PluginAtlasData): Promise<boolean> {
  const result = await runUpdatePipeline(ATLAS_UPDATE_PIPELINE, atlas, update);
  return result;
}

/**
 * Applies settings edited across several atlases; null values are skipped.
 * @param atlas - Atlas to update.
 * @param update - Shared settings.
 * @returns Whether the atlas was updated.
 */
async function updateAtlasSharedSettings(atlas: ComponentSetNode, update: PluginAtlasesData): Promise<boolean> {
  const currentData = getAtlasPluginData(atlas);
  const ignore = update.ignore ?? currentData.ignore;
  const exclude = update.exclude ?? currentData.exclude;
  const atlasData = { ...currentData, ignore, exclude };
  const result = await updateAtlas(atlas, atlasData);
  return result;
}

/**
 * Applies settings edited across several atlases.
 * @param atlases - Atlases to update.
 * @param update - Shared settings; null values are skipped.
 */
export async function updateAtlases(atlases: ComponentSetNode[], update: PluginAtlasesData): Promise<void> {
  for (const atlas of atlases) {
    await updateAtlasSharedSettings(atlas, update);
  }
}

/**
 * Removes atlas data from layers.
 * @param layers - Atlases to unmark.
 */
export function removeAtlases(layers: DataLayer[]): void {
  layers.forEach(removeAtlas);
}

/**
 * Fixes common issues in atlases and their sprites.
 * @param layers - Atlases to fix.
 * @param reportProgress - Job progress reporter.
 * @returns Number of sprites whose own flip or rotation was moved to their contents.
 */
export async function fixAtlases(layers: ComponentSetNode[], reportProgress: JobProgressReporter = ignoreJobProgress): Promise<number> {
  const sprites = layers.flatMap(layer => layer.children.filter(isFigmaComponent));
  for (const layer of layers) {
    await fixAtlas(layer);
  }
  const straightenedCount = await fixSprites(sprites, reportProgress);
  return straightenedCount;
}

/**
 * Sorts the sprites of each atlas by size.
 * @param layers - Atlases to sort.
 */
export function sortAtlasesBySize(layers: ComponentSetNode[]): void {
  layers.forEach(packSpritesBySize);
}

/**
 * Sorts the sprites of each atlas by name.
 * @param layers - Atlases to sort.
 */
export function sortAtlasesAlphabetically(layers: ComponentSetNode[]): void {
  layers.forEach(packSpritesAlphabetically);
}

/**
 * Resizes each atlas to fit its sprites.
 * @param layers - Atlases to fit.
 */
export function fitAtlases(layers: ComponentSetNode[]): void {
  layers.forEach(fitAtlas);
}

/**
 * Duplicates atlases.
 * @param layers - Atlases to copy.
 * @returns Atlas copies.
 */
export function copyAtlases(layers: ComponentSetNode[]): ComponentSetNode[] {
  return layers.map(copyAtlas);
}

/**
 * Exports the atlas sprite that a layer refers to.
 * @param layer - Layer referencing the sprite.
 * @returns Sprite image, or null if not found.
 */
export async function tryExtractSprite(layer: SceneNode): Promise<WithNull<Uint8Array>> {
  if (isFigmaComponentInstance(layer) && await canExtractSprite(layer)) {
    const sprite = await extractSprite(layer);
    return sprite;
  }
  return null;
}

/**
 * Renames sprite instances after their source sprites.
 * @param layers - Layers to rename; non-sprites are skipped.
 * @returns Number of renamed layers.
 */
export async function pullSpriteNamesFromAtlases(layers: SceneNode[]): Promise<number> {
  const renamedCount = await pullSpriteNames(layers);
  return renamedCount;
}

/**
 * Applies UI edits to a sprite.
 * @param sprite - Sprite component to update.
 * @param data - Edited sprite data.
 */
export function updateAtlasSprite(sprite: ComponentNode, data: PluginSpriteData): void {
  updateSprite(sprite, data);
}

/**
 * Applies settings edited across several sprites.
 * @param sprites - Sprite components to update.
 * @param data - Shared settings; null values are skipped.
 */
export function updateAtlasSprites(sprites: ComponentNode[], data: PluginSpritesData): void {
  sprites.forEach(sprite => { updateSpriteSharedSettings(sprite, data); });
}

/**
 * Fixes common issues in individual sprites.
 * @param sprites - Sprite components to fix.
 * @param reportProgress - Job progress reporter.
 * @returns Number of sprites whose own flip or rotation was moved to their contents.
 */
export async function fixSelectedSprites(sprites: ComponentNode[], reportProgress: JobProgressReporter = ignoreJobProgress): Promise<number> {
  const straightenedCount = await fixAtlasSprites(sprites, reportProgress);
  return straightenedCount;
}

/**
 * Creates a new atlas from the graphics and sprites used by the selected layers.
 * @param layers - Selected GUI layers or game objects.
 * @returns Pull-out report.
 */
export async function pullAtlasOutOfGUILayers(layers: SceneNode[]) {
  const uniqueLayers = [ ...new Map(layers.map(layer => [ layer.id, layer ])).values() ];
  figma.commitUndo();
  const report = await pullAtlasOutOfGUI(uniqueLayers);
  figma.commitUndo();
  return report;
}

/**
 * Clones layers beside the originals, each with its own detached atlas.
 * @param layers - Selected GUI layers or game objects.
 * @returns Clones and the pull-out report.
 */
export async function cloneWithAtlas(layers: SceneNode[]): Promise<LayerCloneResult> {
  const uniqueLayers = [ ...new Map(layers.map(layer => [ layer.id, layer ])).values() ];
  figma.commitUndo();
  const result = await cloneLayersWithAtlas(uniqueLayers);
  figma.commitUndo();
  return result;
}
