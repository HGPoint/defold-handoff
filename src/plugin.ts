/**
 * Plugin entry point: routes UI messages and Figma events to the handoff endpoints.
 * @packageDocumentation
 */

import config from "config/config.json";
import { DEFAULT_PACK_OPTIONS } from "config/constants";
import { addSprites, cloneWithAtlas, copyAtlases, createAtlas, exportAtlases, exportGameCollectionAtlases, exportGUIAtlases, fitAtlases, fixAtlases, fixSelectedSprites, pullAtlasOutOfGUILayers, pullSpriteNamesFromAtlases, removeAtlases, sortAtlasesAlphabetically, sortAtlasesBySize, tryExtractSprite, tryRestoreAtlases, updateAtlas, updateAtlases, updateAtlasSprite, updateAtlasSprites } from "handoff/atlas";
import { exportBundle } from "handoff/bundle";
import { copyGameCollection, exportGameCollections, fixGameObjects, removeGameObjects, updateGameObject } from "handoff/gameCollection";
import { copyGUI, copyGUIScheme, exportGUI, fixGUI, logGUI, removeGUI, resetGUIOverrides, resetGUITreeOverrides, resizeGUIToScreen, tryFixGUIText, tryForceGUIChildrenOnScreen, tryMatchGUINodeToGUIChild, tryMatchGUINodeToGUIParent, updateGUI, updateGUINode } from "handoff/gui";
import { importTextLayerFonts, initializeProject, updateProject } from "handoff/project";
import { EDITABLE_PSD_OPTIONS, exportGUIPSD } from "handoff/psd";
import { packSectionAtlases, removeSections, sortSectionAtlasesByName, updateSection } from "handoff/section";
import { exportGUISpineAttachments, exportGUISpines } from "handoff/spine";
import { processDocumentChanges } from "utilities/document";
import { formatAtlasExtractionMessage } from "utilities/atlasExtractionPlan";
import { resolvePluginDataLabel } from "utilities/maintenance";
import { cleanUpLeftovers, keepNodeData, keepNodeDataEverywhere, removeLayerPluginData, resetGUINodeOverride, scanCurrentPage } from "utilities/maintenanceScan";
import { formatProjectFontsMessage } from "utilities/projectFonts";
import { PROJECT_CONFIG, resolveProjectTargetScaleRatio } from "utilities/projectSettings";
import { limitPanelHeight } from "utilities/panelHeight";
import { formatPSDExportMessage } from "utilities/psd";
import { filterSwitchableTemplateOwners, findExportedTemplateLayers, recordTemplateExports, resolveTemplateOwners, switchTemplatesToReplacement } from "utilities/templateExport";
import { findLayerWithId, matchLayerUpdates } from "utilities/layer";
import { formatTemplatesWrittenMessage, resolveBundleGUIPackOptions } from "utilities/templateReplacement";
import { collectTransformedSpriteNames, formatStraightenedSpritesMessage, formatTransformedSpritesWarning, resolveTransformedSpritesNoticeOptions } from "utilities/spriteTransformNotice";
import { processError } from "utilities/error";
import { checkExport, countExportProblems, formatExportCheckNotice } from "utilities/exportCheck";
import { createJobPresentationTracker } from "utilities/jobPresentation";
import { createJobRunner } from "utilities/jobRunner";
import { trySyncFollowingInstanceGUINodeData } from "utilities/guiOverrides";
import { findLayerPage, isFigmaComponentInstance, isLayerAtlas, selectFigmaLayer, selectFigmaLayers } from "utilities/figma";
import { convertSelectionDataToSelectionUIData, pickAtlasesFromSelectionData, pickAtlasesWithSectionsFromSelectionData, pickFirstAtlasFromSelectionData, pickFirstGameObjectFromSelectionData, pickFirstGUINodeFromSelectionData, pickGameObjectsFromSelectionData, pickGUIFromSelectionData, pickLayersFromSelectionData, pickNodesFromSelectionData, pickSpritesFromSelectionData, reduceAtlasesFromSelectionData, reduceSelectionDataFromSelection } from "utilities/selection";
import { tryRestoreSlice9Placeholder } from "utilities/slice9";
import { isCurrentUIModeGameDesigner } from "utilities/uiMode";
import { loadUIPreferences, saveUIPreferences } from "utilities/uiPreferenceStorage";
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
 * Whether a selection refresh was put off while a blocking job ran.
 */
