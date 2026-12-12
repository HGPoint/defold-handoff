/**
 * The entry point for the Figma plugin application. It manages business logic, including atlases, GUI nodes, game objects, and the overall project.
 * @packageDocumentation
 */

import config from "config/config.json";
import { addSprites, cloneWithAtlas, copyAtlases, createAtlas, exportAtlases, exportGameCollectionAtlases, exportGUIAtlases, fitAtlases, fixAtlases, fixSprites, pullAtlasOutOfGUILayers, pullSpriteNamesFromAtlases, removeAtlases, sortAtlasesAlphabetically, sortAtlasesBySize, tryExtractSprite, tryRestoreAtlases, updateAtlas, updateAtlases, updateAtlasSprite, updateAtlasSprites } from "handoff/atlas";
import { BUNDLE_EXPORT_PRESETS, exportBundleWithOptions } from "handoff/bundle";
import { copyGameCollection, exportGameCollections, fixGameObjects, removeGameObjects, updateGameObject } from "handoff/gameCollection";
import { copyGUI, copyGUIScheme, exportGUI, fixGUI, logGUI, removeGUI, resetGUIOverrides, resetGUITreeOverrides, resizeGUIToScreen, tryFixGUIText, tryForceGUIChildrenOnScreen, tryMatchGUINodeToGUIChild, tryMatchGUINodeToGUIParent, updateGUI, updateGUINode } from "handoff/gui";
import { initializeProject, PROJECT_CONFIG, purgeUnusedData, updateProject } from "handoff/project";
import { exportGUIPSD } from "handoff/psd";
import { packSectionAtlases, removeSections, sortSectionAtlasesByName, updateSection } from "handoff/section";
import { exportGUISpineAttachments, exportGUISpines } from "handoff/spine";
import delay from "utilities/delay";
import { processDocumentChanges } from "utilities/document";
import { formatAtlasExtractionMessage } from "utilities/atlasExtractionPlan";
import { resolvePluginDataLabel } from "utilities/maintenance";
import { cleanUpLeftovers, keepNodeData, keepNodeDataEverywhere, removeLayerPluginData, resetGUINodeOverride, scanCurrentPage } from "utilities/maintenanceScan";
import { filterSwitchableTemplateOwners, findExportedTemplateLayers, recordTemplateExports, resolveTemplateOwners, switchTemplatesToReplacement } from "utilities/templateExport";
import { formatTemplatesWrittenMessage, resolveBundleGUIPackOptions } from "utilities/templateReplacement";
import { processError } from "utilities/error";
import { trySyncFollowingInstanceGUINodeData } from "utilities/guiOverrides";
import { findLayerPage, isFigmaComponentInstance, isFigmaSceneNode, isLayerAtlas, selectFigmaLayer, selectFigmaLayers } from "utilities/figma";
import { DEFAULT_PACK_OPTIONS } from "utilities/guiExport";
import { convertSelectionDataToSelectionUIData, pickAtlasesFromSelectionData, pickFirstAtlasFromSelectionData, pickFirstGameObjectFromSelectionData, pickFirstGUINodeFromSelectionData, pickFirstSpriteFromSelectionData, pickGameObjectsFromSelectionData, pickGUIFromSelectionData, pickLayersFromSelectionData, pickNodesFromSelectionData, pickSpritesFromSelectionData, reduceAtlasesFromSelectionData, reduceSelectionDataFromSelection } from "utilities/selection";
import { tryRestoreSlice9Placeholder } from "utilities/slice9";
import { createSlice9TrimmedCopy, extractSlice9TrimSource, resolveSlice9TrimTarget } from "utilities/slice9TrimLayer";

let SELECTION: SelectionData = { gui: [], atlases: [], sprites: [], layers: [], sections: [], gameObjects: [] };
let SELECTION_VERSION = 0;
let LAST_EXTRACTED_IMAGE_LAYER_ID: string | null = null;

/**
 * Initializes the plugin application.
 */
async function initializePlugin(): Promise<void> {
  await figma.loadAllPagesAsync();
  initializeUI();
  initializeProject();
  subscribeToMessages();
  updateSelection();
}

/**
 * Initializes the plugin's UI.
 */
function initializeUI(): void {
  const html = __html__.replace("{{defoldHandoffUIMode}}", `"${figma.command}"`);
  figma.showUI(html, { width: 400, height: 600 });
}

