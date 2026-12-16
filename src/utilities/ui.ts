/* global PKG */

/**
 * UI helpers: plugin messages, overrides and downloads.
 * @packageDocumentation
 */

import { copyGUI, copyGUIScheme, copyGameObjects, exportAtlases, exportBundle, exportGUI, exportGameCollection, exportPSD, exportSpines, exportSprites } from "utilities/resources";
import { areMultipleAtlasesSelected, areMultipleGUINodesSelected, areMultipleGameObjectsSelected, areMultipleSectionsSelected, isAtlasSelected, isGUINodeSelected, isGameObjectSelected, isSameGUINodeSelected, isSameGameObjectSelected, isSectionSelected } from "utilities/selection";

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
 * Checks whether an event holds a UI message.
 * @param event - Message event.
 * @returns Whether it holds a UI message.
 */
export function isUIMessage(event: MessageEvent): event is MessageEvent<UIMessage> {
  return !!event?.data?.UIMessage;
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
 * Checks whether the UI mode is valid.
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is valid.
 */
export function isUIMode(mode: string): mode is UIMode {
  return isUIModeDeveloper(mode) ||
    isUIModeDesigner(mode) ||
    isUIModeGameDesigner(mode) ||
    isUIModeMaintenance(mode);
}

/**
 * Checks whether the UI mode is "developer".
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is "developer".
 */
export function isUIModeDeveloper(mode: string): mode is "developer" {
  return mode === "developer";
}

/**
 * Checks whether the UI mode is "designer".
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is "designer".
 */
export function isUIModeDesigner(mode: string): mode is "designer" {
  return mode === "designer";
}

/**
 * Checks whether the UI mode is "game designer".
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is "game designer".
 */
export function isUIModeGameDesigner(mode: string): mode is "game-designer" {
  return mode === "game-designer";
}

/**
 * Checks whether the UI mode is "maintenance".
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is "maintenance".
 */
export function isUIModeMaintenance(mode: string): mode is "maintenance" {
  return mode === "maintenance";
}

/**
 * Retrieves the current UI mode.
 * @returns Current UI mode.
 */
export function getCurrentUIMode(): string {
  return figma.command;
}

/**
 * Checks whether the current UI mode is "developer".
 * @returns Whether the current UI mode is "developer".
 */
export function isCurrentUIModeDeveloper(): boolean {
  const mode = getCurrentUIMode();
  return isUIModeDeveloper(mode);
}

/**
 * Checks whether the current UI mode is "designer".
 * @returns Whether the current UI mode is "designer".
 */
export function isCurrentUIModeDesigner(): boolean {
  const mode = getCurrentUIMode();
  return isUIModeDesigner(mode);
}

/**
 * Checks whether the current UI mode is "game designer".
 * @returns Whether the current UI mode is "game designer".
 */
export function isCurrentUIModeGameDesigner(): boolean {
  const mode = getCurrentUIMode();
  return isUIModeGameDesigner(mode);
}

/**
 * Checks whether the current UI mode is "maintenance".
 * @returns Whether the current UI mode is "maintenance".
 */
export function isCurrentUIModeMaintenance(): boolean {
  const mode = getCurrentUIMode();
  return isUIModeMaintenance(mode);
}

/**
 * Formats the original (main component) value of an overridden property for display.
 * @param value - Value to format.
 * @returns Formatted value.
 */
export function formatOverrideValue<T extends PluginGUINodeData[keyof PluginGUINodeData]>(value: WithNull<T>): string {
  if (value === null || value === undefined || value === "") {
    return "none";
  }
  if (typeof value === "boolean") {
    return value ? "on" : "off";
  }
  if (typeof value === "object") {
    return Object.values(value).join(", ");
  }
  return `${value}`;
}

/**
 * Copies a value so restored data never shares objects with the original.
 * @param value - Value to copy.
 * @returns Copied value.
 */
export function copyOverrideValue<T extends PluginGUINodeData[keyof PluginGUINodeData]>(value: T): T {
  if (typeof value === "object" && value !== null) {
    return { ...value };
  }
  return value;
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
export function postMessageToPlugin(type: PluginMessageAction, data?: PluginMessagePayload): void {
  parent.postMessage({ pluginMessage: { type, data } }, "*");
}

/**
 * Processes a plugin message and triggers corresponding action.
 * @param type - Type of plugin message.
 * @param data - Data associated with the message.
 */
export function onPluginMessage(type: PluginMessageAction, data?: PluginMessagePayload): void {
  if (data) {
    if (type === "guiExported") {
      onGUIExported(data);
    } else if (type === "guiCopied") {
      onGUICopied(data);
    } else if (type === "guiSchemeCopied") {
      onGUISchemeCopied(data);
    } else if (type === "gameCollectionsExported") {
      onGameCollectionsExported(data);
    } else if (type === "gameCollectionCopied") {
      onGameCollectionCopied(data);
    } else if (type === "atlasesExported") {
      onAtlasesExported(data);
    } else if (type === "spritesExported") {
      onSpritesExported(data);
    } else if (type === "spinesExported") {
      onSpinesExported(data);
    } else if (type === "psdExported") {
      onPSDExported(data);
    } else if (type === "bundleExported") {
      onBundleExported(data);
    }
  }
}

/**
 * Downloads exported GUI.
 * @param data - Message payload.
 */
function onGUIExported(data: PluginMessagePayload): void {
  exportGUI(data);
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
 */
function onGameCollectionsExported(data: PluginMessagePayload): void {
  exportGameCollection(data);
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
 */
function onAtlasesExported(data: PluginMessagePayload): void {
  exportAtlases(data);
}

/**
 * Downloads exported sprites.
 * @param data - Message payload.
 */
function onSpritesExported(data: PluginMessagePayload): void {
  exportSprites(data);
}

/**
 * Downloads exported Spine files.
 * @param data - Message payload.
 */
function onSpinesExported(data: PluginMessagePayload): void {
  exportSpines(data);
}

/**
 * Downloads exported PSD files.
 * @param data - Message payload.
 */
function onPSDExported(data: PluginMessagePayload): void {
  exportPSD(data);
}

/**
 * Downloads an exported bundle.
 * @param data - Message payload.
 */
function onBundleExported(data: PluginMessagePayload): void {
  exportBundle(data);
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