let IS_SELECTION_REFRESH_DEFERRED = false;

/**
 * Revision of the last job list sent to the UI.
 */
let JOBS_REVISION = 0;

/**
 * Height of the expanded panel, as the user set it.
 */
let PANEL_HEIGHT = config.uiSize.expanded.height;

/**
 * Longest wait for the UI to paint a job list before the job's task starts anyway, in milliseconds.
 */
const JOB_PRESENTATION_TIMEOUT = 500;

/**
 * Long-running tasks started from the UI. Blocking jobs switch variants or change many layers, so the UI stays locked until they finish.
 */
const PLUGIN_JOBS = {
  scanFile: { label: "Scanning page", blocking: false },
  checkExport: { label: "Checking", blocking: true },
  cleanUpLeftovers: { label: "Removing leftovers", blocking: true },
  removeLayerPluginData: { label: "Removing plugin data", blocking: true },
  resetGUINodeOverride: { label: "Resetting setting", blocking: true },
  keepNodeData: { label: "Removing node settings", blocking: true },
  keepNodeDataEverywhere: { label: "Cleaning up node settings", blocking: true },
  exportGUI: { label: "Exporting GUI", blocking: true },
  copyGUI: { label: "Copying GUI node", blocking: true },
  copyGUIScheme: { label: "Copying node ids", blocking: true },
  resetGUIOverrides: { label: "Resetting to main component", blocking: true },
  switchTemplates: { label: "Switching templates", blocking: true },
  fixGUI: { label: "Inferring properties", blocking: true },
  fixGUIText: { label: "Re-reading text style", blocking: true },
  exportGameCollections: { label: "Exporting game collections", blocking: true },
  copyGameCollection: { label: "Copying game collection", blocking: true },
  fixGameObjects: { label: "Inferring properties", blocking: true },
  exportAtlases: { label: "Exporting atlases", blocking: true },
  exportSprites: { label: "Exporting sprites", blocking: true },
  fixAtlases: { label: "Tidying up atlases", blocking: true },
  fixSprites: { label: "Tidying up sprites", blocking: true },
  pullAtlasOutOfGUI: { label: "Pulling out atlas", blocking: true },
  cloneWithAtlas: { label: "Cloning with atlas", blocking: true },
  exportSpines: { label: "Exporting Spine", blocking: true },
  exportBundle: { label: "Exporting bundle", blocking: true },
  exportPSD: { label: "Exporting PSD", blocking: true },
  restoreSlice9: { label: "Refreshing slice 9", blocking: true },
  pullSpriteNames: { label: "Pulling sprite names", blocking: true },
  createSlice9TrimmedCopy: { label: "Creating trimmed copy", blocking: true },
} satisfies Record<string, JobDefinition>;

/**
 * Waits for the UI to confirm painted job lists.
 */
const JOB_PRESENTATION = createJobPresentationTracker(JOB_PRESENTATION_TIMEOUT);

/**
 * Runner of the plugin's jobs; every change is sent to the UI, and a task starts once the UI painted its job.
 */
const JOB_RUNNER = createJobRunner({ idPrefix: "plugin", publish: onJobsChanged });

/**
 * Handler of each message the UI sends; the compiler requires one for every request type.
 */
