/**
 * GUI endpoints: editing, fixing, resizing and exporting GUI nodes.
 * @packageDocumentation
 */

import { DEFAULT_PACK_OPTIONS } from "config/constants";
import { fitLayerToChildLayer, fitLayerToParentLayer, isFigmaBox, isFigmaComponent, isFigmaComponentInstance, isFigmaFrame, isFigmaText, isLayerData, isLayerNode, removePluginData, resolveExportChildren, setPluginData } from "utilities/figma";
import { getGUINodePluginData, GUI_EXPORT_PIPELINE, GUI_SCHEME_SERIALIZATION_PIPELINE, GUI_SERIALIZATION_PIPELINE, GUI_UPDATE_PIPELINE, resolveGUINodePluginData } from "utilities/gui";
import { canChangeGUINodeOverridesPluginData, clearGUINodeOverrides, hasOwnGUINodeSettings, removeGUINodeOverridesPluginData } from "utilities/guiOverrides";
import { annotateGUICopyOriginalOffset, resolveGUICopyOriginalOffset } from "utilities/guiCopyPlacement";
import { packGUI, packGUINode } from "utilities/guiExport";
import { inferGUI, inferGUIText } from "utilities/inference";
import { resolveProjectDesignScreenSize } from "utilities/projectSettings";
import { ensureOriginalLayer, findSlice9PlaceholderLayer, isSlice9Layer } from "utilities/slice9";
import { runTransformPipeline, runTransformPipelines } from "utilities/transformPipeline";
import { runUpdatePipeline, runUpdatePipelines } from "utilities/updatePipeline";

/**
 * Logs the GUI data of layers.
 * @param layers - GUI nodes to log.
 */
export function logGUI(layers: ExportableLayer[]): void {
  layers.forEach(logGUINode);
}

/**
 * Logs the GUI data of a layer.
 * @param layer - GUI node to log.
 */
function logGUINode(layer: ExportableLayer): void {
  const data = resolveGUINodePluginData(layer);
  if (data) {
    console.log(data);
  }
}

/**
 * Exports GUI layers as GUI files.
 * @param layers - GUI nodes to export.
 * @param packOptions - GUI pack options.
 * @returns Serialized GUI files.
 */
export async function exportGUI(layers: ExportableLayer[], packOptions: GUIPackOptions = DEFAULT_PACK_OPTIONS): Promise<SerializedGUIData[]> {
  const data = packGUI(layers, packOptions);
  const exportGUIData = await runTransformPipelines(GUI_EXPORT_PIPELINE, data);
  const serializedGUIData = await runTransformPipelines(GUI_SERIALIZATION_PIPELINE, exportGUIData);
  return serializedGUIData;
}

/**
 * Exports a GUI layer as a GUI file, noting where it sat in its parent.
 * @param layer - GUI node to export.
 * @returns Serialized GUI file.
 */
export async function copyGUI(layer: ExportableLayer): Promise<SerializedGUIData> {
  const data = packGUINode(layer, DEFAULT_PACK_OPTIONS);
  const exportGUIData = await runTransformPipeline(GUI_EXPORT_PIPELINE, data);
  const serializedGUIData = await runTransformPipeline(GUI_SERIALIZATION_PIPELINE, exportGUIData);
  const { asTemplate } = data.parameters;
  const originalOffset = resolveGUICopyOriginalOffset(layer, asTemplate, exportGUIData.targetScaleRatio);
  const annotatedGUIData = annotateGUICopyOriginalOffset(serializedGUIData, originalOffset);
  return annotatedGUIData;
}

/**
 * Generates GUI scheme boilerplate code for a GUI layer.
 * @param layer - GUI node to generate for.
 * @returns GUI scheme code.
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
 * Applies UI edits to GUI nodes.
 * @param layers - GUI nodes to update.
 * @param updates - Edited data, one per node.
 * @returns Update results, one per node.
 */
export async function updateGUI(layers: DataLayer[], updates: PluginGUINodeData[]): Promise<boolean[]> {
  const result = await runUpdatePipelines(GUI_UPDATE_PIPELINE, layers, updates);
  return result;
}

/**
 * Applies UI edits to a GUI node.
 * @param layer - GUI node to update.
 * @param update - Edited data.
 * @returns Whether the update succeeded.
 */
export async function updateGUINode(layer: DataLayer, update: PluginGUINodeData): Promise<boolean> {
  const result = await runUpdatePipeline(GUI_UPDATE_PIPELINE, layer, update);
  return result;
}

/**
 * Removes GUI data from layers.
 * @param layers - GUI nodes to unmark.
 */
export function removeGUI(layers: SceneNode[]): void {
  layers.forEach(tryRemoveGUINode);
}

