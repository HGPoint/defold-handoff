/**
 * Plugin entry point: routes UI messages and Figma events to the handoff endpoints.
 * @packageDocumentation
 */

import config from "config/config.json";
import { DEFAULT_PACK_OPTIONS } from "config/constants";
import { addSprites, cloneWithAtlas, copyAtlases, createAtlas, exportAtlases, exportGameCollectionAtlases, exportGUIAtlases, fitAtlases, fixAtlases, fixSprites, pullAtlasOutOfGUILayers, pullSpriteNamesFromAtlases, removeAtlases, sortAtlasesAlphabetically, sortAtlasesBySize, tryExtractSprite, tryRestoreAtlases, updateAtlas, updateAtlases, updateAtlasSprite, updateAtlasSprites } from "handoff/atlas";
import { exportBundle } from "handoff/bundle";
import { copyGameCollection, exportGameCollections, fixGameObjects, removeGameObjects, updateGameObject } from "handoff/gameCollection";
import { copyGUI, copyGUIScheme, exportGUI, fixGUI, logGUI, removeGUI, resetGUIOverrides, resetGUITreeOverrides, resizeGUIToScreen, tryFixGUIText, tryForceGUIChildrenOnScreen, tryMatchGUINodeToGUIChild, tryMatchGUINodeToGUIParent, updateGUI, updateGUINode } from "handoff/gui";
import { initializeProject, updateProject } from "handoff/project";
import { exportGUIPSD } from "handoff/psd";
import { packSectionAtlases, removeSections, sortSectionAtlasesByName, updateSection } from "handoff/section";
import { exportGUISpineAttachments, exportGUISpines } from "handoff/spine";
import { processDocumentChanges } from "utilities/document";
import { formatAtlasExtractionMessage } from "utilities/atlasExtractionPlan";
import { resolvePluginDataLabel } from "utilities/maintenance";
import { cleanUpLeftovers, keepNodeData, keepNodeDataEverywhere, removeLayerPluginData, resetGUINodeOverride, scanCurrentPage } from "utilities/maintenanceScan";
import { PROJECT_CONFIG, resolveProjectTargetScaleRatio } from "utilities/projectSettings";
import { filterSwitchableTemplateOwners, findExportedTemplateLayers, recordTemplateExports, resolveTemplateOwners, switchTemplatesToReplacement } from "utilities/templateExport";
import { formatTemplatesWrittenMessage, resolveBundleGUIPackOptions } from "utilities/templateReplacement";
import { collectTransformedSpriteNames, formatStraightenedSpritesMessage, formatTransformedSpritesWarning, resolveTransformedSpritesNoticeOptions } from "utilities/spriteTransformNotice";
import { processError } from "utilities/error";
import { trySyncFollowingInstanceGUINodeData } from "utilities/guiOverrides";
import { findLayerPage, isFigmaComponentInstance, isFigmaSceneNode, isLayerAtlas, selectFigmaLayer, selectFigmaLayers } from "utilities/figma";
import { convertSelectionDataToSelectionUIData, pickAtlasesFromSelectionData, pickFirstAtlasFromSelectionData, pickFirstGameObjectFromSelectionData, pickFirstGUINodeFromSelectionData, pickFirstSpriteFromSelectionData, pickGameObjectsFromSelectionData, pickGUIFromSelectionData, pickLayersFromSelectionData, pickNodesFromSelectionData, pickSpritesFromSelectionData, reduceAtlasesFromSelectionData, reduceSelectionDataFromSelection } from "utilities/selection";
import { tryRestoreSlice9Placeholder } from "utilities/slice9";
import { createSlice9TrimmedCopy, extractSlice9TrimSource, resolveSlice9TrimTarget } from "utilities/slice9TrimLayer";

/**
 * Current selection, sorted by kind.
 */
let SELECTION: SelectionData = { gui: [], atlases: [], sprites: [], layers: [], sections: [], gameObjects: [] };

/**
 * Counter that discards outdated selection updates.
 */
let SELECTION_VERSION = 0;

/**
 * Id of the layer whose image was last sent to the UI.
 */
let LAST_EXTRACTED_IMAGE_LAYER_ID: string | null = null;

/**
 * Handler of each message the UI sends; the compiler requires one for every request type.
 */