/**
 * Initializes the plugin message listeners.
 */
function subscribeToMessages(): void {
  figma.on("selectionchange", onSelectionChange);
  figma.on("documentchange", onDocumentChange);
  figma.on("currentpagechange", onCurrentPageChange);
  figma.ui.on("message", onUIMessage);
}

/**
 * Handler function for selection changes.
 */
function onSelectionChange(): void {
  updateSelection();
  tryResetLastExtractedImage();
}

/**
 * Handler function for switching pages: a Maintenance Mode scan report only describes the page it was made on, so it is cleared.
 */
function onCurrentPageChange(): void {
  tryPostMessageToUI("fileScanned", { maintenanceReport: null });
}

/**
 * Handler function for document changes.
 * @param event - The document change event.
 */
function onDocumentChange(event: DocumentChangeEvent): void {
  processDocumentChanges(event);
  updateSelection();
}

/**
 * Handler function for messages from the UI application.
 * @param message - The message from the UI application.
 * @async
 */
function onUIMessage(message: PluginMessage): void {
  try {
    processUIMessage(message);
  } catch (error) {
    processError(error as Error);
  }
}

/**
 * Attempts to post a message to the the UI application.
 * @param type - The message type.
 * @param data - The message data.
 */
function tryPostMessageToUI(type: PluginMessageAction, data: PluginMessagePayload): void {
  if (isUIAvailable()) {
    figma.ui.postMessage({ type, data });
  }
}


/**
 * Checks if the plugin UI is shown.
 * @returns True if the plugin UI is shown, otherwise false.
 */
function isUIAvailable(): boolean {
  return !!figma.ui;
}

/**
 * Resizes the plugin UI.
 * @param width - The width of the plugin UI.
 * @param height - The height of the plugin UI.
 */
function resizeUI({ width, height }: { width: number, height: number }): void {
  figma.ui.resize(width, height);
}

/**
 * Updates the selection data and sends it to the UI application.
 * @async
 */
async function updateSelection(): Promise<void> {
  SELECTION_VERSION += 1;
  const version = SELECTION_VERSION;
  SELECTION = reduceSelectionDataFromSelection();
  await Promise.all(SELECTION.gui.map(trySyncFollowingInstanceGUINodeData));
  const selectionUI = await convertSelectionDataToSelectionUIData(SELECTION);
  if (version === SELECTION_VERSION) {
    tryPostMessageToUI("selectionChanged", { selection: selectionUI });
  }
}

/**
 * Attempts to extract an image from a sprite layer.
 * @param layer - The Figma layer to attempt to extract the image from.
 * @returns The extracted image.
 * @async
 */
async function tryExtractImage(layer: SceneNode): Promise<WithNull<Uint8Array<ArrayBufferLike>>> {
  if (shouldExtractSprite(layer)) {
    return extractImage(layer);
  }
  return null;
}

/**
 * Determines if a sprite should be extracted.
 * @param layer - The Figma layer to check.
 * @returns True if the sprite should be extracted, otherwise false.
 */
function shouldExtractSprite(layer: SceneNode): boolean {
  return layer.id !== LAST_EXTRACTED_IMAGE_LAYER_ID;
}

async function extractImage(layer: SceneNode): Promise<WithNull<Uint8Array<ArrayBufferLike>>> {
  LAST_EXTRACTED_IMAGE_LAYER_ID = layer.id;
  const image = await tryExtractSprite(layer);
  return image;
}

function tryResetLastExtractedImage(): void {
  if (shouldResetLastExtractedImage()) {
    resetLastExtractedImage();
  }
}

/**
 * Determines whether the remembered extracted layer is no longer the selected one, so its image must be extracted again next time.
 * @returns True if the remembered layer should be forgotten, otherwise false.
 */
function shouldResetLastExtractedImage(): boolean {
  const [ layer ] = pickNodesFromSelectionData(SELECTION);
  return !!LAST_EXTRACTED_IMAGE_LAYER_ID && layer?.id !== LAST_EXTRACTED_IMAGE_LAYER_ID;
}

function resetLastExtractedImage(): void {
  LAST_EXTRACTED_IMAGE_LAYER_ID = null;
}

/**
 * Processes a message from the UI application.
 * @param message - The message from the UI application.
 */
