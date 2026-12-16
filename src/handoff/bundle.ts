/**
 * Bundle endpoints: exporting GUI, game collections and atlases together.
 * @packageDocumentation
 */

import { exportGameCollectionAtlases, exportGUIAtlases } from "handoff/atlas";
import { exportGameCollections } from "handoff/gameCollection";
import { exportGUI } from "handoff/gui";
import { pullAtlasOutOfGUI } from "utilities/atlasExtraction";
import { resolvePulledAtlasName } from "utilities/atlasExtractionPlan";
import { collectChildIds, createExportCopies, findAddedChildren, markTemporaryLayer, removeMarkedTemporaryLayers } from "utilities/exportCopies";
import { createExportVariantCopies } from "utilities/exportVariantCopies";
import { resolveFigmaNodeId } from "utilities/figma";
import { resolveBundleGUIPackOptions } from "utilities/templateReplacement";

/**
 * Bundle layers split by kind.
 */
type BundleLayers = {
  gui: Exclude<ExportableLayer, SliceLayer>[],
  gameObjects: Exclude<ExportableLayer, SliceLayer>[],
}

/**
 * Exports the bundle's atlases, if the options include them.
 * @param layers - Bundle layers.
 * @param options - Bundle export options.
 * @param packOptions - GUI pack options; their atlas ids limit the GUI atlases.
 * @returns Serialized atlases.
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
 * Exports GUI, game collections and atlases with the given pack options.
 * @param layers - Bundle layers.
 * @param options - Bundle export options.
 * @param packOptions - GUI pack options.
 * @returns Bundle data.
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
 * Exports a bundle without generating an atlas.
 * @param layers - Bundle layers.
 * @param options - Bundle export options.
 * @returns Bundle data.
 */
async function exportPlainBundle(layers: BundleLayers, options: BundleExportOptions): Promise<BundleData> {
  const packOptions = resolveBundleGUIPackOptions(options);
  const bundle = await exportPackedBundle(layers, options, packOptions);
  return bundle;
}

/**
 * Maps layers to their copies, keeping order.
 * @param layers - Original layers.
 * @param copies - Copies by original layer id.
 * @returns Copies.
 */
function pickCopies<TLayer extends SceneNode>(layers: TLayer[], copies: Map<string, SceneNode>): TLayer[] {
  return layers.map(layer => copies.get(layer.id) as TLayer);
}

/**
 * Gets the id of the generated atlas from a pull-out report.
 * @param report - Pull-out report.
 * @returns Atlas ids; empty if none was generated.
 */
function resolveGeneratedAtlasIds(report: AtlasExtractionReport): FigmaNodeId[] {
  if (report.atlas) {
    const atlasId = resolveFigmaNodeId(report.atlas);
    return [ atlasId ];
  }
  return [];
}

/**
 * Pulls the generated atlas out of the export copies.
 * @param copiedLayers - Export copies.
 * @param atlasName - Generated atlas name.
 * @param page - Page the export works on.
 * @returns Ids of atlases the export may reference.
 */
async function pullGeneratedAtlas(copiedLayers: SceneNode[], atlasName: string, page: PageNode): Promise<FigmaNodeId[]> {
  const pageChildIds = collectChildIds(page);
  try {
    const variantCopies = await createExportVariantCopies(copiedLayers);
    const roots = [ ...copiedLayers, ...variantCopies.variants ];
    const report = await pullAtlasOutOfGUI(roots, { atlasName, followInstances: false, switchesLayersToAtlas: true });
    const atlasIds = resolveGeneratedAtlasIds(report);
    return atlasIds;
  } finally {
    const addedLayers = findAddedChildren(page, pageChildIds);
    addedLayers.forEach(layer => { markTemporaryLayer(layer); });
  }
}

/**
 * Exports a bundle with one generated atlas, leaving the document unchanged.
 * @param layers - Bundle layers.
 * @param options - Bundle export options.
 * @returns Bundle data with the generated atlas.
 */
async function exportGeneratedAtlasBundle(layers: BundleLayers, options: BundleExportOptions): Promise<BundleData> {
  const { gui, gameObjects } = layers;
  const originals = [ ...gui, ...gameObjects ];
  const rootNames = originals.map(layer => layer.name);
  const atlasName = resolvePulledAtlasName(rootNames);
  const page = figma.currentPage;
  removeMarkedTemporaryLayers(page);
  try {
    const copies = createExportCopies(originals);
    const copiedLayers = [ ...copies.values() ];
    const textureAtlasIds = await pullGeneratedAtlas(copiedLayers, atlasName, page);
    const guiCopies = pickCopies(gui, copies);
    const gameObjectCopies = pickCopies(gameObjects, copies);
    const basePackOptions = resolveBundleGUIPackOptions(options);
    const packOptions: GUIPackOptions = { ...basePackOptions, textureAtlasIds };
    const bundle = await exportPackedBundle({ gui: guiCopies, gameObjects: gameObjectCopies }, options, packOptions);
    return bundle;
  } finally {
    removeMarkedTemporaryLayers(page);
  }
}

/**
 * Exports a bundle as the options describe.
 * @param layers - GUI and game object layers.
 * @param options - Bundle export options.
 * @returns Bundle data.
 */
export async function exportBundle(layers: BundleLayers, options: BundleExportOptions): Promise<BundleData> {
  const bundle = options.vectorsAsSprites ? await exportGeneratedAtlasBundle(layers, options) : await exportPlainBundle(layers, options);
  return bundle;
}
