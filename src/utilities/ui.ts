/* global PKG */

/**
 * UI helpers: plugin messages, overrides and downloads.
 * @packageDocumentation
 */

import download from "utilities/download";
import { copyGUI, copyGUIScheme, copyGameObjects, prepareAtlasesDownloads, prepareBundleDownloads, prepareGameCollectionDownloads, prepareGUIDownloads, preparePSDDownloads, prepareSpinesDownloads, prepareSpritesDownloads } from "utilities/resources";
import { areMultipleAtlasesSelected, areMultipleGUINodesSelected, areMultipleGameObjectsSelected, areMultipleSectionsSelected, isAtlasSelected, isGUINodeSelected, isGameObjectSelected, isSameGUINodeSelected, isSameGameObjectSelected, isSectionSelected } from "utilities/selection";

/**
 * Downloads the UI prepares itself. They finish an export the plugin started, so they show in the same blocking overlay.
 */
const UI_JOBS = {
  packGUI: { label: "Packing GUI files", blocking: true },
  packGameCollections: { label: "Packing game collections", blocking: true },
  packAtlases: { label: "Packing atlases", blocking: true },
  packSprites: { label: "Packing sprites", blocking: true },
  packSpines: { label: "Packing Spine files", blocking: true },
  writePSD: { label: "Writing PSD files", blocking: true },
  packBundle: { label: "Packing bundle", blocking: true },
} satisfies Record<string, JobDefinition>;

/**
 * Resolves the plugin version.
 * @returns Plugin version.
 */
export function resolvePluginVersion(): string {
  // @ts-expect-error: Undefined PKG variable.
  return PKG.version;
}

/**
 * Generates a random alphanumeric ID.
 * @returns Random alphanumeric ID.
 */
export function generateRandomId(): string {
  return Math.random().toString(36).substring(2, 9);
}

/**
 * Checks whether a property value overrides the original value.
 * @param value - Value to check.
 * @param originalValue - Original value to compare against.
 * @returns Whether the value is an override.
 */
export function isValueOverridden<T extends PluginGUINodeData[keyof PluginGUINodeData]>(value: WithNull<T>, originalValue?: WithNull<T>): boolean {
  if (originalValue !== null && originalValue !== undefined) {
    if (typeof originalValue === "object") {
      return JSON.stringify(value) !== JSON.stringify(originalValue);
    }
    return value !== originalValue;
  }
  return false;
}

/**
 * Checks whether the message event contains a message from the plugin.
 * @param event - Message event to check.
 * @returns Whether the message event contains a message from the plugin.
 */
export function isPluginMessage(event: MessageEvent): event is MessageEvent<UIMessage> {
  return !!event?.data?.pluginMessage;
}

/**
 * Checks whether the data contains a valid plugin message payload.
 * @param data - Data to check.
 * @returns Whether the data contains a valid plugin message payload.
 */
export function isPluginMessagePayload(data?: PluginMessagePayload): data is PluginMessagePayload {
  return !!data &&
    typeof data === "object" &&
    (
      "mode" in data ||
      "selection" in data ||
      "project" in data ||
      "bundle" in data ||
      "gui" in data ||
      "guiNode" in data ||
      "gameObject" in data ||
      "section" in data ||
      "scheme" in data ||
      "image" in data ||
      "slice9TrimSource" in data ||
      "maintenanceReport" in data ||
      "exportCheckReport" in data ||
      "jobs" in data ||
      "option" in data
    );
}

/**
 * Checks whether the selection data is valid.
 * @param selection - Selection data to check.
 * @returns Whether the selection data is valid.
 */
export function isSelectionUIData(selection?: SelectionUIData): selection is SelectionUIData {
  return !!selection &&
    "gui" in selection &&
    "gameObjects" in selection &&
    "atlases" in selection &&
    "layers" in selection &&
    "sections" in selection &&
    "project" in selection &&
    "context" in selection &&
    "meta" in selection;
}

/**
 * Formats the scale for display: a single value for uniform scale, otherwise both axes.
 * @param scale - Scale to format.
 * @returns Formatted scale.
 */