function processUIMessage(message: PluginMessage): void {
  const { type, data } = message;
  if (type === "updateProject" && data?.project) {
    onUpdateProject(data.project);
  } else if (type === "purgeUnusedData") {
    onPurgeUnusedData();
  } else if (type === "scanFile") {
    onScanFile();
  } else if (type === "cleanUpLeftovers") {
    onCleanUpLeftovers();
  } else if (type === "selectLayerById" && data?.maintenanceTarget?.layerId) {
    onSelectLayerById(data.maintenanceTarget.layerId);
  } else if (type === "removeLayerPluginData" && data?.maintenanceTarget?.key) {
    onRemoveLayerPluginData(data.maintenanceTarget.key);
  } else if (type === "resetGUINodeOverride" && data?.maintenanceTarget?.key) {
    onResetGUINodeOverride(data.maintenanceTarget.key);
  } else if (type === "keepNodeData" && data?.maintenanceTarget?.layerId && data.maintenanceTarget.keep) {
    onKeepNodeData(data.maintenanceTarget.layerId, data.maintenanceTarget.keep);
  } else if (type === "keepNodeDataEverywhere" && data?.maintenanceTarget?.keep) {
    onKeepNodeDataEverywhere(data.maintenanceTarget.keep);
  } else if (type === "unmarkAtlasById" && data?.maintenanceTarget?.layerId) {
    onUnmarkAtlasById(data.maintenanceTarget.layerId);
  } else if (type === "logGUI") {
    onLogGUI();
  } else if (type === "exportGUI") {
    onExportGUI();
  } else if (type === "exportGUISpine") {
    onExportGUISpines();
  } else if (type === "exportGUISpineAttachments") {
    onExportGUISpineAttachments();
  } else if (type === "copyGUI") {
    onCopyGUI();
  } else if (type === "copyGUIScheme") {
    onCopyGUIScheme();
  } else if (type === "updateGUI" && data?.gui) {
    onUpdateGUI(data.gui);
  } else if (type === "updateGUINode" && data?.guiNode) {
    onUpdateGUINode(data.guiNode);
  } else if (type === "removeGUI") {
    onRemoveGUI();
  } else if (type === "removeGUIOverrides") {
    onRemoveGUIOverrides();
  } else if (type === "removeGUITreeOverrides") {
    onRemoveGUITreeOverrides();
  } else if (type === "switchTemplatesToReplacement") {
    onSwitchTemplatesToReplacement();
  } else if (type === "fixGUI") {
    onFixGUI();
  } else if (type === "fixGUIText") {
    onFixGUIText();
  } else if (type === "matchGUINodeToGUIParent") {
    onMatchGUINodeToGUIParent();
  } else if (type === "matchGUINodeToGUIChild") {
    onMatchGUINodeToGUIChild();
  } else if (type === "resizeGUIToScreen") {
    onResizeGUIToScreen();
  } else if (type === "forceGUIChildrenOnScreen") {
    onForceGUIChildrenOnScreen();
  } else if (type === "exportGameCollections") {
    onExportGameCollections();
  } else if (type === "copyGameCollection") {
    onCopyGameCollection();
  } else if (type === "updateGameObject" && data?.gameObject) {
    onUpdateGameObject(data.gameObject);
  } else if (type === "removeGameObjects") {
    onRemoveGameObjects();
  } else if (type === "fixGameObjects") {
    onFixGameObjects();
  } else if (type === "exportAtlases") {
    onExportAtlases();
  } else if (type === "exportGUIAtlases") {
    onExportGUIAtlases();
  } else if (type === "exportGameCollectionAtlases") {
    onExportGameCollectionAtlases();
  } else if (type === "exportSprites" && data?.option && typeof data.option === "number") {
    onExportSprites(data.option);
  } else if (type === "createAtlas") {
    onCreateAtlas();
  } else if (type === "restoreAtlases") {
    onRestoreAtlases();
  } else if (type === "addSprites") {
    onAddSprites();
  } else if (type === "updateAtlas" && data?.atlas) {
    onUpdateAtlas(data.atlas);
  } else if (type === "updateAtlases" && data?.atlasesSettings) {
    onUpdateAtlases(data.atlasesSettings);
  } else if (type === "removeAtlases") {
    onRemoveAtlases();
  } else if (type === "fixAtlases") {
    onFixAtlases();
  } else if (type === "sortAtlasesSize") {
    onSortAtlasesBySize();
  } else if (type === "sortAtlasesAlphabet") {
    onSortAtlasesAlphabetically();
  } else if (type === "fitAtlases") {
    onFitAtlases();
  } else if (type === "copyAtlases")  {
    onCopyAtlases();
  } else if (type === "pullAtlasOutOfGUI") {
    onPullAtlasOutOfGUI();
  } else if (type === "cloneWithAtlas") {
    onCloneWithAtlas();
  } else if (type === "updateSprite" && data?.sprite) {
    onUpdateSprite(data.sprite);
  } else if (type === "updateSprites" && data?.spritesSettings) {
    onUpdateSprites(data.spritesSettings);
  } else if (type === "fixSprites") {
    onFixSprites();
  } else if (type === "updateSection" && data?.section) {
    onUpdateSection(data.section);
  } else if (type === "removeSections") {
    onRemoveSections();
  } else if (type === "sortSectionAtlasesName") {
    onSortSectionAtlasesByName();
  } else if (type === "packSectionAtlases") {
    onPackSectionAtlases();
  } else if (type === "exportBundle") {
    onExportBundle();
  } else if (type === "exportBareBundle") {
    onExportBareBundle();
  } else if (type === "exportBundleWithoutTemplates") {
    onExportBundleWithoutTemplates();
  } else if (type === "exportCustomBundle" && data?.bundleExportOptions) {
    onExportCustomBundle(data.bundleExportOptions);
  } else if (type === "exportGeneratedAtlasBundle") {
    onExportGeneratedAtlasBundle();
  } else if (type === "exportGUIPSD") {
    onExportGUIPSD();
  } else if (type === "restoreSlice9") {
    onRestoreSlice9();
  } else if (type === "requestSlice9TrimSource") {
    onRequestSlice9TrimSource();
  } else if (type === "createSlice9TrimmedCopy" && data?.slice9TrimResult) {
    onCreateSlice9TrimmedCopy(data.slice9TrimResult);
  } else if (type === "pullSpriteNames") {
    onPullSpriteNames();
  } else if (type === "requestImage") {
    onRequestImage();
  } else if (type === "collapseUI") {
    onCollapseUI();
  } else if (type === "expandUI") {
    onExpandUI();
  }
}