const UI_MESSAGE_HANDLERS: Record<PluginRequestAction, UIMessageHandler> = {
  updateProject: ({ project }) => callIfSet(project, onUpdateProject),
  scanFile: onScanFile,
  checkExport: onCheckExport,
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
  importTextFonts: onImportTextFonts,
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
  exportGUIEditablePSD: onExportGUIEditablePSD,
  restoreSlice9: onRestoreSlice9,
  requestSlice9TrimSource: onRequestSlice9TrimSource,
  createSlice9TrimmedCopy: ({ slice9TrimResult }) => callIfSet(slice9TrimResult, onCreateSlice9TrimmedCopy),
  pullSpriteNames: onPullSpriteNames,
  requestImage: onRequestImage,
  showUIError: ({ errorMessage }) => callIfSet(errorMessage, onShowUIError),
  jobsPresented: ({ jobsRevision }) => callIfSet(jobsRevision, onJobsPresented),
  saveUIPreferences: ({ uiPreferences }) => callIfSet(uiPreferences, onSaveUIPreferences),
  resizePanel: ({ panelHeight }) => callIfSet(panelHeight, onResizePanel),
  collapseUI: onCollapseUI,
  expandUI: onExpandUI,
};

/**
 * Starts the plugin.
 */
async function initializePlugin(): Promise<void> {
  await figma.loadAllPagesAsync();
  const uiPreferences = await loadUIPreferences();
  PANEL_HEIGHT = uiPreferences.panelHeight ?? PANEL_HEIGHT;
  initializeUI();
  initializeProject();
  subscribeToMessages();
  tryPostMessageToUI("uiPreferencesLoaded", { uiPreferences });
  updateSelection();
}

/**
 * Resolves the size of the expanded panel, limited to the visible canvas: a height set on a larger screen must still fit.
 * @returns Panel size.
 */
function resolveExpandedPanelSize(): { width: number, height: number } {
  const { bounds, zoom } = figma.viewport;
  const { width } = config.uiSize.expanded;
  const height = limitPanelHeight(PANEL_HEIGHT, bounds.height * zoom);
  return { width, height };
}

/**
 * Shows the plugin UI in the launched mode.
 */
