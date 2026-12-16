/**
 * Provides endpoints for managing atlas-related features, including creating, updating, and exporting atlases.
 * @packageDocumentation
 */

import { appendSprites, ATLAS_EXPORT_PIPELINE, ATLAS_SERIALIZATION_PIPELINE, ATLAS_UPDATE_PIPELINE, canExtractSprite, copyAtlas, createAtlasLayer, createSpriteLayers, extractSprite, fitAtlas, findAtlases, fixAtlas, getAtlasPluginData, packSpritesAlphabetically, packSpritesBySize, removeAtlas, tryRestoreAtlasLayer } from "utilities/atlas";
import { packAtlases } from "utilities/atlasExport";
import { keepAtlasLayers } from "utilities/atlasExtractionPlan";
import { combineAtlases, spreadAtlasGroups } from "utilities/atlasProcessing";
import { resolveProjectTargetScaleRatio } from "handoff/project";
import { resolveAtlasImageExportScale } from "utilities/targetScale";
import { isFigmaComponentInstance } from "utilities/figma";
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
 * Exports serialized atlases containing sprites as Uint8Arrays from an array of atlas layers.
 * @param layers - The atlases and dynamic pseudo-atlases to export.
 * @param scale - The scale factor to apply to the atlas sprites. Defaults to 1.
 * @param usedSprites - The list of sprites that were actually used in GUI or Game Objects.
 * @returns An array of serialized atlas data.
 */
export async function exportAtlases(layers: AtlasLayer[], scale: number = 1, usedSprites: string[] = []): Promise<SerializedAtlasData[]> {
  const data = packAtlases(layers, scale, usedSprites);
  const exportAtlasData = await runTransformPipelines(ATLAS_EXPORT_PIPELINE, data);
  const combinedAtlasData = combineAtlases(exportAtlasData);
  const serializedAtlasData = await runTransformPipelines(ATLAS_SERIALIZATION_PIPELINE, combinedAtlasData);
  return serializedAtlasData;
}

/**
 * Limits the atlases found for an export to the given atlases, looked up by id (atlases found by name could be others with the same name),
 * keeping every dynamic atlas.
 * @param atlasLayers - The atlases found.
 * @param atlasIds - The ids of the only atlases to export, or undefined to keep every atlas found.
 * @returns The atlases to export.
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
 * Exports serialized atlases containing sprites as Uint8Arrays extracted from an array of GUI layers.
 * @param layers - The GUI nodes to use for extracting atlases.
 * @param onlyUsedSprites
 * @param options
 * @returns An array of serialized atlas data.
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
 * Exports serialized atlases containing sprites as Uint8Arrays extracted from an array of game object or collection layers.
 * @param layers - The game objects or collections to use for extracting atlases.
 * @param onlyUsedSprites - Whether each atlas should hold only the sprites the game objects use.
 * @param atlasIds - The ids of the only atlases to export (dynamic atlases are always exported), or undefined to export every atlas found.
 * @returns An array of serialized atlas data.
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
 * Creates an atlas from an array of Figma layers used as sprites.
 * @param layers - The Figma layers to use as sprites.
 * @returns The created atlas layer.
 */
export function createAtlas(layers: SceneNode[]): ComponentSetNode {
  const sprites = createSpriteLayers(layers);
  const atlas = createAtlasLayer(sprites);
  return atlas;
}

/**
 * Attempts to restore atlases from an array of Figma layers. Some layers may not be restorable as atlases.
 * @param layers - The Figma layers to attempt restoring atlas data from.
 */
export function tryRestoreAtlases(layers: SceneNode[]): void {
  layers.forEach(tryRestoreAtlasLayer);
}

/**
 * Adds new sprites to an existing atlas.
 * @param atlas - The atlas to add the sprites to.
 * @param layers - The Figma layers to add as sprites.
 */
export function addSprites(atlas: ComponentSetNode, layers: SceneNode[]): void {
  const sprites = createSpriteLayers(layers);
  appendSprites(atlas, sprites);
}

export async function updateAtlas(atlas: ComponentSetNode, update: PluginAtlasData): Promise<boolean> {
  const result = await runUpdatePipeline(ATLAS_UPDATE_PIPELINE, atlas, update); 
  return result;
}

/**
 * Applies a setting edited for several atlases at once; null values are left as they are.
 * @param atlas - The atlas to update.
 * @param update - The shared settings.
 * @returns True if the atlas data was updated, otherwise false.
 */
async function updateAtlasSharedSettings(atlas: ComponentSetNode, update: PluginAtlasesData): Promise<boolean> {
  const currentData = getAtlasPluginData(atlas);
  const ignore = update.ignore ?? currentData.ignore;
  const atlasData = { ...currentData, ignore };
  const result = await updateAtlas(atlas, atlasData);
  return result;
}