const UI_MESSAGE_HANDLERS: Record<PluginRequestAction, UIMessageHandler> = {
  updateProject: ({ project }) => callIfSet(project, onUpdateProject),
  scanFile: onScanFile,
  cleanUpLeftovers: onCleanUpLeftovers,
  selectLayerById: ({ maintenanceTarget }) => callIfSet(maintenanceTarget?.layerId, onSelectLayerById),
  removeLayerPluginData: ({ maintenanceTarget }) => callIfSet(maintenanceTarget?.key, onRemoveLayerPluginData),
  resetGUINodeOverride: ({ maintenanceTarget }) => callIfSet(maintenanceTarget?.key, onResetGUINodeOverride),
  keepNodeData: ({ maintenanceTarget }) => callIfSet(maintenanceTarget, onKeepNodeDataTarget),
  keepNodeDataEverywhere: ({ maintenanceTarget }) => callIfSet(maintenanceTarget?.keep, onKeepNodeDataEverywhere),
  unmarkAtlasById: ({ maintenanceTarget }) => callIfSet(maintenanceTarget?.layerId, onUnmarkAtlasById),
  logGUI: onLogGUI,
  exportGUI: onExportGUI,
  exportGUISpine: onExportGUISpines,
  exportGUISpineAttachments: onExportGUISpineAttachments,
  copyGUI: onCopyGUI,
  copyGUIScheme: onCopyGUIScheme,
  updateGUI: ({ gui }) => callIfSet(gui, onUpdateGUI),
  updateGUINode: ({ guiNode }) => callIfSet(guiNode, onUpdateGUINode),
  removeGUI: onRemoveGUI,
  removeGUIOverrides: onRemoveGUIOverrides,
  removeGUITreeOverrides: onRemoveGUITreeOverrides,
  switchTemplatesToReplacement: onSwitchTemplatesToReplacement,
  fixGUI: onFixGUI,
  fixGUIText: onFixGUIText,
  matchGUINodeToGUIParent: onMatchGUINodeToGUIParent,
  matchGUINodeToGUIChild: onMatchGUINodeToGUIChild,
  resizeGUIToScreen: onResizeGUIToScreen,
  forceGUIChildrenOnScreen: onForceGUIChildrenOnScreen,
  exportGameCollections: onExportGameCollections,
  copyGameCollection: onCopyGameCollection,
  updateGameObject: ({ gameObject }) => callIfSet(gameObject, onUpdateGameObject),
  removeGameObjects: onRemoveGameObjects,
  fixGameObjects: onFixGameObjects,
  exportAtlases: onExportAtlases,
  exportGUIAtlases: onExportGUIAtlases,
  exportGameCollectionAtlases: onExportGameCollectionAtlases,
  exportSprites: ({ option }) => callIfSet(option, onExportSpritesOption),
  createAtlas: onCreateAtlas,
  restoreAtlases: onRestoreAtlases,
  addSprites: onAddSprites,
  updateAtlas: ({ atlas }) => callIfSet(atlas, onUpdateAtlas),
  updateAtlases: ({ atlasesSettings }) => callIfSet(atlasesSettings, onUpdateAtlases),
  removeAtlases: onRemoveAtlases,
  fixAtlases: onFixAtlases,
  sortAtlasesSize: onSortAtlasesBySize,
  sortAtlasesAlphabet: onSortAtlasesAlphabetically,
  fitAtlases: onFitAtlases,
  copyAtlases: onCopyAtlases,
  pullAtlasOutOfGUI: onPullAtlasOutOfGUI,
  cloneWithAtlas: onCloneWithAtlas,
  updateSprite: ({ sprite }) => callIfSet(sprite, onUpdateSprite),
  updateSprites: ({ spritesSettings }) => callIfSet(spritesSettings, onUpdateSprites),
  fixSprites: onFixSprites,
  updateSection: ({ section }) => callIfSet(section, onUpdateSection),
  removeSections: onRemoveSections,
  sortSectionAtlasesName: onSortSectionAtlasesByName,
  packSectionAtlases: onPackSectionAtlases,
  exportBundle: ({ bundleExportOptions }) => onExportBundle(bundleExportOptions),
  exportGUIPSD: onExportGUIPSD,
  restoreSlice9: onRestoreSlice9,
  requestSlice9TrimSource: onRequestSlice9TrimSource,
  createSlice9TrimmedCopy: ({ slice9TrimResult }) => callIfSet(slice9TrimResult, onCreateSlice9TrimmedCopy),
  pullSpriteNames: onPullSpriteNames,
  requestImage: onRequestImage,
  showUIError: ({ errorMessage }) => callIfSet(errorMessage, onShowUIError),
  collapseUI: onCollapseUI,
  expandUI: onExpandUI,
};

/**
 * Starts the plugin.
 */
async function initializePlugin(): Promise<void> {
  await figma.loadAllPagesAsync();
  initializeUI();
  initializeProject();
  subscribeToMessages();
  updateSelection();
}

/**
 * Shows the plugin UI in the launched mode.
 */
function initializeUI(): void {
  const html = __html__.replace("{{defoldHandoffUIMode}}", `"${figma.command}"`);
  figma.showUI(html, { width: 400, height: 600 });
}

/**
 * Subscribes to Figma events and UI messages.
 */
function subscribeToMessages(): void {
  figma.on("selectionchange", onSelectionChange);
  // eslint-disable-next-line @figma/figma-plugins/dynamic-page-documentchange-event-advice
  figma.on("documentchange", onDocumentChange);
  figma.on("currentpagechange", onCurrentPageChange);
  figma.ui.on("message", onUIMessage);
}

/**
 * Handles selection changes.
 */
function onSelectionChange(): void {
  updateSelection();
  tryResetLastExtractedImage();
}

/**
 * Handles page switches by clearing the page scan report.
 */
function onCurrentPageChange(): void {
  tryPostMessageToUI("fileScanned", { maintenanceReport: null });
}

/**
 * Handles document changes.
 * @param event - Document change event.
 */
function onDocumentChange(event: DocumentChangeEvent): void {
  processDocumentChanges(event);
  updateSelection();
}

/**
 * Handles a message from the UI.
 * @param message - UI message.
 */
function onUIMessage(message: PluginRequestMessage): void {
  try {
    processUIMessage(message);
  } catch (error) {
    processError(error as Error);
  }
}