function initializeUI(): void {
  const html = __html__.replace("{{defoldHandoffUIMode}}", `"${figma.command}"`);
  const size = resolveExpandedPanelSize();
  figma.showUI(html, size);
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
    processError(error);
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
 * Refreshes the selection in the background; failures are reported, not thrown. While a blocking job runs, the refresh waits for it.
 */
function updateSelection(): void {
  if (JOB_RUNNER.isBlocked()) {
    IS_SELECTION_REFRESH_DEFERRED = true;
  } else {
    refreshSelection()
      .catch(processError);
  }
}

/**
 * Sends the running jobs to the UI and, once the UI painted them, runs a deferred selection refresh if nothing blocks anymore.
 * @param jobs - Running jobs.
 * @returns Promise resolved once the UI painted the jobs, or after a timeout.
 */
async function onJobsChanged(jobs: JobData[]): Promise<void> {
  JOBS_REVISION += 1;
  const jobsRevision = JOBS_REVISION;
  tryPostMessageToUI("jobsChanged", { jobs, jobsRevision });
  await JOB_PRESENTATION.waitFor(jobsRevision);
  tryRunDeferredSelectionRefresh();
}

/**
 * Handles the UI's confirmation that it painted a job list.
 * @param jobsRevision - Painted revision.
 */
function onJobsPresented(jobsRevision: number): void {
  JOB_PRESENTATION.onPresented(jobsRevision);
}

/**
 * Refreshes the selection if a refresh was put off and no blocking job runs anymore.
 */
function tryRunDeferredSelectionRefresh(): void {
  if (IS_SELECTION_REFRESH_DEFERRED && !JOB_RUNNER.isBlocked()) {
    IS_SELECTION_REFRESH_DEFERRED = false;
    updateSelection();
  }
}

/**
 * Runs a job and hands its result on before the job finishes, so the UI can take over with its own job without the progress disappearing in between.
 * @param definition - Job definition.
 * @param task - Work to run.
 * @param onResult - Handler of the result, such as sending it to the UI.
 * @returns Promise resolved when the job is done.
 */
function runJobWithResult<TResult>(definition: JobDefinition, task: JobTask<TResult>, onResult: (result: TResult) => void): Promise<void> {
  return JOB_RUNNER.run(definition, async reportProgress => {
    const result = await task(reportProgress);
    onResult(result);
  });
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
  JOB_RUNNER.run(PLUGIN_JOBS.scanFile, reportProgress => scanCurrentPage(reportProgress))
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
 * Handles checking the selection before an export.
 */
function onCheckExport(): void {
  const isGameDesigner = isCurrentUIModeGameDesigner();
  const layers = isGameDesigner ? pickGameObjectsFromSelectionData(SELECTION) : pickGUIFromSelectionData(SELECTION);
  JOB_RUNNER.run(PLUGIN_JOBS.checkExport, () => checkExport(layers, isGameDesigner ? "gameCollection" : "gui"))
    .then(onExportChecked)
    .catch(processError);
}

/**
 * Shows an export check report.
 * @param report - Report.
 */
function onExportChecked(report: ExportCheckReportUIData): void {
  const problemCount = countExportProblems(report);
  tryPostMessageToUI("exportChecked", { exportCheckReport: report });
  if (!problemCount) {
    figma.notify("No problems found");
  }
}

/**
 * Notifies about a finished export and offers to show the problems found in it.
 * @param message - Export notification.
 * @param report - Export check report.
 * @param options - Notification options.
 */
function notifyCheckedExport(message: string, report: ExportCheckReportUIData, options: NotificationOptions = {}): void {
  const problemCount = countExportProblems(report);
  const text = formatExportCheckNotice(message, problemCount);
  const button = { text: "Show Problems", action: () => { onExportChecked(report); } };
  const problemOptions: NotificationOptions = problemCount ? { timeout: 10000, button } : {};
  figma.notify(text, { ...problemOptions, ...options });
}

/**
 * Handles a leftover cleanup request.
 */
function onCleanUpLeftovers(): void {
  JOB_RUNNER.run(PLUGIN_JOBS.cleanUpLeftovers, reportProgress => cleanUpLeftovers(reportProgress))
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
  return layer && "visible" in layer ? layer : null;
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
    figma.notify("That layer no longer exists. Scan or check again.");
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
  JOB_RUNNER.run(PLUGIN_JOBS.removeLayerPluginData, () => Promise.all(layers.map(layer => removeLayerPluginData(layer, key))))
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
    JOB_RUNNER.run(PLUGIN_JOBS.resetGUINodeOverride, () => resetGUINodeOverride(layer, key as keyof PluginGUINodeData))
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
    JOB_RUNNER.run(PLUGIN_JOBS.keepNodeData, () => keepNodeData(layer, keep))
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
  JOB_RUNNER.run(PLUGIN_JOBS.keepNodeDataEverywhere, () => keepNodeDataEverywhere(keep))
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
  const task = async () => {
    const report = await checkExport(gui, "gui");
    const exportedGUI = await exportGUI(gui);
    return { report, exportedGUI };
  };
  runJobWithResult(PLUGIN_JOBS.exportGUI, task, ({ report, exportedGUI }) => onGUIExported(exportedGUI, templateLayers, report))
    .catch(processError);
}

/**
 * Sends exported GUI to the UI.
 * @param gui - Serialized GUI files.
 * @param templateLayers - Layers written as template files.
 * @param report - Export check report.
 */
function onGUIExported(gui: SerializedGUIData[], templateLayers: ExportableLayer[], report: ExportCheckReportUIData): void {
  const bundle = { gui };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("guiExported", data);
  updateSelection();
  notifyExportWithTemplates("GUI exported", templateLayers, report);
}

/**
 * Notifies about a finished export and offers to switch written templates to references.
 * @param message - Export notification.
 * @param templateLayers - Layers written as template files.
 * @param report - Export check report.
 */
function notifyExportWithTemplates(message: string, templateLayers: ExportableLayer[], report: ExportCheckReportUIData): void {
  resolveTemplateOwners(templateLayers)
    .then(owners => onTemplatesWritten(message, owners, report))
    .catch(processError);
}

/**
 * Records template exports and offers to switch them to references.
 * @param message - Export notification.
 * @param owners - Template owners.
 * @param report - Export check report.
 */
function onTemplatesWritten(message: string, owners: DataLayer[], report: ExportCheckReportUIData): void {
  if (owners.length) {
    const exportedAt = new Date().toISOString();
    recordTemplateExports(owners, exportedAt);
    const switchableOwners = filterSwitchableTemplateOwners(owners);
    const templatesMessage = formatTemplatesWrittenMessage(message, owners.length);
    const button = { text: "Switch to Replace with Template", action: () => { onSwitchTemplatesRequested(switchableOwners); } };
    const options: NotificationOptions = switchableOwners.length ? { timeout: 10000, button } : {};
    notifyCheckedExport(templatesMessage, report, options);
  } else {
    notifyCheckedExport(message, report);
  }
}

/**
 * Switches templates to Replace with Template.
 * @param owners - Template owners.
 */
function onSwitchTemplatesRequested(owners: DataLayer[]): void {
  JOB_RUNNER.run(PLUGIN_JOBS.switchTemplates, () => switchTemplatesToReplacement(owners))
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
  JOB_RUNNER.run(PLUGIN_JOBS.copyGUI, () => copyGUI(layer))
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
  JOB_RUNNER.run(PLUGIN_JOBS.copyGUIScheme, () => copyGUIScheme(layer))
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
  const matches = matchLayerUpdates(gui, data);
  const layers = matches.map(({ layer }) => layer);
  const updates = matches.map(({ update }) => update);
  updateGUI(layers, updates)
    .catch(processError);
}

/**
 * Handles GUI edits for one node.
 * @param data - Edited data.
 */
function onUpdateGUINode(data: PluginGUINodeData): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  const layer = findLayerWithId(gui, data.figma_node_id);
  if (layer) {
    updateGUINode(layer, data)
      .catch(processError);
  }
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
  JOB_RUNNER.run(PLUGIN_JOBS.resetGUIOverrides, () => resetGUIOverrides(gui))
    .then(onGUIOverridesRemoved)
    .catch(processError);
}

/**
 * Handles resetting GUI overrides of every instance in the selection.
 */
function onRemoveGUITreeOverrides(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  JOB_RUNNER.run(PLUGIN_JOBS.resetGUIOverrides, () => resetGUITreeOverrides(gui))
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
  JOB_RUNNER.run(PLUGIN_JOBS.fixGUI, () => fixGUI(gui))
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
  JOB_RUNNER.run(PLUGIN_JOBS.fixGUIText, () => tryFixGUIText(layer))
    .then(onGUITextFixed)
    .catch(processError);
}

/**
 * Handles adding the fonts of the selected texts and labels to the project fonts.
 */
function onImportTextFonts(): void {
  const layers = [ ...SELECTION.gui, ...SELECTION.gameObjects ];
  const update = importTextLayerFonts(layers);
  onTextFontsImported(update);
}

/**
 * Reports added project fonts.
 * @param update - Fonts update.
 */
function onTextFontsImported(update: ProjectFontsUpdateData): void {
  updateSelection();
  const message = formatProjectFontsMessage(update);
  figma.notify(message);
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
  const task = async () => {
    const report = await checkExport(gameObjects, "gameCollection");
    const exportedGameObjects = await exportGameCollections(gameObjects);
    return { report, exportedGameObjects };
  };
  runJobWithResult(PLUGIN_JOBS.exportGameCollections, task, ({ report, exportedGameObjects }) => onGameCollectionsExported(exportedGameObjects, report))
    .catch(processError);
}

/**
 * Sends exported game collections to the UI.
 * @param gameObjects - Serialized game collections.
 * @param report - Export check report.
 */
function onGameCollectionsExported(gameObjects: SerializedGameCollectionData[], report: ExportCheckReportUIData): void {
  const bundle = { gameObjects };
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("gameCollectionsExported", data);
  updateSelection();
  notifyCheckedExport("Game collections exported", report);
}

/**
 * Handles copying the selected game object.
 */
function onCopyGameCollection(): void {
  const layer = pickFirstGameObjectFromSelectionData(SELECTION);
  JOB_RUNNER.run(PLUGIN_JOBS.copyGameCollection, () => copyGameCollection(layer))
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
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  const layer = findLayerWithId(gameObjects, data.figma_node_id);
  if (layer) {
    updateGameObject(layer, data)
      .catch(processError);
  }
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
  JOB_RUNNER.run(PLUGIN_JOBS.fixGameObjects, () => fixGameObjects(gameObjects))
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
  runJobWithResult(PLUGIN_JOBS.exportAtlases, () => exportAtlases(atlases, scale), onAtlasesExported)
    .catch(processError);
}

/**
 * Handles exporting the atlases used by the selected GUI.
 */
function onExportGUIAtlases(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  runJobWithResult(PLUGIN_JOBS.exportAtlases, () => exportGUIAtlases(gui, false, DEFAULT_PACK_OPTIONS), onAtlasesExported)
    .catch(processError);
}

/**
 * Handles exporting the atlases used by the selected game objects.
 */
function onExportGameCollectionAtlases(): void {
  const gameObjects = pickGameObjectsFromSelectionData(SELECTION);
  runJobWithResult(PLUGIN_JOBS.exportAtlases, () => exportGameCollectionAtlases(gameObjects), onAtlasesExported)
    .catch(processError);
}

/**
 * Sends exported atlases to the UI.
 * @param atlases - Serialized atlases.
 */
function onAtlasesExported(atlases: SerializedAtlasData[]): void {
  const bundle = { atlases };
  const data = { bundle, project: PROJECT_CONFIG };
  const message = atlases.length > 0 ? "Atlases exported" : "No atlases to export";
  tryPostMessageToUI("atlasesExported", data);
  notifyAtlasExport(message, atlases);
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
  runJobWithResult(PLUGIN_JOBS.exportSprites, () => exportAtlases(atlases, scale), onSpritesExported)
    .catch(processError);
}

/**
 * Sends exported sprites to the UI.
 * @param atlases - Serialized atlases.
 */
function onSpritesExported(atlases: SerializedAtlasData[]): void {
  const bundle = { atlases };
  const data = { bundle, project: PROJECT_CONFIG };
  const message = atlases.length > 0 ? "Sprites exported" : "No atlases to export";
  tryPostMessageToUI("spritesExported", data);
  notifyAtlasExport(message, atlases);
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
 * Handles unmarking the selected atlases and the atlases of the selected sections.
 */
function onRemoveAtlases(): void {
  const atlases = pickAtlasesWithSectionsFromSelectionData(SELECTION);
  const message = atlases.length > 0 ? "Atlases unmarked" : "No atlases to unmark";
  removeAtlases(atlases);
  updateSelection();
  figma.notify(message);
}

/**
 * Handles tidying up the selected atlases and the atlases of the selected sections.
 */
function onFixAtlases(): void {
  const atlases = pickAtlasesWithSectionsFromSelectionData(SELECTION);
  JOB_RUNNER.run(PLUGIN_JOBS.fixAtlases, reportProgress => fixAtlases(atlases, reportProgress))
    .then(onAtlasesFixed)
    .catch(processError);
}

/**
 * Reports the atlas tidy-up.
 * @param straightenedCount - Number of sprites whose own flip or rotation was moved to their contents.
 */
function onAtlasesFixed(straightenedCount: number): void {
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
  JOB_RUNNER.run(PLUGIN_JOBS.pullAtlasOutOfGUI, () => pullAtlasOutOfGUILayers(layers))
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
  JOB_RUNNER.run(PLUGIN_JOBS.cloneWithAtlas, () => cloneWithAtlas(layers))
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
  const sprites = pickSpritesFromSelectionData(SELECTION);
  const sprite = findLayerWithId(sprites, data.id);
  if (sprite) {
    updateAtlasSprite(sprite, data);
  }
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
  JOB_RUNNER.run(PLUGIN_JOBS.fixSprites, reportProgress => fixSelectedSprites(sprites, reportProgress))
    .then(onSpritesFixed)
    .catch(processError);
}

/**
 * Reports the sprite tidy-up.
 * @param straightenedCount - Number of sprites whose own flip or rotation was moved to their contents.
 */
function onSpritesFixed(straightenedCount: number): void {
  updateSelection();
  const message = formatStraightenedSpritesMessage("Sprites tidied up", straightenedCount);
  figma.notify(message);
}

/**
 * Handles exporting the selected GUI as Spine skeletons.
 */
function onExportGUISpines(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  runJobWithResult(PLUGIN_JOBS.exportSpines, () => exportGUISpines(gui), onGUISpinesExported)
    .catch(processError);
}

/**
 * Handles exporting the selected GUI as Spine attachments.
 */
function onExportGUISpineAttachments(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  runJobWithResult(PLUGIN_JOBS.exportSpines, () => exportGUISpineAttachments(gui), onGUISpinesExported)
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
  const isGameCollection = isCurrentUIModeGameDesigner();
  const checkedLayers = isGameCollection ? gameObjects : gui;
  const checkOptions = { graphicsAsSprites: options.vectorsAsSprites, textAsSprites: options.textAsSprites };
  const task = async (reportProgress: JobProgressReporter) => {
    const report = await checkExport(checkedLayers, isGameCollection ? "gameCollection" : "gui", checkOptions);
    const exportedBundle = await exportBundle(bundle, options, reportProgress);
    return { report, exportedBundle };
  };
  runJobWithResult(PLUGIN_JOBS.exportBundle, task, ({ report, exportedBundle }) => onBundleExported(exportedBundle, templateLayers, report))
    .catch(processError);
}

/**
 * Sends the exported bundle to the UI.
 * @param bundle - Bundle data.
 * @param templateLayers - Layers written as template files.
 * @param report - Export check report.
 */
function onBundleExported(bundle: BundleData, templateLayers: ExportableLayer[], report: ExportCheckReportUIData): void {
  const data = { bundle, project: PROJECT_CONFIG };
  tryPostMessageToUI("bundleExported", data);
  updateSelection();
  const atlases = bundle.atlases ?? [];
  const transformedSpriteNames = collectTransformedSpriteNames(atlases);
  const message = formatTransformedSpritesWarning("Bundle exported", transformedSpriteNames);
  notifyExportWithTemplates(message, templateLayers, report);
}

/**
 * Handles exporting the selected GUI as PSD.
 */
function onExportGUIPSD(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  runJobWithResult(PLUGIN_JOBS.exportPSD, () => exportGUIPSD(gui), onGUIPSDExported)
    .catch(processError);
}

/**
 * Handles exporting the selected GUI as PSD with editable text and layer styles.
 */
function onExportGUIEditablePSD(): void {
  const gui = pickGUIFromSelectionData(SELECTION);
  runJobWithResult(PLUGIN_JOBS.exportPSD, () => exportGUIPSD(gui, EDITABLE_PSD_OPTIONS), onGUIPSDExported)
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
  const message = formatPSDExportMessage(psd);
  figma.notify(message);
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
  JOB_RUNNER.run(PLUGIN_JOBS.restoreSlice9, () => tryRestoreSlice9Placeholder(layer, "defoldGUINode"))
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
  JOB_RUNNER.run(PLUGIN_JOBS.pullSpriteNames, () => pullSpriteNamesFromAtlases(layers))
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
  JOB_RUNNER.run(PLUGIN_JOBS.createSlice9TrimmedCopy, () => createSlice9TrimmedCopy(result))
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
 * Handles changed UI preferences, such as pinned tools.
 * @param preferences - UI preferences.
 */
function onSaveUIPreferences(preferences: UIPreferencesData): void {
  saveUIPreferences(preferences)
    .catch(processError);
}

/**
 * Handles collapsing the plugin UI.
 */
function onCollapseUI(): void {
  const { uiSize: { collapsed } } = config;
  resizeUI(collapsed);
}

/**
 * Handles a new panel height.
 * @param panelHeight - Height the user chose.
 */
function onResizePanel(panelHeight: number): void {
  PANEL_HEIGHT = panelHeight;
  const size = resolveExpandedPanelSize();
  resizeUI(size);
}

/**
 * Handles expanding the plugin UI.
 */
function onExpandUI(): void {
  const size = resolveExpandedPanelSize();
  resizeUI(size);
}

initializePlugin()
  .catch(processError);