export function formatScale(scale: Vector4): string {
  const { x, y } = scale;
  return x === y ? `${x}` : `${x} × ${y}`;
}

/**
 * Checks whether the selection has been updated.
 * @param selection - New selection.
 * @param currentSelection - Current selection.
 * @returns Whether the selection has been updated.
 */
export function isSelectionUpdated(selection: SelectionUIData, currentSelection: SelectionUIData): boolean {
  return JSON.stringify(selection) !== JSON.stringify(currentSelection);
}

/**
 * Checks whether the scroll in the UI window should be reset.
 * @param selection - New selection.
 * @param currentSelection - Current selection.
 * @returns Whether the scroll should be reset.
 */
export function shouldResetScroll(selection: SelectionUIData, currentSelection: SelectionUIData): boolean {
  if (
    areMultipleAtlasesSelected(selection) ||
    areMultipleGUINodesSelected(selection) ||
    areMultipleGameObjectsSelected(selection) ||
    areMultipleSectionsSelected(selection) ||
    isAtlasSelected(selection) ||
    isSectionSelected(selection)
  ) {
    return true;
  }
  if (
    (
      isGUINodeSelected(selection) &&
      isGUINodeSelected(currentSelection) &&
      isSameGUINodeSelected(selection, currentSelection)
    ) ||
    (
      isGameObjectSelected(selection) &&
      isGameObjectSelected(currentSelection) &&
      isSameGameObjectSelected(selection, currentSelection)
    )
  ) {
    return false;
  }
  return true;
}

/**
 * Sends a message to the plugin.
 * @param type - Type of plugin message.
 * @param data - Data associated with the message.
 */
export function postMessageToPlugin(type: PluginRequestAction, data?: PluginMessagePayload): void {
  parent.postMessage({ pluginMessage: { type, data } }, "*");
}

/**
 * Processes a plugin message and triggers corresponding action.
 * @param type - Type of plugin message.
 * @param data - Data associated with the message.
 * @param jobRunner - Runner of the UI's own jobs.
 */
export function onPluginMessage(type: UIUpdateAction, jobRunner: JobRunner, data?: PluginMessagePayload): void {
  if (data) {
    if (type === "guiExported") {
      onGUIExported(data, jobRunner);
    } else if (type === "guiCopied") {
      onGUICopied(data);
    } else if (type === "guiSchemeCopied") {
      onGUISchemeCopied(data);
    } else if (type === "gameCollectionsExported") {
      onGameCollectionsExported(data, jobRunner);
    } else if (type === "gameCollectionCopied") {
      onGameCollectionCopied(data);
    } else if (type === "atlasesExported") {
      onAtlasesExported(data, jobRunner);
    } else if (type === "spritesExported") {
      onSpritesExported(data, jobRunner);
    } else if (type === "spinesExported") {
      onSpinesExported(data, jobRunner);
    } else if (type === "psdExported") {
      onPSDExported(data, jobRunner);
    } else if (type === "bundleExported") {
      onBundleExported(data, jobRunner);
    }
  }
}

/**
 * Reports a failed download to the plugin, which shows it as a notification.
 * @param error - Download error.
 */
function onDownloadFailed(error: unknown): void {
  console.error(error);
  const reason = error instanceof Error ? error.message : String(error);
  const errorMessage = `Download failed: ${reason}`;
  postMessageToPlugin("showUIError", { errorMessage });
}

/**
 * Saves prepared files through the browser download, once their job is gone from the panel.
 * @param files - Prepared files.
 */
function onDownloadsPrepared(files: DownloadFileData[]): void {
  files.forEach(({ blob, fileName }) => { download(blob, fileName); });
}

/**
 * Downloads exported GUI.
 * @param data - Message payload.
 * @param jobRunner - Runner of the UI's own jobs.
 */
function onGUIExported(data: PluginMessagePayload, jobRunner: JobRunner): void {
  jobRunner.run(UI_JOBS.packGUI, () => prepareGUIDownloads(data))
    .then(onDownloadsPrepared)
    .catch(onDownloadFailed);
}