function onUpdateProject(data: Partial<ProjectData>): void {
  updateProject(data);
  figma.notify("Project updated");
}

function onPurgeUnusedData(): void {
  purgeUnusedData();
  figma.notify("Unused data purged");
}

function onScanFile(): void {
  scanCurrentPage()
    .then(onFileScanned)
    .catch(processError);
}

function onFileScanned(report: MaintenanceReportUIData): void {
  tryPostMessageToUI("fileScanned", { maintenanceReport: report });
  figma.notify(`Page "${report.pageName}" scanned: ${report.scannedCount} layers with plugin data`);
}

function onCleanUpLeftovers(): void {
  cleanUpLeftovers()
    .then(onLeftoversCleanedUp)
    .catch(processError);
}

function onLeftoversCleanedUp(removedCount: number): void {
  figma.notify(removedCount === 1 ? "1 leftover removed" : `${removedCount} leftovers removed`);
  updateSelection();
  onScanFile();
}

function onSelectLayerById(layerId: string): void {
  findLayerById(layerId)
    .then(onLayerFound)
    .catch(processError);
}

async function findLayerById(layerId: string): Promise<WithNull<SceneNode>> {
  const layer = await figma.getNodeByIdAsync(layerId);
  return layer && isFigmaSceneNode(layer) ? layer : null;
}

function onLayerFound(layer: WithNull<SceneNode>): void {
  if (layer) {
    showLayer(layer)
      .catch(processError);
  } else {
    figma.notify("That layer no longer exists. Scan the file again.");
  }
}

async function showLayer(layer: SceneNode): Promise<void> {
  const page = findLayerPage(layer);
  if (page && page !== figma.currentPage) {
    await figma.setCurrentPageAsync(page);
  }
  selectFigmaLayer(layer);
}

function onRemoveLayerPluginData(key: string): void {
  const layers = figma.currentPage.selection;
  figma.commitUndo();
  Promise.all(layers.map(layer => removeLayerPluginData(layer, key)))
    .then(() => { onLayerPluginDataRemoved(key); })
    .catch(processError);
}

function onLayerPluginDataRemoved(key: string): void {
  figma.commitUndo();
  updateSelection();
  figma.notify(`${resolvePluginDataLabel(key)} removed`);
}

