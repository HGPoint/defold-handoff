/**
 * Provides endpoints for managing GUI-related features, including editing, updating, and exporting GUI nodes.
 * @packageDocumentation
 */

import { resolveProjectDesignScreenSize } from "handoff/project";
import { fitLayerToChildLayer, fitLayerToParentLayer, isFigmaBox, isFigmaComponent, isFigmaComponentInstance, isFigmaFrame, isFigmaText, isLayerData, isLayerNode, removePluginData, setPluginData } from "utilities/figma";
import { getGUINodePluginData, GUI_EXPORT_PIPELINE, GUI_SCHEME_SERIALIZATION_PIPELINE, GUI_SERIALIZATION_PIPELINE, GUI_UPDATE_PIPELINE, resolveGUINodePluginData } from "utilities/gui";
import { canChangeGUINodeOverridesPluginData, clearGUINodeOverrides, hasOwnGUINodeSettings, removeGUINodeOverridesPluginData } from "utilities/guiOverrides";
import { DEFAULT_PACK_OPTIONS, packGUI, packGUINode } from "utilities/guiExport";
import { inferGUI, inferGUIText } from "utilities/inference";
import { ensureOriginalLayer, findSlice9PlaceholderLayer, isSlice9Layer } from "utilities/slice9";
import { runTransformPipeline, runTransformPipelines } from "utilities/transformPipeline";
import { runUpdatePipeline, runUpdatePipelines } from "utilities/updatePipeline";

/**
 * Logs GUI data from an array of GUI layers.
 * @param layers - The GUI nodes to log.
 */
export function logGUI(layers: ExportableLayer[]): void {
  layers.forEach(logGUINode);
}

/**
 * Logs GUI data from a GUI node layer.
 * @param layer - The GUI node to log.
 */
function logGUINode(layer: ExportableLayer): void {
  const data = resolveGUINodePluginData(layer);
  if (data) {
    console.log(data);
  }
}

/**
 * Exports serialized GUI data from an array of GUI layers.
 * @param layers - The GUI nodes to export.
 * @returns An array of serialized GUI data.
 */
export async function exportGUI(layers: ExportableLayer[], packOptions: GUIPackOptions = DEFAULT_PACK_OPTIONS): Promise<SerializedGUIData[]> {
  const data = packGUI(layers, packOptions);
  const exportGUIData = await runTransformPipelines(GUI_EXPORT_PIPELINE, data);
  const serializedGUIData = await runTransformPipelines(GUI_SERIALIZATION_PIPELINE, exportGUIData);
  return serializedGUIData;
}

/**
 * Exports serialized GUI data from a GUI node layer.
 * @param layer - The GUI node to export.
 * @returns Serialized GUI data.
 */
export async function copyGUI(layer: ExportableLayer): Promise<SerializedGUIData> {
  const data = packGUINode(layer, DEFAULT_PACK_OPTIONS);
  const exportGUIData = await runTransformPipeline(GUI_EXPORT_PIPELINE, data);
  const serializedGUIData = await runTransformPipeline(GUI_SERIALIZATION_PIPELINE, exportGUIData);
  return serializedGUIData;
}

/**
 * Exports GUI scheme boilerplate code from a GUI node layer.
 * @param layer - The GUI node to export.
 * @returns GUI scheme boilerplate code.
 */
export async function copyGUIScheme(layer: ExportableLayer): Promise<SerializedGUIData> {
  const options: GUIPackOptions = {
    textAsSprites: false,
    collapseTemplates: false,
    collapseEmpty: false
  };
  const data = packGUINode(layer, options);
  const exportGUIData = await runTransformPipeline(GUI_EXPORT_PIPELINE, data);
  const serializedGUIData = await runTransformPipeline(GUI_SCHEME_SERIALIZATION_PIPELINE, exportGUIData);
  return serializedGUIData;
}

/**
 * Updates the data bound to each of the GUI node layers.
 * @param layers - The GUI nodes to update.
 * @param updates - The data updates to apply to each GUI node.
 * @returns An array of results for each GUI node update.
 */
export async function updateGUI(layers: DataLayer[], updates: PluginGUINodeData[]): Promise<boolean[]> {
  const result = await runUpdatePipelines(GUI_UPDATE_PIPELINE, layers, updates);
  return result;
}