/**
 * Posts a message to the UI, if it is shown.
 * @param type - Message type.
 * @param data - Message data.
 */
function tryPostMessageToUI(type: UIUpdateAction, data: PluginMessagePayload): void {
  if (isUIAvailable()) {
    figma.ui.postMessage({ type, data });
  }
}


/**
 * Checks whether the plugin UI is shown.
 * @returns Whether the UI is shown.
 */
function isUIAvailable(): boolean {
  return !!figma.ui;
}

/**
 * Resizes the plugin UI.
 * @param size - New UI size.
 */
function resizeUI({ width, height }: { width: number, height: number }): void {
  figma.ui.resize(width, height);
}

/**
 * Refreshes the selection in the background; failures are reported, not thrown.
 */
function updateSelection(): void {
  refreshSelection()
    .catch(processError);
}

/**
 * Rebuilds the selection data and sends it to the UI.
 */
async function refreshSelection(): Promise<void> {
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
 * Extracts a sprite layer's image, unless it was just sent.
 * @param layer - Sprite layer.
 * @returns Image, or null if skipped.
 */
async function tryExtractImage(layer: SceneNode): Promise<WithNull<Uint8Array<ArrayBufferLike>>> {
  if (shouldExtractSprite(layer)) {
    return extractImage(layer);
  }
  return null;
}

/**
 * Checks whether a layer's image needs extracting.
 * @param layer - Layer to check.
 * @returns Whether to extract it.
 */
function shouldExtractSprite(layer: SceneNode): boolean {
  return layer.id !== LAST_EXTRACTED_IMAGE_LAYER_ID;
}

/**
 * Extracts a sprite layer's image and remembers the layer.
 * @param layer - Sprite layer.
 * @returns Image, or null if not found.
 */
async function extractImage(layer: SceneNode): Promise<WithNull<Uint8Array<ArrayBufferLike>>> {
  LAST_EXTRACTED_IMAGE_LAYER_ID = layer.id;
  const image = await tryExtractSprite(layer);
  return image;
}

/**
 * Forgets the last extracted layer if it is no longer selected.
 */
function tryResetLastExtractedImage(): void {
  if (shouldResetLastExtractedImage()) {
    resetLastExtractedImage();
  }
}

/**
 * Checks whether the last extracted layer is no longer selected.
 * @returns Whether to forget it.
 */
function shouldResetLastExtractedImage(): boolean {
  const [ layer ] = pickNodesFromSelectionData(SELECTION);
  return !!LAST_EXTRACTED_IMAGE_LAYER_ID && layer?.id !== LAST_EXTRACTED_IMAGE_LAYER_ID;
}

/**
 * Forgets the last extracted layer.
 */
function resetLastExtractedImage(): void {
  LAST_EXTRACTED_IMAGE_LAYER_ID = null;
}

/**
 * Dispatches a UI message to its handler.
 * @param message - UI message.
 */
function processUIMessage(message: PluginRequestMessage): void {
  const { type, data = {} } = message;
  const handler = UI_MESSAGE_HANDLERS[type];
  if (handler) {
    handler(data);
  }
}

/**
 * Calls a handler with a message value when the value is set.
 * @param value - Message value, possibly missing.
 * @param handler - Handler to call.
 */
function callIfSet<TValue>(value: TValue | null | undefined, handler: (value: TValue) => void): void {
  if (value) {
    handler(value);
  }
}

/**
 * Handles a sprite export request whose option is the scale.
 * @param option - Message option.
 */
function onExportSpritesOption(option: number | string | boolean): void {
  if (typeof option === "number") {
    onExportSprites(option);
  }
}

/**
 * Handles keeping one kind of node data on a layer chosen in Maintenance Mode.
 * @param target - Maintenance target.
 */
function onKeepNodeDataTarget(target: MaintenanceTargetData): void {
  const { layerId, keep } = target;
  if (layerId && keep) {
    onKeepNodeData(layerId, keep);
  }
}

/**
 * Shows an error reported by the UI, such as a failed download.
 * @param errorMessage - Error message.
 */
function onShowUIError(errorMessage: string): void {
  figma.notify(errorMessage, { error: true });
}

/**
 * Handles project settings edits.
 * @param data - Project settings update.
 */
function onUpdateProject(data: Partial<ProjectData>): void {
  updateProject(data);
  figma.notify("Project updated");
}

/**
 * Handles a Maintenance Mode page scan request.
 */
function onScanFile(): void {
  scanCurrentPage()
    .then(onFileScanned)
    .catch(processError);
}

/**
 * Sends the scan report to the UI.
 * @param report - Page scan report.
 */
function onFileScanned(report: MaintenanceReportUIData): void {
  tryPostMessageToUI("fileScanned", { maintenanceReport: report });
  figma.notify(`Page "${report.pageName}" scanned: ${report.scannedCount} layers with plugin data`);
}

/**
 * Handles a leftover cleanup request.
 */
function onCleanUpLeftovers(): void {
  cleanUpLeftovers()
    .then(onLeftoversCleanedUp)
    .catch(processError);
}

/**
 * Reports the cleanup and rescans the page.
 * @param removedCount - Number of leftovers removed.
 */
function onLeftoversCleanedUp(removedCount: number): void {
  figma.notify(removedCount === 1 ? "1 leftover removed" : `${removedCount} leftovers removed`);
  updateSelection();
  onScanFile();
}

/**
 * Handles a request to show a layer.
 * @param layerId - Layer id.
 */
function onSelectLayerById(layerId: FigmaNodeId): void {
  findLayerById(layerId)
    .then(onLayerFound)
    .catch(processError);
}

/**
 * Finds a scene layer by id.
 * @param layerId - Layer id.
 * @returns Layer, or null if missing.
 */
async function findLayerById(layerId: FigmaNodeId): Promise<WithNull<SceneNode>> {
  const layer = await figma.getNodeByIdAsync(layerId);
  return layer && isFigmaSceneNode(layer) ? layer : null;
}

/**
 * Shows the found layer, or reports that it is gone.
 * @param layer - Found layer, or null.
 */
function onLayerFound(layer: WithNull<SceneNode>): void {
  if (layer) {
    showLayer(layer)
      .catch(processError);
  } else {
    figma.notify("That layer no longer exists. Scan the file again.");
  }
}

/**
 * Switches to the layer's page and selects it.
 * @param layer - Layer to show.
 */
async function showLayer(layer: SceneNode): Promise<void> {
  const page = findLayerPage(layer);
  if (page && page !== figma.currentPage) {
    await figma.setCurrentPageAsync(page);
  }
  selectFigmaLayer(layer);
}

/**
 * Handles removing plugin data from the selected layers.
 * @param key - Plugin data key.
 */
function onRemoveLayerPluginData(key: string): void {
  const layers = figma.currentPage.selection;
  figma.commitUndo();
  Promise.all(layers.map(layer => removeLayerPluginData(layer, key)))
    .then(() => { onLayerPluginDataRemoved(key); })
    .catch(processError);
}

/**
 * Reports removed plugin data.
 * @param key - Plugin data key.
 */
function onLayerPluginDataRemoved(key: string): void {
  figma.commitUndo();
  updateSelection();
  figma.notify(`${resolvePluginDataLabel(key)} removed`);
}

/**
 * Handles resetting one GUI setting of the selected instance.
 * @param key - GUI setting key.
 */
function onResetGUINodeOverride(key: string): void {
  const [ layer ] = figma.currentPage.selection;
  if (layer && isFigmaComponentInstance(layer)) {
    resetGUINodeOverride(layer, key as keyof PluginGUINodeData)
      .then(onGUINodeOverrideReset)
      .catch(processError);
  }
}

/**
 * Reports a reset GUI setting.
 */
function onGUINodeOverrideReset(): void {
  updateSelection();
  figma.notify("Setting reset to main component");
}

/**
 * Handles keeping only GUI or game object data on a layer.
 * @param layerId - Layer id.
 * @param keep - Data kind to keep.
 */
function onKeepNodeData(layerId: FigmaNodeId, keep: "gui" | "gameObject"): void {
  findLayerById(layerId)
    .then(layer => onKeepNodeDataLayerFound(layer, keep))
    .catch(processError);
}

/**
 * Keeps only one data kind on the found layer.
 * @param layer - Found layer, or null.
 * @param keep - Data kind to keep.
 */
function onKeepNodeDataLayerFound(layer: WithNull<SceneNode>, keep: "gui" | "gameObject"): void {
  if (layer) {
    keepNodeData(layer, keep)
      .then(() => { onNodeDataKept(keep); })
      .catch(processError);
  }
}

/**
 * Reports the removed data kind and rescans the page.
 * @param keep - Data kind kept.
 */
function onNodeDataKept(keep: "gui" | "gameObject"): void {
  updateSelection();
  figma.notify(keep === "gui" ? "Game object settings removed" : "GUI settings removed");
  onScanFile();
}

/**
 * Handles keeping only one data kind on every layer of the page.
 * @param keep - Data kind to keep.
 */
function onKeepNodeDataEverywhere(keep: "gui" | "gameObject"): void {
  keepNodeDataEverywhere(keep)
    .then(onNodeDataKeptEverywhere)
    .catch(processError);
}

/**
 * Reports the cleanup and rescans the page.
 * @param changedCount - Number of layers changed.
 */
function onNodeDataKeptEverywhere(changedCount: number): void {
  updateSelection();
  figma.notify(`${changedCount} layers cleaned up`);
  onScanFile();
}

/**
 * Handles unmarking an atlas by id.
 * @param layerId - Atlas layer id.
 */
function onUnmarkAtlasById(layerId: FigmaNodeId): void {
  findLayerById(layerId)
    .then(onUnmarkAtlasLayerFound)
    .catch(processError);
}

/**
 * Unmarks the found atlas and rescans the page.
 * @param layer - Found layer, or null.
 */
function onUnmarkAtlasLayerFound(layer: WithNull<SceneNode>): void {
  if (layer && isLayerAtlas(layer)) {
    removeAtlases([ layer ]);
    figma.notify("Atlas unmarked");
    onScanFile();
  }
}

/**
 * Handles logging the selected GUI.
 */
function onLogGUI(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  logGUI(gui);
}

/**
 * Handles exporting the selected GUI.
 */
function onExportGUI(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  const templateLayers = findExportedTemplateLayers(gui, DEFAULT_PACK_OPTIONS);
  exportGUI(gui)
    .then(exportedGUI => onGUIExported(exportedGUI, templateLayers))
    .catch(processError);
}

/**
 * Sends exported GUI to the UI.
 * @param gui - Serialized GUI files.
 * @param templateLayers - Layers written as template files.
 */
function onGUIExported(gui: SerializedGUIData[], templateLayers: ExportableLayer[]): void {
  const bundle = { gui };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("guiExported", data);
  updateSelection();
  notifyExportWithTemplates("GUI exported", templateLayers);
}

/**
 * Notifies about a finished export and offers to switch written templates to references.
 * @param message - Export notification.
 * @param templateLayers - Layers written as template files.
 */
function notifyExportWithTemplates(message: string, templateLayers: ExportableLayer[]): void {
  resolveTemplateOwners(templateLayers)
    .then(owners => onTemplatesWritten(message, owners))
    .catch(processError);
}

/**
 * Records template exports and offers to switch them to references.
 * @param message - Export notification.
 * @param owners - Template owners.
 */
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

/**
 * Switches templates to Replace with Template.
 * @param owners - Template owners.
 */
function onSwitchTemplatesRequested(owners: DataLayer[]): void {
  switchTemplatesToReplacement(owners)
    .then(onTemplatesSwitched)
    .catch(processError);
}

/**
 * Reports switched templates.
 * @param switchedCount - Number of templates switched.
 */
function onTemplatesSwitched(switchedCount: number): void {
  updateSelection();
  const templates = switchedCount === 1 ? "1 template" : `${switchedCount} templates`;
  figma.notify(`${templates} switched to Replace with Template`);
}

/**
 * Handles switching the selected GUI's templates to references.
 */
function onSwitchTemplatesToReplacement(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  resolveTemplateOwners(gui)
    .then(onSwitchTemplatesRequested)
    .catch(processError);
}

/**
 * Handles copying the selected GUI node.
 */
function onCopyGUI(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  copyGUI(layer)
    .then(onGUICopied)
    .catch(processError);
}

/**
 * Sends the copied GUI node to the UI.
 * @param gui - Serialized GUI file.
 */
function onGUICopied(gui: SerializedGUIData): void {
  const bundle = { gui: [ gui ] };
  const data = { bundle };
  tryPostMessageToUI("guiCopied", data);
  updateSelection();
  figma.notify("GUI node copied");
}

/**
 * Handles copying the selected GUI node's scheme.
 */
function onCopyGUIScheme(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  copyGUIScheme(layer)
    .then(onGUISchemeCopied)
    .catch(processError);
}

/**
 * Sends the copied GUI scheme to the UI.
 * @param guiData - Serialized GUI scheme.
 */
function onGUISchemeCopied(guiData: SerializedGUIData): void {
  const { data: scheme } = guiData;
  const data = { scheme };
  tryPostMessageToUI("guiSchemeCopied", data);
  figma.notify("Node ids copied");
}

/**
 * Handles GUI edits for several nodes.
 * @param data - Edited data, one per node.
 */
function onUpdateGUI(data: PluginGUINodeData[]): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  updateGUI(gui, data)
    .catch(processError);
}