/**
 * Copies a GUI file to the clipboard.
 * @param data - Message payload.
 */
function onGUICopied(data: PluginMessagePayload): void {
  copyGUI(data);
}

/**
 * Copies GUI scheme code to the clipboard.
 * @param data - Message payload.
 */
function onGUISchemeCopied(data: PluginMessagePayload): void {
  copyGUIScheme(data);
}

/**
 * Downloads exported game collections.
 * @param data - Message payload.
 * @param jobRunner - Runner of the UI's own jobs.
 */
function onGameCollectionsExported(data: PluginMessagePayload, jobRunner: JobRunner): void {
  jobRunner.run(UI_JOBS.packGameCollections, () => prepareGameCollectionDownloads(data))
    .then(onDownloadsPrepared)
    .catch(onDownloadFailed);
}

/**
 * Copies a game collection to the clipboard.
 * @param data - Message payload.
 */
function onGameCollectionCopied(data: PluginMessagePayload): void {
  copyGameObjects(data);
}

/**
 * Downloads exported atlases.
 * @param data - Message payload.
 * @param jobRunner - Runner of the UI's own jobs.
 */
function onAtlasesExported(data: PluginMessagePayload, jobRunner: JobRunner): void {
  jobRunner.run(UI_JOBS.packAtlases, () => prepareAtlasesDownloads(data))
    .then(onDownloadsPrepared)
    .catch(onDownloadFailed);
}

/**
 * Downloads exported sprites.
 * @param data - Message payload.
 * @param jobRunner - Runner of the UI's own jobs.
 */
function onSpritesExported(data: PluginMessagePayload, jobRunner: JobRunner): void {
  jobRunner.run(UI_JOBS.packSprites, () => prepareSpritesDownloads(data))
    .then(onDownloadsPrepared)
    .catch(onDownloadFailed);
}

/**
 * Downloads exported Spine files.
 * @param data - Message payload.
 * @param jobRunner - Runner of the UI's own jobs.
 */
function onSpinesExported(data: PluginMessagePayload, jobRunner: JobRunner): void {
  jobRunner.run(UI_JOBS.packSpines, () => prepareSpinesDownloads(data))
    .then(onDownloadsPrepared)
    .catch(onDownloadFailed);
}

/**
 * Downloads exported PSD files.
 * @param data - Message payload.
 * @param jobRunner - Runner of the UI's own jobs.
 */
function onPSDExported(data: PluginMessagePayload, jobRunner: JobRunner): void {
  jobRunner.run(UI_JOBS.writePSD, () => preparePSDDownloads(data))
    .then(onDownloadsPrepared)
    .catch(onDownloadFailed);
}

/**
 * Downloads an exported bundle.
 * @param data - Message payload.
 * @param jobRunner - Runner of the UI's own jobs.
 */
function onBundleExported(data: PluginMessagePayload, jobRunner: JobRunner): void {
  jobRunner.run(UI_JOBS.packBundle, () => prepareBundleDownloads(data))
    .then(onDownloadsPrepared)
    .catch(onDownloadFailed);
}

/**
 * Resolves the Figma id of the single selected GUI node or game object.
 * @param selection - Selection.
 * @returns Id of the first selected GUI node or game object, or null.
 */
function resolveSelectedNodeId(selection?: WithNull<SelectionUIData>): WithNull<string> {
  const [ guiNode ] = selection?.gui ?? [];
  const [ gameObject ] = selection?.gameObjects ?? [];
  const node = guiNode ?? gameObject;
  return node?.figma_node_id ?? null;
}

/**
 * Checks whether the sprite image should be dropped because another node was selected.
 * @param selection - New selection.
 * @param currentSelection - Current selection.
 * @returns Whether the image should be reset.
 */
export function shouldResetImage(selection: SelectionUIData, currentSelection?: WithNull<SelectionUIData>): boolean {
  const selectedNodeId = resolveSelectedNodeId(selection);
  const currentNodeId = resolveSelectedNodeId(currentSelection);
  return !selectedNodeId || selectedNodeId !== currentNodeId;
}
