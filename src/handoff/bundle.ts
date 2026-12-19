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
import { createJobStepUpdate, ignoreJobProgress } from "utilities/jobs";
import { resolveBundleGUIPackOptions } from "utilities/templateReplacement";

/**
 * Bundle export stages, as shown in the job progress.
 */
const BUNDLE_EXPORT_STEPS = {
  generatedAtlas: "Generating atlas",
  gui: "Exporting GUI",
  gameObjects: "Exporting game collections",
  atlases: "Exporting atlases",
};

/**
 * Lists the stages a bundle export goes through with the given options.
 * @param options - Bundle export options.
 * @returns Stage names in order.
 */
function resolveBundleExportSteps(options: BundleExportOptions): string[] {
  const generatedAtlasSteps = options.vectorsAsSprites ? [ BUNDLE_EXPORT_STEPS.generatedAtlas ] : [];
  const atlasSteps = options.includeAtlases ? [ BUNDLE_EXPORT_STEPS.atlases ] : [];
  return [ ...generatedAtlasSteps, BUNDLE_EXPORT_STEPS.gui, BUNDLE_EXPORT_STEPS.gameObjects, ...atlasSteps ];
}

/**
 * Creates the stage reporter of a bundle export.
 * @param options - Bundle export options.
 * @param reportProgress - Job progress reporter.
 * @returns Stage reporter.
 */
function createBundleStepReporter(options: BundleExportOptions, reportProgress: JobProgressReporter): JobStepReporter {
  const steps = resolveBundleExportSteps(options);
  return step => {
    const update = createJobStepUpdate(steps, step);
    return reportProgress(update);
  };
}

/**
 * Exports the bundle's atlases, if the options include them.
 * @param layers - Bundle layers.
 * @param options - Bundle export options.
 * @param packOptions - GUI pack options; their atlas ids limit the GUI atlases.
 * @param reportStep - Stage reporter.
 * @returns Serialized atlases.
 */
async function exportBundleAtlases(layers: BundleLayers, options: BundleExportOptions, packOptions: GUIPackOptions, reportStep: JobStepReporter): Promise<SerializedAtlasData[]> {
  const { gui, gameObjects } = layers;
  const { textureAtlasIds } = packOptions;
  let atlases: SerializedAtlasData[] = [];
  if (options.includeAtlases) {
    await reportStep(BUNDLE_EXPORT_STEPS.atlases);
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
 * @param reportStep - Stage reporter.
 * @returns Bundle data.
 */
async function exportPackedBundle(layers: BundleLayers, options: BundleExportOptions, packOptions: GUIPackOptions, reportStep: JobStepReporter): Promise<BundleData> {
  const { gui, gameObjects } = layers;
  await reportStep(BUNDLE_EXPORT_STEPS.gui);
  const serializedGUIData = await exportGUI(gui, packOptions);
  await reportStep(BUNDLE_EXPORT_STEPS.gameObjects);
  const serializedGameCollectionsData = await exportGameCollections(gameObjects);
  const serializedAtlasData = await exportBundleAtlases(layers, options, packOptions, reportStep);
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
 * @param reportStep - Stage reporter.
 * @returns Bundle data.
 */
async function exportPlainBundle(layers: BundleLayers, options: BundleExportOptions, reportStep: JobStepReporter): Promise<BundleData> {
  const packOptions = resolveBundleGUIPackOptions(options);
  const bundle = await exportPackedBundle(layers, options, packOptions, reportStep);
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
 * @param reportStep - Stage reporter.
 * @returns Bundle data with the generated atlas.
 */
async function exportGeneratedAtlasBundle(layers: BundleLayers, options: BundleExportOptions, reportStep: JobStepReporter): Promise<BundleData> {
  const { gui, gameObjects } = layers;
  const originals = [ ...gui, ...gameObjects ];
  const rootNames = originals.map(layer => layer.name);
  const atlasName = resolvePulledAtlasName(rootNames);
  const page = figma.currentPage;
  removeMarkedTemporaryLayers(page);
  try {
    const copies = createExportCopies(originals);
    const copiedLayers = [ ...copies.values() ];
    await reportStep(BUNDLE_EXPORT_STEPS.generatedAtlas);
    const textureAtlasIds = await pullGeneratedAtlas(copiedLayers, atlasName, page);
    const guiCopies = pickCopies(gui, copies);
    const gameObjectCopies = pickCopies(gameObjects, copies);
    const basePackOptions = resolveBundleGUIPackOptions(options);
    const packOptions: GUIPackOptions = { ...basePackOptions, textureAtlasIds };
    const bundle = await exportPackedBundle({ gui: guiCopies, gameObjects: gameObjectCopies }, options, packOptions, reportStep);
    return bundle;
  } finally {
    removeMarkedTemporaryLayers(page);
  }
}

/**
 * Exports a bundle as the options describe.
 * @param layers - GUI and game object layers.
 * @param options - Bundle export options.
 * @param reportProgress - Job progress reporter.
 * @returns Bundle data.
 */
export async function exportBundle(layers: BundleLayers, options: BundleExportOptions, reportProgress: JobProgressReporter = ignoreJobProgress): Promise<BundleData> {
  const reportStep = createBundleStepReporter(options, reportProgress);
  const bundle = options.vectorsAsSprites ? await exportGeneratedAtlasBundle(layers, options, reportStep) : await exportPlainBundle(layers, options, reportStep);
  return bundle;
}