/**
 * Handles GUI edits for one node.
 * @param data - Edited data.
 */
function onUpdateGUINode(data: PluginGUINodeData): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  updateGUINode(layer, data)
    .catch(processError);
}

/**
 * Handles clearing GUI data from the selection.
 */
function onRemoveGUI(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  removeGUI(gui);
  updateSelection();
  figma.notify("GUI settings cleared");
}

/**
 * Handles resetting GUI overrides of the selected instances.
 */
function onRemoveGUIOverrides(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  resetGUIOverrides(gui)
    .then(onGUIOverridesRemoved)
    .catch(processError);
}

/**
 * Handles resetting GUI overrides of every instance in the selection.
 */
function onRemoveGUITreeOverrides(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  resetGUITreeOverrides(gui)
    .then(onGUITreeOverridesRemoved)
    .catch(processError);
}

/**
 * Reports reset instances.
 * @param resetCount - Number of instances reset.
 */
function onGUITreeOverridesRemoved(resetCount: number): void {
  updateSelection();
  const message = resetCount === 1 ? "Reset 1 instance to main component" : `Reset ${resetCount} instances to main components`;
  figma.notify(message);
}

/**
 * Reports reset overrides.
 */
function onGUIOverridesRemoved(): void {
  updateSelection();
  figma.notify("Reset to main component");
}