function onResetGUINodeOverride(key: string): void {
  const [ layer ] = figma.currentPage.selection;
  if (layer && isFigmaComponentInstance(layer)) {
    resetGUINodeOverride(layer, key as keyof PluginGUINodeData)
      .then(onGUINodeOverrideReset)
      .catch(processError);
  }
}

function onGUINodeOverrideReset(): void {
  updateSelection();
  figma.notify("Setting reset to main component");
}

function onKeepNodeData(layerId: string, keep: "gui" | "gameObject"): void {
  findLayerById(layerId)
    .then(layer => onKeepNodeDataLayerFound(layer, keep))
    .catch(processError);
}

function onKeepNodeDataLayerFound(layer: WithNull<SceneNode>, keep: "gui" | "gameObject"): void {
  if (layer) {
    keepNodeData(layer, keep)
      .then(() => { onNodeDataKept(keep); })
      .catch(processError);
  }
}

function onNodeDataKept(keep: "gui" | "gameObject"): void {
  updateSelection();
  figma.notify(keep === "gui" ? "Game object settings removed" : "GUI settings removed");
  onScanFile();
}

function onKeepNodeDataEverywhere(keep: "gui" | "gameObject"): void {
  keepNodeDataEverywhere(keep)
    .then(onNodeDataKeptEverywhere)
    .catch(processError);
}

function onNodeDataKeptEverywhere(changedCount: number): void {
  updateSelection();
  figma.notify(`${changedCount} layers cleaned up`);
  onScanFile();
}

function onUnmarkAtlasById(layerId: string): void {
  findLayerById(layerId)
    .then(onUnmarkAtlasLayerFound)
    .catch(processError);
}

function onUnmarkAtlasLayerFound(layer: WithNull<SceneNode>): void {
  if (layer && isLayerAtlas(layer)) {
    removeAtlases([ layer ]);
    figma.notify("Atlas unmarked");
    onScanFile();
  }
}

function onLogGUI(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  logGUI(gui);
}

function onExportGUI(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  const templateLayers = findExportedTemplateLayers(gui, DEFAULT_PACK_OPTIONS);
  exportGUI(gui)
    .then(exportedGUI => onGUIExported(exportedGUI, templateLayers))
    .catch(processError);
}

function onGUIExported(gui: SerializedGUIData[], templateLayers: ExportableLayer[]): void {
  const bundle = { gui };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("guiExported", data);
  updateSelection();
  notifyExportWithTemplates("GUI exported", templateLayers);
}

/**
 * Notifies about a finished export; when it wrote template files, remembers when and offers to switch them to references.
 * @param message - The export notification.
 * @param templateLayers - The layers the export wrote as template files.
 */
function notifyExportWithTemplates(message: string, templateLayers: ExportableLayer[]): void {
  resolveTemplateOwners(templateLayers)
    .then(owners => onTemplatesWritten(message, owners))
    .catch(processError);
}

function onTemplatesWritten(message: string, owners: DataLayer[]): void {
  if (owners.length) {
    const exportedAt = new Date().toISOString();
    recordTemplateExports(owners, exportedAt);
    const switchableOwners = filterSwitchableTemplateOwners(owners);
    const templatesMessage = formatTemplatesWrittenMessage(message, owners.length);
    const button = { text: "Switch to Replace with Template", action: () => { onSwitchTemplatesRequested(switchableOwners); } };
    const options: NotificationOptions = switchableOwners.length ? { timeout: 10000, button } : {};
    figma.notify(templatesMessage, options);
  } else {
    figma.notify(message);
  }
}

function onSwitchTemplatesRequested(owners: DataLayer[]): void {
  switchTemplatesToReplacement(owners)
    .then(onTemplatesSwitched)
    .catch(processError);
}

function onTemplatesSwitched(switchedCount: number): void {
  updateSelection();
  const templates = switchedCount === 1 ? "1 template" : `${switchedCount} templates`;
  figma.notify(`${templates} switched to Replace with Template`);
}

function onSwitchTemplatesToReplacement(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  resolveTemplateOwners(gui)
    .then(onSwitchTemplatesRequested)
    .catch(processError);
}

function onCopyGUI(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  copyGUI(layer)
    .then(onGUICopied)
    .catch(processError);
}