/**
 * Updates the data bound to a GUI node layer.
 * @param layer - The GUI node to update.
 * @param update - The update data to apply.
 * @returns True if the update was successful, false otherwise.
 */
export async function updateGUINode(layer: DataLayer, update: PluginGUINodeData): Promise<boolean> {
  const result = await runUpdatePipeline(GUI_UPDATE_PIPELINE, layer, update);
  return result;
}

/**
 * Destroys an array of GUI nodes, by removing bound GUI data from the Figma layers.
 * @param layers - The GUI nodes to destroy.
 */
export function removeGUI(layers: SceneNode[]): void {
  layers.forEach(tryRemoveGUINode);
}

/**
 * Attempts to destroy a GUI node, by removing bound GUI data from the Figma layer.
 * @param layer - The GUI nodes to destroy.
 */
function tryRemoveGUINode(layer: SceneNode): void {
  if (isLayerData(layer)) {
    removeGUINode(layer);
  }
}

/**
 * Destroys a GUI node, by removing bound GUI data from the Figma layer.
 * @param layer - Figma layer to reset GUI node data for.
 */
export function removeGUINode(layer: DataLayer): void {
  removeGUINodeOverridesPluginData(layer);
  removePluginData(layer, "defoldGUINode");
  removePluginData(layer, "defoldSlice9");
}

/**
 * Pulls GUI node data from the main component for each Figma layer from an array.
 * @param layers - The layers to pull GUI node data for.
 */
export async function resetGUIOverrides(layers: SceneNode[]): Promise<void> {
  await Promise.all(layers.map(tryResetGUINodeOverrides));
}

/**
 * Attempts to reset data overrides for a GUI node layer, so that it inherits the main component's data again.
 * Only the GUI node data is cleared: other plugin data of the instance (e.g. slice9) is kept.
 * @param layer - The layer to pull GUI node data for.
 */
async function tryResetGUINodeOverrides(layer: SceneNode): Promise<void> {
  if (await canChangeGUINodeOverridesPluginData(layer)) {
    await clearGUINodeOverrides(layer);
  }
}

/**
 * Collects the component instances among the layers and inside them, each instance once (selected layers may contain one another).
 * @param layers - The layers whose trees to search.
 * @returns The component instances found in the trees.
 */
function collectComponentInstancesInTrees(layers: SceneNode[]): InstanceNode[] {
  const instancesById = new Map<string, InstanceNode>();
  layers.forEach(layer => {
    const nestedInstances = "findAllWithCriteria" in layer ? layer.findAllWithCriteria({ types: [ "INSTANCE" ] }) : [];
    const treeInstances = isFigmaComponentInstance(layer) ? [ layer, ...nestedInstances ] : nestedInstances;
    treeInstances.forEach(instance => { instancesById.set(instance.id, instance); });
  });
  const instances = [ ...instancesById.values() ];
  return instances;
}

/**
 * Attempts to reset the GUI node data overrides of an instance found in a tree.
 * @param instance - The component instance to reset.
 * @returns True if the instance had overrides that were cleared, otherwise false.
 */
async function tryResetTreeInstanceGUINodeOverrides(instance: InstanceNode): Promise<boolean> {
  const canReset = await canChangeGUINodeOverridesPluginData(instance);
  const hadOverrides = canReset && hasOwnGUINodeSettings(instance);
  if (canReset) {
    await clearGUINodeOverrides(instance);
  }
  return hadOverrides;
}

/**
 * Pulls GUI node data from the main components for the layers and every component instance inside them, at any depth.
 * Sprite instances are skipped (they hold their own data). The whole operation is a single undo step.
 * @param layers - The layers whose trees to reset.
 * @returns The number of instances that had overrides.
 */
export async function resetGUITreeOverrides(layers: SceneNode[]): Promise<number> {
  const instances = collectComponentInstancesInTrees(layers);
  figma.commitUndo();
  const resetResults = await Promise.all(instances.map(tryResetTreeInstanceGUINodeOverrides));
  figma.commitUndo();
  const resetCount = resetResults.filter(Boolean).length;
  return resetCount;
}