/**
 * Handles inferring GUI data for the selection.
 */
function onFixGUI(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  fixGUI(gui)
    .then(onGUIFixed)
    .catch(processError);
}

/**
 * Reports inferred GUI data.
 */
function onGUIFixed(): void {
  updateSelection();
  figma.notify("Properties inferred from Figma");
}

/**
 * Handles re-reading the selected text node's style.
 */
function onFixGUIText(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryFixGUIText(layer)
    .then(onGUITextFixed)
    .catch(processError);
}

/**
 * Reports a re-read text style.
 */
function onGUITextFixed(): void {
  updateSelection();
  figma.notify("Text style re-read");
}

/**
 * Handles fitting the selected node to its parent.
 */
function onMatchGUINodeToGUIParent(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryMatchGUINodeToGUIParent(layer);
  figma.notify("Fitted to parent");
}

/**
 * Handles fitting the selected node's parent to it.
 */
function onMatchGUINodeToGUIChild(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryMatchGUINodeToGUIChild(layer);
  figma.notify("Parent fitted to node");
}

/**
 * Handles resizing the selection to the screen.
 */
function onResizeGUIToScreen(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  resizeGUIToScreen(gui);
  figma.notify("Resized to screen");
}

/**
 * Handles placing the selected node's children relative to the screen.
 */
