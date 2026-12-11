/**
 * Provides endpoints for managing resource bundles, primarily focusing on export features.
 * @packageDocumentation
 */

import config from "config/config.json";
import { exportGameCollectionAtlases, exportGUIAtlases } from "handoff/atlas";
import { exportGameCollections } from "handoff/gameCollection";
import { exportGUI } from "handoff/gui";
import { pullAtlasOutOfGUI } from "utilities/atlasExtraction";
import { resolvePulledAtlasName } from "utilities/atlasExtractionPlan";
import { createExportCopies, removeTemporaryLayers } from "utilities/exportCopies";
import { createExportVariantCopies } from "utilities/exportVariantCopies";
import { resolveBundleGUIPackOptions } from "utilities/templateReplacement";

type BundleLayers = {
  gui: Exclude<ExportableLayer, SliceLayer>[],
  gameObjects: Exclude<ExportableLayer, SliceLayer>[],
}

/**
 * The bundle export presets behind the export buttons.
 */
export const BUNDLE_EXPORT_PRESETS: Record<"standard" | "usedSpritesOnly" | "vectorsAsSprites" | "skipTemplates", BundleExportOptions> = {
  standard: { ...config.defaultBundleExportOptions },
  usedSpritesOnly: { ...config.defaultBundleExportOptions, usedSpritesOnly: true },
  vectorsAsSprites: { ...config.defaultBundleExportOptions, vectorsAsSprites: true },
  skipTemplates: { ...config.defaultBundleExportOptions, writeTemplateFiles: false },
};

/**
 * Exports the atlases of a bundle, if the options include them.
 * @param layers - The GUI node layers and game object layers.
 * @param options - The bundle export options.
 * @param packOptions - How the GUI is packed; its texture atlas ids limit the GUI atlases.
 * @returns The serialized atlas data.
 */
async function exportBundleAtlases(layers: BundleLayers, options: BundleExportOptions, packOptions: GUIPackOptions): Promise<SerializedAtlasData[]> {
  const { gui, gameObjects } = layers;
  const { textureAtlasIds } = packOptions;
  let atlases: SerializedAtlasData[] = [];
  if (options.includeAtlases) {
    const guiAtlases = await exportGUIAtlases(gui, options.usedSpritesOnly, packOptions);
    const gameCollectionAtlases = await exportGameCollectionAtlases(gameObjects, options.usedSpritesOnly, textureAtlasIds);
    atlases = [ ...guiAtlases, ...gameCollectionAtlases ];
  }
  return atlases;
}

/**
 * Exports a bundle of GUI files, game collections and their atlases, packing the GUI as given.
 * @param layers - The GUI node layers and game object layers to export.
 * @param options - The bundle export options.
 * @param packOptions - How the GUI is packed.
 * @returns The serialized bundle data.
 */
async function exportPackedBundle(layers: BundleLayers, options: BundleExportOptions, packOptions: GUIPackOptions): Promise<BundleData> {
  const { gui, gameObjects } = layers;
  const serializedGUIData = await exportGUI(gui, packOptions);
  const serializedGameCollectionsData = await exportGameCollections(gameObjects);
  const serializedAtlasData = await exportBundleAtlases(layers, options, packOptions);
  const bundle: BundleData = {
    gui: serializedGUIData,
    gameObjects: serializedGameCollectionsData,
    atlases: serializedAtlasData,
  };
  return bundle;
}

/**
 * Exports a bundle of GUI files, game collections and their atlases, as the options describe (without generating an atlas).
 * @param layers - The GUI node layers and game object layers to export.
 * @param options - The bundle export options.
 * @returns The serialized bundle data.
 */
async function exportPlainBundle(layers: BundleLayers, options: BundleExportOptions): Promise<BundleData> {
  const packOptions = resolveBundleGUIPackOptions(options);
  const bundle = await exportPackedBundle(layers, options, packOptions);
  return bundle;
}

/**
 * Exports a bundle with the given options: which atlases go in, whether vectors become sprites of a generated atlas,
 * whether template files are written or inlined, and whether all GUI text becomes sprites.
 * @param layers - The GUI node layers and game object layers to export.
 * @param options - The bundle export options.
 * @returns The serialized bundle data.
 */