/**
 * Infers GUI data from an array of Figma layers.
 * @param layers - The Figma layers to infer data for.
 */
export function fixGUI(layers: SceneNode[]): void {
  inferGUI(layers, true, true);
}

/**
 * Attempts to infer GUI data for a text node from a Figma layer.
 * @param layer - The Figma layer to infer data for.
 */
export function tryFixGUIText(layer: SceneNode): void {
  if (isFigmaText(layer)) {
    inferGUIText(layer);
  }
}


/**
 * Attempts to match GUI node layer to the dimensions of the parent GUI node layer.
 * @param layer - The GUI node to match to the parent.
 */
export function tryMatchGUINodeToGUIParent(layer: ExportableLayer): void {
  if (isFigmaBox(layer)) {
    matchGUINodeToGUIParent(layer);
  }
}

/**
 * Matches GUI node layer to the dimensions of the parent GUI node layer.
 * @param layer - The GUI node to match to the parent.
 */
function matchGUINodeToGUIParent(layer: BoxLayer): void {
  const actualLayer = isSlice9Layer(layer) ? findSlice9PlaceholderLayer(layer) : layer;
  if (actualLayer) {
    const { parent } = actualLayer;
    if (parent && isFigmaBox(parent)) {
      fitLayerToParentLayer(parent, actualLayer);
    }
  }
}

/**
 * Attempts to match parent GUI node layer to the dimensions of the GUI node layer.
 * @param layer - The GUI node to match parent to.
 */
export function tryMatchGUINodeToGUIChild(layer: ExportableLayer): void {
  if (isFigmaBox(layer)) {
    matchGUIToGUIChild(layer);
  }
}

/**
 * Matches parent GUI node layer to the dimensions of the GUI node layer.
 * @param layer - The GUI node to match parent to.
 */
function matchGUIToGUIChild(layer: BoxLayer): void {
  const actualLayer = isSlice9Layer(layer) ? findSlice9PlaceholderLayer(layer) : layer;
  if (actualLayer) {
    const { parent } = actualLayer;
    if (parent && isFigmaBox(parent)) {
      fitLayerToChildLayer(parent, actualLayer);
    }
  }
}

/**
 * Attempts to resize GUI node layers to the dimensions of the screen.
 * @param layers - The GUI nodes to resize.
 */
export function resizeGUIToScreen(layers: SceneNode[]): void {
  layers.forEach(tryResizeGUINodeToScreen);
}

/**
 * Attempts to resize GUI node layer to the dimensions of the screen.
 * @param layer - The GUI node to resize.
 */
function tryResizeGUINodeToScreen(layer: SceneNode): void {
  if (isFigmaFrame(layer) || isFigmaComponent(layer)) {
    resizeGUINodeToScreen(layer);
  }
}

/**
 * Resizes GUI node layer to the dimensions of the screen, in design units (the screen size is set in target units).
 * @param layer - The GUI node to resize.
 */
function resizeGUINodeToScreen(layer: FrameNode | ComponentNode): void {
  const { x, y } = resolveProjectDesignScreenSize();
  layer.resize(x, y);
}

/**
 * Attempts to force all direct children of the given GUI node layer to be exported "on screen".
 * @param layer - The GUI node to force the children "on screen" for.
 */
export function tryForceGUIChildrenOnScreen(layer: SceneNode): void {
  if (isFigmaBox(layer)) {
    layer.children.forEach(tryForceGUIChildOnScreen);
  }
}

/**
 * Attempts to force a GUI node layer to be exported "on screen".
 * @param layer - The GUI node to force "on screen".
 */
function tryForceGUIChildOnScreen(layer: SceneNode): void {
  const originalLayer = ensureOriginalLayer(layer);
  if (originalLayer && isLayerNode(originalLayer)) {
    forceGUIChildOnScreen(originalLayer);
  }
}

/**
 * Forces a GUI node layer to be exported "on screen".
 * @param layer - The GUI node to force "on screen".
 */
function forceGUIChildOnScreen(layer: Exclude<ExportableLayer, SliceLayer>): void {
  const pluginData = getGUINodePluginData(layer);
  const guiNodeData: PluginData = { defoldGUINode: { ...pluginData, screen: true } };
  setPluginData(layer, guiNodeData);
}