function onForceGUIChildrenOnScreen(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryForceGUIChildrenOnScreen(layer);
  figma.notify("Children placed relative to screen");
}

/**
 * Handles exporting the selected game objects.
 */
function onExportGameCollections(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  exportGameCollections(gameObjects)
    .then(onGameCollectionsExported)
    .catch(processError);
}

/**
 * Sends exported game collections to the UI.
 * @param gameObjects - Serialized game collections.
 */
function onGameCollectionsExported(gameObjects: SerializedGameCollectionData[]): void {
  const bundle = { gameObjects };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("gameCollectionsExported", data);
  updateSelection();
  figma.notify("Game collections exported");
}

/**
 * Handles copying the selected game object.
 */
function onCopyGameCollection(): void {
  const layer = pickFirstGameObjectFromSelectionData(SELECTION);
  copyGameCollection(layer)
    .then(onGameCollectionCopied)
    .catch(processError);
}

/**
 * Sends the copied game collection to the UI.
 * @param gameObject - Serialized game collection.
 */
function onGameCollectionCopied(gameObject: SerializedGameCollectionData): void {
  const bundle = { gameObjects: [ gameObject ] };
  const data = { bundle };
  tryPostMessageToUI("gameCollectionCopied", data);
  updateSelection();
  figma.notify("Game collection copied");
}

/**
 * Handles game object edits.
 * @param data - Edited data.
 */
function onUpdateGameObject(data: PluginGameObjectData): void {
  const layer = pickFirstGameObjectFromSelectionData(SELECTION);
  updateGameObject(layer, data)
    .catch(processError);
}

/**
 * Handles clearing game object data from the selection.
 */
function onRemoveGameObjects(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  removeGameObjects(gameObjects);
  updateSelection();
  figma.notify("Game object settings cleared");
}

/**
 * Handles inferring game object data for the selection.
 */
function onFixGameObjects(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  fixGameObjects(gameObjects)
    .then(onGameObjectsFixed)
    .catch(processError);
}

/**
 * Reports inferred game object data.
 */
function onGameObjectsFixed(): void {
  updateSelection();
  figma.notify("Properties inferred from Figma");
}

/**
 * Handles exporting the selected atlases.
 */
function onExportAtlases(): void {
  const atlases = reduceAtlasesFromSelectionData(SELECTION);
  const scale = resolveProjectTargetScaleRatio();
  exportAtlases(atlases, scale)
    .then(onAtlasesExported)
    .catch(processError);
}

/**
 * Handles exporting the atlases used by the selected GUI.
 */
function onExportGUIAtlases(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  exportGUIAtlases(gui, false, DEFAULT_PACK_OPTIONS)
    .then(onAtlasesExported)
    .catch(processError);
}

/**
 * Handles exporting the atlases used by the selected game objects.
 */
function onExportGameCollectionAtlases(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  exportGameCollectionAtlases(gameObjects)
    .then(onAtlasesExported)
    .catch(processError);
}

/**
 * Sends exported atlases to the UI.
 * @param atlases - Serialized atlases.
 */
function onAtlasesExported(atlases: SerializedAtlasData[]): void {
  const bundle = { atlases };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("atlasesExported", data);
  notifyAtlasExport("Atlases exported", atlases);
}

/**
 * Reports an export that includes atlases, warning about sprites flipped or rotated on their atlas page.
 * @param message - Export notification.
 * @param atlases - Exported atlases.
 */
function notifyAtlasExport(message: string, atlases: SerializedAtlasData[]): void {
  const transformedSpriteNames = collectTransformedSpriteNames(atlases);
  const text = formatTransformedSpritesWarning(message, transformedSpriteNames);
  const options = resolveTransformedSpritesNoticeOptions(transformedSpriteNames);
  figma.notify(text, options);
}

/**
 * Handles exporting the selected atlases' sprites.
 * @param scale - Sprite scale.
 */
function onExportSprites(scale: number = 1): void {
  const atlases = reduceAtlasesFromSelectionData(SELECTION);
  exportAtlases(atlases, scale)
    .then(onSpritesExported)
    .catch(processError);
}

/**
 * Sends exported sprites to the UI.
 * @param atlases - Serialized atlases.
 */
function onSpritesExported(atlases: SerializedAtlasData[]): void {
  const bundle = { atlases };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("spritesExported", data);
  notifyAtlasExport("Sprites exported", atlases);
}

/**
 * Handles creating an atlas from the selection.
 */
function onCreateAtlas(): void {
  const layers = pickLayersFromSelectionData(SELECTION);
  const atlas = createAtlas(layers);
  selectFigmaLayer(atlas);
  figma.notify("Atlas created");
}

/**
 * Handles marking the selection as atlases.
 */
function onRestoreAtlases(): void {
  const layers = pickLayersFromSelectionData(SELECTION);
  tryRestoreAtlases(layers);
  updateSelection();
  figma.notify("Atlases marked");
}

/**
 * Handles adding the selected layers to the selected atlas.
 */