/**
 * Applies settings edited for several atlases at once, such as leaving them out of bundles.
 * @param atlases - The atlases to update.
 * @param update - The shared settings; null values are left unchanged.
 */
export async function updateAtlases(atlases: ComponentSetNode[], update: PluginAtlasesData): Promise<void> {
  for (const atlas of atlases) {
    await updateAtlasSharedSettings(atlas, update);
  }
}

/**
 * Destroys an array of atlases, by removing bound atlas data from the Figma layers.
 * @param layers - The atlases to destroy.
 */
export function removeAtlases(layers: DataLayer[]): void {
  layers.forEach(removeAtlas);
}

/**
 * Fixes general issues in an array of atlases.
 * @param layers - The atlases to fix.
 */
export function fixAtlases(layers: ComponentSetNode[]): void {
  layers.forEach(fixAtlas);
}

/**
 * Sorts sprites within each atlas in an array of atlases.
 * @param layers - The atlases whose sprites should be sorted.
 */
export function sortAtlasesBySize(layers: ComponentSetNode[]): void {
  layers.forEach(packSpritesBySize);
}

/**
 * Sorts sprites within each atlas in an array of atlases.
 * @param layers - The atlases whose sprites should be sorted.
 */
export function sortAtlasesAlphabetically(layers: ComponentSetNode[]): void {
  layers.forEach(packSpritesAlphabetically);
}

/**
 * Adjusts each atlas in an array to fit tightly around their sprites.
 * @param layers - The atlases to adjust.
 */
export function fitAtlases(layers: ComponentSetNode[]): void {
  layers.forEach(fitAtlas);
}

export function copyAtlases(layers: ComponentSetNode[]): ComponentSetNode[] {
  return layers.map(copyAtlas);
}

/**
 * Attempts to locate and extract a sprite image from an atlas by reference.
 * @param layer - The reference Figma layer to locate and extract the sprite by.
 * @returns The extracted image as a Uint8Array, or null if no sprite could be extracted.
 */
export async function tryExtractSprite(layer: SceneNode): Promise<WithNull<Uint8Array>> {
  if (isFigmaComponentInstance(layer) && await canExtractSprite(layer)) {
    const sprite = await extractSprite(layer);
    return sprite;
  }
  return null;
}

/**
 * Renames sprite instances (or their slice9 placeholders) after the sprites of their source atlases.
 * @param layers - The layers to rename; layers that are not sprites are skipped.
 * @returns The number of renamed layers.
 */
export async function pullSpriteNamesFromAtlases(layers: SceneNode[]): Promise<number> {
  const renamedCount = await pullSpriteNames(layers);
  return renamedCount;
}

/**
 * Applies the sprite data edited in the UI: name, size, alias, exclusion and theme.
 * @param sprite - The sprite component to update.
 * @param data - The edited sprite data.
 */
export function updateAtlasSprite(sprite: ComponentNode, data: PluginSpriteData): void {
  updateSprite(sprite, data);
}

/**
 * Applies the settings edited for several sprites at once.
 * @param sprites - The sprite components to update.
 * @param data - The shared settings; null values are left unchanged.
 */
export function updateAtlasSprites(sprites: ComponentNode[], data: PluginSpritesData): void {
  sprites.forEach(sprite => { updateSpriteSharedSettings(sprite, data); });
}

/**
 * Fixes individual sprites the way Fix Atlas does for a whole atlas.
 * @param sprites - The sprite components to fix.
 */
export function fixSprites(sprites: ComponentNode[]): void {
  fixAtlasSprites(sprites);
}

/**
 * Pulls an atlas out of the selected GUI layers or game objects: every graphic inside them, including inside nested component instances
 * (through their main components, only the variant in use), becomes a sprite of a new atlas, and the sprites they use are copied into it.
 * The selected layers are left as they are. The whole operation is a single undo step.
 * @param layers - The selected layers.
 * @returns The report of what was done.
 */
export async function pullAtlasOutOfGUILayers(layers: SceneNode[]) {
  const uniqueLayers = [ ...new Map(layers.map(layer => [ layer.id, layer ])).values() ];
  figma.commitUndo();
  const report = await pullAtlasOutOfGUI(uniqueLayers);
  figma.commitUndo();
  return report;
}

/**
 * Clones the selected GUI layers or game objects with their own atlas: each clone, placed beside its original with the same name,
 * has its component instances detached and uses a new atlas holding its sprites and graphics. The originals are left as they are.
 * The whole operation is a single undo step.
 * @param layers - The selected layers.
 * @returns The clones and the report of the atlas pull-out.
 */
export async function cloneWithAtlas(layers: SceneNode[]): Promise<LayerCloneResult> {
  const uniqueLayers = [ ...new Map(layers.map(layer => [ layer.id, layer ])).values() ];
  figma.commitUndo();
  const result = await cloneLayersWithAtlas(uniqueLayers);
  figma.commitUndo();
  return result;
}