/**
 * Removes GUI data from a layer, if it has any.
 * @param layer - GUI node to unmark.
 */
function tryRemoveGUINode(layer: SceneNode): void {
  if (isLayerData(layer)) {
    removeGUINode(layer);
  }
}

/**
 * Removes GUI data from a layer.
 * @param layer - GUI node to unmark.
 */
export function removeGUINode(layer: DataLayer): void {
  removeGUINodeOverridesPluginData(layer);
  removePluginData(layer, "defoldGUINode");
  removePluginData(layer, "defoldSlice9");
}

/**
 * Resets GUI data overrides so instances inherit from their main components.
 * @param layers - Instances to reset.
 */
export async function resetGUIOverrides(layers: SceneNode[]): Promise<void> {
  await Promise.all(layers.map(tryResetGUINodeOverrides));
}

/**
 * Resets an instance's GUI data overrides, if it is an instance.
 * @param layer - Layer to reset.
 */
async function tryResetGUINodeOverrides(layer: SceneNode): Promise<void> {
  if (await canChangeGUINodeOverridesPluginData(layer)) {
    await clearGUINodeOverrides(layer);
  }
}

/**
 * Collects unique component instances among layers and their descendants.
 * @param layers - Layers to search.
 * @returns Component instances.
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
 * Resets the GUI data overrides of an instance found in a tree.
 * @param instance - Instance to reset.
 * @returns Whether it had overrides.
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
 * Resets GUI data overrides of every instance in the layer trees.
 * @param layers - Layers to reset.
 * @returns Number of instances that had overrides.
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
 * Infers GUI data for layers.
 * @param layers - Layers to fix.
 */
export async function fixGUI(layers: SceneNode[]): Promise<void> {
  await inferGUI(layers, true, true);
}

/**
 * Infers text node GUI data for a layer, if it is text.
 * @param layer - Layer to fix.
 */
export async function tryFixGUIText(layer: SceneNode): Promise<void> {
  if (isFigmaText(layer)) {
    await inferGUIText(layer);
  }
}


/**
 * Resizes a GUI node to its parent, if it has a GUI parent.
 * @param layer - GUI node to resize.
 */
export function tryMatchGUINodeToGUIParent(layer: ExportableLayer): void {
  if (isFigmaBox(layer)) {
    matchGUINodeToGUIParent(layer);
  }
}

/**
 * Resizes a GUI node to its parent.
 * @param layer - GUI node to resize.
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
 * Resizes a GUI node's parent to the node, if it has a GUI parent.
 * @param layer - GUI node to match.
 */
export function tryMatchGUINodeToGUIChild(layer: ExportableLayer): void {
  if (isFigmaBox(layer)) {
    matchGUIToGUIChild(layer);
  }
}

/**
 * Resizes a GUI node's parent to the node.
 * @param layer - GUI node to match.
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
 * Resizes GUI nodes to the screen.
 * @param layers - GUI nodes to resize.
 */
export function resizeGUIToScreen(layers: SceneNode[]): void {
  layers.forEach(tryResizeGUINodeToScreen);
}

/**
 * Resizes a GUI node to the screen, if possible.
 * @param layer - GUI node to resize.
 */
function tryResizeGUINodeToScreen(layer: SceneNode): void {
  if (isFigmaFrame(layer) || isFigmaComponent(layer)) {
    resizeGUINodeToScreen(layer);
  }
}

/**
 * Resizes a GUI node to the screen size in design units.
 * @param layer - GUI node to resize.
 */
function resizeGUINodeToScreen(layer: FrameNode | ComponentNode): void {
  const { x, y } = resolveProjectDesignScreenSize();
  layer.resize(x, y);
}

/**
 * Marks the direct children of a GUI node to export on screen.
 * @param layer - Parent GUI node.
 */
export function tryForceGUIChildrenOnScreen(layer: SceneNode): void {
  if (isFigmaBox(layer)) {
    const children = resolveExportChildren(layer);
    children.forEach(tryForceGUIChildOnScreen);
  }
}

/**
 * Marks a GUI node to export on screen, if possible.
 * @param layer - GUI node to mark.
 */
function tryForceGUIChildOnScreen(layer: SceneNode): void {
  const originalLayer = ensureOriginalLayer(layer);
  if (originalLayer && isLayerNode(originalLayer)) {
    forceGUIChildOnScreen(originalLayer);
  }
}

/**
 * Marks a GUI node to export on screen.
 * @param layer - GUI node to mark.
 */
function forceGUIChildOnScreen(layer: Exclude<ExportableLayer, SliceLayer>): void {
  const pluginData = getGUINodePluginData(layer);
  const guiNodeData: PluginData = { defoldGUINode: { ...pluginData, screen: true } };
  setPluginData(layer, guiNodeData);
}