function onAddSprites(): void {
  const atlas = pickFirstAtlasFromSelectionData(SELECTION);
  const layers = pickLayersFromSelectionData(SELECTION);
  addSprites(atlas, layers);
  selectFigmaLayer(atlas);
  figma.notify("Sprites added to atlas");
}

/**
 * Handles atlas edits.
 * @param data - Edited data.
 */
function onUpdateAtlas(data: PluginAtlasData): void {
  const atlas = pickFirstAtlasFromSelectionData(SELECTION);
  updateAtlas(atlas, data)
    .catch(processError);
}

/**
 * Handles settings edited across several atlases.
 * @param data - Shared settings.
 */
function onUpdateAtlases(data: PluginAtlasesData): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  updateAtlases(atlases, data)
    .catch(processError);
}

/**
 * Handles unmarking the selected atlases.
 */
function onRemoveAtlases(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  removeAtlases(atlases);
  updateSelection();
  figma.notify("Atlases unmarked");
}

/**
 * Handles tidying up the selected atlases.
 */
function onFixAtlases(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  const straightenedCount = fixAtlases(atlases);
  const message = formatStraightenedSpritesMessage("Atlases tidied up", straightenedCount);
  figma.notify(message);
}

/**
 * Handles sorting the selected atlases' sprites by size.
 */
function onSortAtlasesBySize(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  sortAtlasesBySize(atlases);
  figma.notify("Sprites sorted by size");
}

/**
 * Handles sorting the selected atlases' sprites by name.
 */
function onSortAtlasesAlphabetically(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  sortAtlasesAlphabetically(atlases);
  figma.notify("Sprites sorted by name");
}

/**
 * Handles fitting the selected atlases to their sprites.
 */
function onFitAtlases(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  fitAtlases(atlases);
  figma.notify("Atlases fitted");
}

/**
 * Handles duplicating the selected atlases.
 */
function onCopyAtlases(): void {
  const atlases = pickAtlasesFromSelectionData(SELECTION);
  const copies = copyAtlases(atlases);
  selectFigmaLayers(copies, true);
  updateSelection();
  figma.notify("Atlases copied");
}

/**
 * Handles pulling an atlas out of the selection.
 */
function onPullAtlasOutOfGUI(): void {
  const layers = pickNodesFromSelectionData(SELECTION);
  pullAtlasOutOfGUILayers(layers)
    .then(onAtlasPulledOutOfGUI)
    .catch(processError);
}

/**
 * Reports the atlas pull-out.
 * @param report - Pull-out report.
 */
function onAtlasPulledOutOfGUI(report: AtlasExtractionReport): void {
  const message = formatAtlasExtractionMessage(report);
  updateSelection();
  figma.notify(message);
}

/**
 * Handles cloning the selection with its own atlas.
 */
function onCloneWithAtlas(): void {
  const layers = pickNodesFromSelectionData(SELECTION);
  cloneWithAtlas(layers)
    .then(onClonedWithAtlas)
    .catch(processError);
}

/**
 * Selects the clones and reports the pull-out.
 * @param result - Clones and pull-out report.
 */
function onClonedWithAtlas(result: LayerCloneResult): void {
  const { report, clones } = result;
  const message = formatAtlasExtractionMessage(report);
  selectFigmaLayers(clones, true);
  updateSelection();
  figma.notify(`Cloned. ${message}`);
}

/**
 * Handles sprite edits.
 * @param data - Edited data.
 */
function onUpdateSprite(data: PluginSpriteData): void {
  const sprite = pickFirstSpriteFromSelectionData(SELECTION);
  updateAtlasSprite(sprite, data);
}

/**
 * Handles settings edited across several sprites.
 * @param data - Shared settings.
 */
function onUpdateSprites(data: PluginSpritesData): void {
  const sprites = pickSpritesFromSelectionData(SELECTION);
  updateAtlasSprites(sprites, data);
}

/**
 * Handles tidying up the selected sprites.
 */
function onFixSprites(): void {
  const sprites = pickSpritesFromSelectionData(SELECTION);
  const straightenedCount = fixSprites(sprites);
  updateSelection();
  const message = formatStraightenedSpritesMessage("Sprites tidied up", straightenedCount);
  figma.notify(message);
}

/**
 * Handles exporting the selected GUI as Spine skeletons.
 */
function onExportGUISpines(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  exportGUISpines(gui)
    .then(onGUISpinesExported)
    .catch(processError);
}

/**
 * Handles exporting the selected GUI as Spine attachments.
 */
function onExportGUISpineAttachments(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  exportGUISpineAttachments(gui)
    .then(onGUISpinesExported)
    .catch(processError);
}

/**
 * Sends exported Spine data to the UI.
 * @param bundle - Bundle with spines and atlases.
 */
function onGUISpinesExported(bundle: BundleData): void {
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("spinesExported", data);
  const atlases = bundle.atlases ?? [];
  notifyAtlasExport("GUI exported as Spine", atlases);
}

/**
 * Handles section edits.
 * @param data - Edited data.
 */
function onUpdateSection(data: PluginSectionData): void {
  const { sections: [ section ] } = SELECTION;
  updateSection(section, data);
}

/**
 * Handles clearing section data from the selection.
 */
function onRemoveSections(): void {
  const { sections } = SELECTION;
  removeSections(sections);
  updateSelection();
  figma.notify("Section settings cleared");
}

/**
 * Handles packing the selected sections' atlases by name.
 */