export async function exportBundleWithOptions(layers: BundleLayers, options: BundleExportOptions): Promise<BundleData> {
  const bundle = options.vectorsAsSprites ? await exportGeneratedAtlasBundle(layers, options) : await exportPlainBundle(layers, options);
  return bundle;
}

/**
 * Exports a bundle containing serialized GUI data, game collection data, and corresponding atlases.
 * @param layers - The GUI node layers and game object layers to export.
 * @returns The serialized bundle data.
 */
export async function exportBundle(layers: BundleLayers): Promise<BundleData> {
  return await exportBundleWithOptions(layers, BUNDLE_EXPORT_PRESETS.standard);
}

/**
 * Exports a bundle in which each atlas holds only the sprites the exported layers use.
 * @param layers - The GUI node layers and game object layers to export.
 * @returns The serialized bundle data.
 */
export async function exportBareBundle(layers: BundleLayers): Promise<BundleData> {
  return await exportBundleWithOptions(layers, BUNDLE_EXPORT_PRESETS.usedSpritesOnly);
}

/**
 * Exports a bundle without writing template files: template nodes reference the files the game already has.
 * @param layers - The GUI node layers and game object layers to export.
 * @returns The serialized bundle data.
 */
export async function exportBundleWithoutTemplates(layers: BundleLayers): Promise<BundleData> {
  return await exportBundleWithOptions(layers, BUNDLE_EXPORT_PRESETS.skipTemplates);
}

/**
 * Picks the copies of the layers, in the same order.
 * @param layers - The original layers.
 * @param copies - The copies by original layer id.
 * @returns The copies.
 */
function pickCopies<TLayer extends SceneNode>(layers: TLayer[], copies: Map<string, SceneNode>): TLayer[] {
  return layers.map(layer => copies.get(layer.id) as TLayer);
}

/**
 * Exports a bundle with one atlas generated for this export: every sprite the GUI components and game objects show moves to it, and their graphics
 * (vectors, shapes, image rectangles, frame backgrounds) become its sprites, so no other atlas is exported. The document is left unchanged: the export
 * works on temporary copies, pulls the atlas out of them (sprites inside instances are switched by instance overrides), exports them with it and removes
 * the copies and the atlas afterwards. The atlas is named after the exported layer; no other atlas is referenced or exported, so hidden layers and
 * component variants that still use other atlases don't bring them in (dynamic atlases, such as text sprites, still are). Nodes that export their variants
 * are moved to temporary copies of their component sets, whose exported variants are pulled out too, so every exported variant uses the generated atlas.
 * @param layers - The GUI node layers and game object layers to export.
 * @returns The serialized bundle data, including the generated atlas.
 */
export async function exportGeneratedAtlasBundle(layers: BundleLayers, options: BundleExportOptions = BUNDLE_EXPORT_PRESETS.vectorsAsSprites): Promise<BundleData> {
  const { gui, gameObjects } = layers;
  const originals = [ ...gui, ...gameObjects ];
  const rootNames = originals.map(layer => layer.name);
  const atlasName = resolvePulledAtlasName(rootNames);
  const copies = createExportCopies(originals);
  const copiedLayers = [ ...copies.values() ];
  const temporaryLayers: SceneNode[] = [ ...copiedLayers ];
  try {
    const variantCopies = await createExportVariantCopies(copiedLayers);
    temporaryLayers.push(...variantCopies.componentSets);
    const roots = [ ...copiedLayers, ...variantCopies.variants ];
    const report = await pullAtlasOutOfGUI(roots, { atlasName, followInstances: false });
    if (report.atlas) {
      temporaryLayers.push(report.atlas);
    }
    const guiCopies = pickCopies(gui, copies);
    const gameObjectCopies = pickCopies(gameObjects, copies);
    const textureAtlasIds = report.atlas ? [ report.atlas.id ] : [];
    const basePackOptions = resolveBundleGUIPackOptions(options);
    const packOptions: GUIPackOptions = { ...basePackOptions, textureAtlasIds };
    const bundle = await exportPackedBundle({ gui: guiCopies, gameObjects: gameObjectCopies }, options, packOptions);
    return bundle;
  } finally {
    removeTemporaryLayers(temporaryLayers);
  }
}