function onGUICopied(gui: SerializedGUIData): void {
  const bundle = { gui: [ gui ] };
  const data = { bundle };
  tryPostMessageToUI("guiCopied", data);
  updateSelection();
  figma.notify("GUI node copied");
}

function onCopyGUIScheme(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  copyGUIScheme(layer)
    .then(onGUISchemeCopied)
    .catch(processError);
}

function onGUISchemeCopied(guiData: SerializedGUIData): void {
  const { data: scheme } = guiData;
  const data = { scheme };
  tryPostMessageToUI("guiSchemeCopied", data);
  figma.notify("Node ids copied");
}

function onUpdateGUI(data: PluginGUINodeData[]): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  updateGUI(gui, data);
}

function onUpdateGUINode(data: PluginGUINodeData): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  updateGUINode(layer, data);
}

function onRemoveGUI(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  removeGUI(gui);
  updateSelection();
  figma.notify("GUI settings cleared");
}

function onRemoveGUIOverrides(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  resetGUIOverrides(gui)
    .then(onGUIOverridesRemoved);
}

function onRemoveGUITreeOverrides(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  resetGUITreeOverrides(gui)
    .then(onGUITreeOverridesRemoved);
}

function onGUITreeOverridesRemoved(resetCount: number): void {
  updateSelection();
  const message = resetCount === 1 ? "Reset 1 instance to main component" : `Reset ${resetCount} instances to main components`;
  figma.notify(message);
}

function onGUIOverridesRemoved(): void {
  updateSelection();
  figma.notify("Reset to main component");
}

function onFixGUI(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  fixGUI(gui);
  delay(200)
    .then(onGUFixed);
}

function onGUFixed(): void {
  updateSelection();
  figma.notify("Properties inferred from Figma");
}

function onFixGUIText(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryFixGUIText(layer);
  updateSelection();
  figma.notify("Text style re-read");
}

function onMatchGUINodeToGUIParent(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryMatchGUINodeToGUIParent(layer);
  figma.notify("Fitted to parent");
}

function onMatchGUINodeToGUIChild(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryMatchGUINodeToGUIChild(layer);
  figma.notify("Parent fitted to node");
}

function onResizeGUIToScreen(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  resizeGUIToScreen(gui);
  figma.notify("Resized to screen");
}

function onForceGUIChildrenOnScreen(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryForceGUIChildrenOnScreen(layer);
  figma.notify("Children placed relative to screen");
}

function onExportGameCollections(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  exportGameCollections(gameObjects)
    .then(onGameCollectionsExported)
    .catch(processError);
}

function onGameCollectionsExported(gameObjects: SerializedGameCollectionData[]): void {
  const bundle = { gameObjects };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("gameCollectionsExported", data);
  updateSelection();
  figma.notify("Game collections exported");
}

function onCopyGameCollection(): void {
  const layer = pickFirstGameObjectFromSelectionData(SELECTION);
  copyGameCollection(layer)
    .then(onGameCollectionCopied)
    .catch(processError);
}

function onGameCollectionCopied(gameObject: SerializedGameCollectionData): void {
  const bundle = { gameObjects: [ gameObject ] };
  const data = { bundle };
  tryPostMessageToUI("gameCollectionCopied", data);
  updateSelection();
  figma.notify("Game collection copied");
}

function onUpdateGameObject(data: PluginGameObjectData): void {
  const layer = pickFirstGameObjectFromSelectionData(SELECTION);
  updateGameObject(layer, data);
}

function onRemoveGameObjects(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  removeGameObjects(gameObjects);
  updateSelection();
  figma.notify("Game object settings cleared");
}

function onFixGameObjects(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  fixGameObjects(gameObjects);
  delay(200)
    .then(onGameObjectsFixed);
}

function onGameObjectsFixed(): void {
  updateSelection();
  figma.notify("Properties inferred from Figma");
}

function onExportAtlases(): void {
  const atlases = reduceAtlasesFromSelectionData(SELECTION);
  exportAtlases(atlases)
    .then(onAtlasesExported)
    .catch(processError);
  }

  
function onExportGUIAtlases(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  exportGUIAtlases(gui, false, DEFAULT_PACK_OPTIONS)
    .then(onAtlasesExported)
    .catch(processError);
}

function onExportGameCollectionAtlases(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  exportGameCollectionAtlases(gameObjects)
    .then(onAtlasesExported)
    .catch(processError);
}