function onSortSectionAtlasesByName(): void {
  const { sections } = SELECTION;
  sortSectionAtlasesByName(sections);
  figma.notify("Atlases packed by name");
}

/**
 * Handles packing the selected sections' atlases tightly.
 */
function onPackSectionAtlases(): void {
  const { sections } = SELECTION;
  packSectionAtlases(sections);
  figma.notify("Atlases packed tightly");
}

/**
 * Handles exporting the selection as a bundle.
 * @param options - Bundle export options; defaults if omitted.
 */
function onExportBundle(options: BundleExportOptions = config.defaultBundleExportOptions): void {
  startBundleExport(options);
}

/**
 * Exports the selection as a bundle.
 * @param options - Bundle export options.
 */
function startBundleExport(options: BundleExportOptions): void {
  const { gui, gameObjects } = SELECTION;
  const bundle = { gui, gameObjects };
  const packOptions = resolveBundleGUIPackOptions(options);
  const templateLayers = findExportedTemplateLayers(gui, packOptions);
  exportBundle(bundle, options)
    .then(exportedBundle => onBundleExported(exportedBundle, templateLayers))
    .catch(processError);
}

/**
 * Sends the exported bundle to the UI.
 * @param bundle - Bundle data.
 * @param templateLayers - Layers written as template files.
 */
function onBundleExported(bundle: BundleData, templateLayers: ExportableLayer[]): void {
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("bundleExported", data);
  updateSelection();
  const atlases = bundle.atlases ?? [];
  const transformedSpriteNames = collectTransformedSpriteNames(atlases);
  const message = formatTransformedSpritesWarning("Bundle exported", transformedSpriteNames);
  notifyExportWithTemplates(message, templateLayers);
}

/**
 * Handles exporting the selected GUI as PSD.
 */
function onExportGUIPSD(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  exportGUIPSD(gui)
    .then(onGUIPSDExported)
    .catch(processError);
}

/**
 * Sends exported PSD files to the UI.
 * @param psd - Serialized PSD files.
 */
function onGUIPSDExported(psd: SerializedPSDData[]): void {
  const bundle = { psd };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("psdExported", data);
  figma.notify("GUI exported as PSD");
}

/**
 * Handles a request for the selected sprite's image.
 */
function onRequestImage(): void {
  const [ layer ] = pickNodesFromSelectionData(SELECTION);
  tryExtractImage(layer)
    .then(onImageExtracted)
    .catch(processError);
}

/**
 * Sends the extracted image to the UI.
 * @param image - Image, or null.
 */
function onImageExtracted(image?: WithNull<Uint8Array>): void {
  if (image) {
    const data = { image };
    tryPostMessageToUI("imageExtracted", data);
    figma.notify("Image extracted");
  }
}

/**
 * Handles redrawing the selected node's slice 9 placeholder.
 */
function onRestoreSlice9(): void {
  const layer = pickFirstGUINodeFromSelectionData(SELECTION);
  tryRestoreSlice9Placeholder(layer, "defoldGUINode")
    .then(onSlice9Restored)
    .catch(processError);
}

/**
 * Reports the redrawn placeholder.
 */
function onSlice9Restored(): void {
  updateSelection();
  figma.notify("Slice 9 refreshed");
}

/**
 * Handles renaming the selection after its source sprites.
 */
function onPullSpriteNames(): void {
  const layers = pickNodesFromSelectionData(SELECTION);
  pullSpriteNamesFromAtlases(layers)
    .then(onSpriteNamesPulled)
    .catch(processError);
}

/**
 * Refreshes the selection after renaming.
 */
function onSpriteNamesPulled(): void {
  updateSelection();
}

/**
 * Handles a request for the slice 9 trim source image.
 */
function onRequestSlice9TrimSource(): void {
  const layer = resolveSlice9TrimTarget(SELECTION);
  if (layer) {
    extractSlice9TrimSource(layer)
      .then(onSlice9TrimSourceExtracted)
      .catch(processError);
  }
}

/**
 * Sends the trim source to the UI.
 * @param source - Trim source, or null.
 */
function onSlice9TrimSourceExtracted(source: Slice9TrimSourceData): void {
  tryPostMessageToUI("slice9TrimSourceExtracted", { slice9TrimSource: source });
}

/**
 * Handles creating a trimmed slice 9 copy.
 * @param result - Trim result.
 */
function onCreateSlice9TrimmedCopy(result: Slice9TrimResultData): void {
  createSlice9TrimmedCopy(result)
    .then(onSlice9TrimmedCopyCreated)
    .catch(processError);
}

/**
 * Selects the trimmed copy, or reports that the original is gone.
 * @param copy - Trimmed copy, or null.
 */
function onSlice9TrimmedCopyCreated(copy: WithNull<RectangleNode>): void {
  if (copy) {
    selectFigmaLayer(copy, true);
    figma.notify("Trimmed copy created");
  } else {
    figma.notify("Trimmed copy not created: the original layer no longer exists");
  }
}

/**
 * Handles collapsing the plugin UI.
 */
function onCollapseUI(): void {
  const { uiSize: { collapsed } } = config;
  resizeUI(collapsed);
}

/**
 * Handles expanding the plugin UI.
 */
function onExpandUI(): void {
  const { uiSize: { expanded } } = config;
  resizeUI(expanded);
}

initializePlugin()
  .catch(processError);