function onAtlasesExported(atlases: SerializedAtlasData[]): void {
  const bundle = { atlases };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("atlasesExported", data);
  figma.notify("Atlases exported");
}

function onExportSprites(scale: number = 1): void {
  const atlases = reduceAtlasesFromSelectionData(SELECTION);
  exportAtlases(atlases, scale)
    .then(onSpritesExported)
    .catch(processError);
}

function onSpritesExported(atlases: SerializedAtlasData[]): void {
  const bundle = { atlases };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("spritesExported", data);
  figma.notify("Sprites exported");
}

function onCreateAtlas(): void {
  const layers = pickLayersFromSelectionData(SELECTION);
  const atlas = createAtlas(layers);
  selectFigmaLayer(atlas);
  figma.notify("Atlas created");
}

function onRestoreAtlases(): void {
  const layers = pickLayersFromSelectionData(SELECTION);
  tryRestoreAtlases(layers);
  updateSelection();
  figma.notify("Atlases marked");
}

function onAddSprites(): void {
  const atlas = pickFirstAtlasFromSelectionData(SELECTION);
  const layers = pickLayersFromSelectionData(SELECTION);
  addSprites(atlas, layers);
  selectFigmaLayer(atlas);
  figma.notify("Sprites added to atlas");
}

function onUpdateAtlas(data: PluginAtlasData): void {
  const atlas = pickFirstAtlasFromSelectionData(SELECTION);
  updateAtlas(atlas, data);
}

function onUpdateAtlases(data: PluginAtlasesData): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  updateAtlases(atlases, data)
    .catch(processError);
}

function onRemoveAtlases(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  removeAtlases(atlases);
  updateSelection();
  figma.notify("Atlases unmarked");
}

function onFixAtlases(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  fixAtlases(atlases);
  figma.notify("Atlases tidied up");
}

function onSortAtlasesBySize(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  sortAtlasesBySize(atlases);
  figma.notify("Sprites sorted by size");
}

function onSortAtlasesAlphabetically(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  sortAtlasesAlphabetically(atlases);
  figma.notify("Sprites sorted by name");
}

function onFitAtlases(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  fitAtlases(atlases);
  figma.notify("Atlases fitted");
}

function onCopyAtlases(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  const copies = copyAtlases(atlases);
  selectFigmaLayers(copies, true);
  updateSelection();
  figma.notify("Atlases copied");
}

function onPullAtlasOutOfGUI(): void {
  const layers = pickNodesFromSelectionData(SELECTION);
  pullAtlasOutOfGUILayers(layers)
    .then(onAtlasPulledOutOfGUI)
    .catch(processError);
}

function onAtlasPulledOutOfGUI(report: AtlasExtractionReport): void {
  const message = formatAtlasExtractionMessage(report);
  updateSelection();
  figma.notify(message);
}

function onCloneWithAtlas(): void {
  const layers = pickNodesFromSelectionData(SELECTION);
  cloneWithAtlas(layers)
    .then(onClonedWithAtlas)
    .catch(processError);
}

function onClonedWithAtlas(result: LayerCloneResult): void {
  const { report, clones } = result;
  const message = formatAtlasExtractionMessage(report);
  selectFigmaLayers(clones, true);
  updateSelection();
  figma.notify(`Cloned. ${message}`);
}

function onUpdateSprite(data: PluginSpriteData): void {
  const sprite = pickFirstSpriteFromSelectionData(SELECTION);
  updateAtlasSprite(sprite, data);
}

function onUpdateSprites(data: PluginSpritesData): void {
  const sprites = pickSpritesFromSelectionData(SELECTION);
  updateAtlasSprites(sprites, data);
}

function onFixSprites(): void {
  const sprites = pickSpritesFromSelectionData(SELECTION);
  fixSprites(sprites);
  updateSelection();
  figma.notify("Sprites tidied up");
}

function onExportGUISpines(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  exportGUISpines(gui)
    .then(onGUISpinesExported)
    .catch(processError);
}

function onExportGUISpineAttachments(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  exportGUISpineAttachments(gui)
    .then(onGUISpinesExported)
    .catch(processError);
}

function onGUISpinesExported(bundle: BundleData): void {
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("spinesExported", data);
  figma.notify("GUI exported as Spine");
}

function onUpdateSection(data: PluginSectionData): void {
  const { sections: [ section ] } = SELECTION;
  updateSection(section, data);
}

function onRemoveSections(): void {
  const { sections } = SELECTION;
  removeSections(sections);
  updateSelection();
  figma.notify("Section settings cleared");
}

function onSortSectionAtlasesByName(): void {
  const { sections } = SELECTION;
  sortSectionAtlasesByName(sections);
  figma.notify("Atlases packed by name");
}

function onPackSectionAtlases(): void {
  const { sections } = SELECTION;
  packSectionAtlases(sections);
  figma.notify("Atlases packed tightly");
}

function onExportBundle(): void {
  startBundleExport(BUNDLE_EXPORT_PRESETS.standard);
}

function onExportBareBundle(): void {
  startBundleExport(BUNDLE_EXPORT_PRESETS.usedSpritesOnly);
}

function onExportGeneratedAtlasBundle(): void {
  startBundleExport(BUNDLE_EXPORT_PRESETS.vectorsAsSprites);
}

function onExportBundleWithoutTemplates(): void {
  startBundleExport(BUNDLE_EXPORT_PRESETS.skipTemplates);
}

function onExportCustomBundle(options: BundleExportOptions): void {
  startBundleExport(options);
}

/**
 * Exports the selected GUI and game objects as a bundle with the given options.
 * @param options - The bundle export options.
 */
function startBundleExport(options: BundleExportOptions): void {
  const { gui, gameObjects } = SELECTION;
  const bundle = { gui, gameObjects };
  const packOptions = resolveBundleGUIPackOptions(options);
  const templateLayers = findExportedTemplateLayers(gui, packOptions);
  exportBundleWithOptions(bundle, options)
    .then(exportedBundle => onBundleExported(exportedBundle, templateLayers))
    .catch(processError);
}

function onBundleExported(bundle: BundleData, templateLayers: ExportableLayer[]): void {
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("bundleExported", data);
  updateSelection();
  notifyExportWithTemplates("Bundle exported", templateLayers);
}

function onExportGUIPSD(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  exportGUIPSD(gui)
    .then(onGUIPSDExported)
    .catch(processError);
}

function onGUIPSDExported(psd: SerializedPSDData[]): void {
  const bundle = { psd };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("psdExported", data);
  figma.notify("GUI exported as PSD");
}

function onRequestImage(): void {
  const [ layer ] = pickNodesFromSelectionData(SELECTION);
  tryExtractImage(layer)
    .then(onImageExtracted)
    .catch(processError);
}

function onImageExtracted(image?: WithNull<Uint8Array>): void {
  if (image) {
    const data = { image };
    tryPostMessageToUI("imageExtracted", data);
    figma.notify("Image extracted");
  }
}

function onRestoreSlice9(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryRestoreSlice9Placeholder(layer, "defoldGUINode")
    .then(onSlice9Restored)
    .catch(processError);
}

function onSlice9Restored(): void {
  updateSelection();
  figma.notify("Slice 9 refreshed");
}

function onPullSpriteNames(): void {
  const layers = pickNodesFromSelectionData(SELECTION);
  pullSpriteNamesFromAtlases(layers)
    .then(onSpriteNamesPulled)
    .catch(processError);
}

function onSpriteNamesPulled(): void {
  updateSelection();
}

function onRequestSlice9TrimSource(): void {
  const layer = resolveSlice9TrimTarget(SELECTION);
  if (layer) {
    extractSlice9TrimSource(layer)
      .then(onSlice9TrimSourceExtracted)
      .catch(processError);
  }
}

function onSlice9TrimSourceExtracted(source: Slice9TrimSourceData): void {
  tryPostMessageToUI("slice9TrimSourceExtracted", { slice9TrimSource: source });
}

function onCreateSlice9TrimmedCopy(result: Slice9TrimResultData): void {
  createSlice9TrimmedCopy(result)
    .then(onSlice9TrimmedCopyCreated)
    .catch(processError);
}

function onSlice9TrimmedCopyCreated(copy: WithNull<RectangleNode>): void {
  if (copy) {
    selectFigmaLayer(copy, true);
    figma.notify("Trimmed copy created");
  } else {
    figma.notify("Trimmed copy not created: the original layer no longer exists");
  }
}

function onCollapseUI(): void {
  const { uiSize: { collapsed } } = config;
  resizeUI(collapsed);
}

function onExpandUI(): void {
  const { uiSize: { expanded } } = config;
  resizeUI(expanded);
}

initializePlugin();
