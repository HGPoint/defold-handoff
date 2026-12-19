/**
 * GUI data overrides of instances, mirrored to the document so Figma resets can be undone.
 * @packageDocumentation
 */

import config from "config/config.json";
import { GUI_NODE_OVERRIDES_DATA_KEY_PREFIX } from "config/constants";
import { omitNullProperties } from "utilities/objectProperties";
import { findMainFigmaComponent, getPluginData, isFigmaComponentInstance, isFigmaRemoved, isFigmaSceneNode, isLayerSprite, removePluginData, setPluginData, toFigmaNodeId } from "utilities/figma";

/**
 * Properties that identify a layer and never count as overrides.
 */
const GUI_NODE_IDENTITY_PROPERTY_KEYS: (keyof PluginGUINodeData)[] = [
  "id",
  "figma_node_id",
  "figma_node_type",
  "inferred",
];

/**
 * Properties that belong to the component, not its instances.
 */
export const GUI_NODE_COMPONENT_PROPERTY_KEYS: (keyof PluginGUINodeData)[] = [
  "type",
  "template",
  "template_name",
  "template_path",
  "script",
  "script_name",
  "script_path",
  "cloneable",
];

/**
 * Properties that never count as overrides.
 */
const GUI_NODE_NON_OVERRIDABLE_PROPERTY_KEYS: (keyof PluginGUINodeData)[] = [ ...GUI_NODE_IDENTITY_PROPERTY_KEYS, ...GUI_NODE_COMPONENT_PROPERTY_KEYS ];

/* Pure core */

/**
 * Checks whether the key is a GUI node override plugin data key.
 * @param key - Key to check.
 * @returns Whether the key is a GUI node override plugin data key.
 */
export function isGUINodeOverridesDataKey(key: string): key is PluginGUINodeDataOverrideKey {
  return key.startsWith(GUI_NODE_OVERRIDES_DATA_KEY_PREFIX);
}

/**
 * Resolves the GUI node override plugin data key.
 * @param id - ID of the instance to resolve the key for.
 * @returns GUI node override plugin data key.
 */
export function resolveGUINodeOverridesDataKey(id: string): PluginGUINodeDataOverrideKey {
  return `${GUI_NODE_OVERRIDES_DATA_KEY_PREFIX}${id}`;
}

/**
 * Parses the layer ID from the GUI node override plugin data key.
 * @param key - Key to parse the layer ID from.
 * @returns Parsed layer ID.
 */
export function parseLayerIDFromGUINodeOverridesDataKey(key: PluginGUINodeDataOverrideKey): FigmaNodeId {
  const id = key.slice(GUI_NODE_OVERRIDES_DATA_KEY_PREFIX.length);
  const layerId = toFigmaNodeId(id);
  return layerId;
}

/**
 * Fills in defaults so GUI data compares by effective values.
 * @param data - GUI node data to complete.
 * @returns Completed GUI node data.
 */
function completeGUINodeData(data: Partial<PluginGUINodeData>): Partial<PluginGUINodeData> {
  const storedData = omitNullProperties(data);
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    ...storedData,
  };
}

/**
 * Checks whether the GUI node property is overridden.
 * @param key - Property key.
 * @param data - Completed instance data.
 * @param originalData - Completed main component data.
 * @returns Whether the property is overridden.
 */
function isGUINodePropertyOverridden(key: keyof PluginGUINodeData, data: Partial<PluginGUINodeData>, originalData: Partial<PluginGUINodeData>): boolean {
  return !GUI_NODE_NON_OVERRIDABLE_PROPERTY_KEYS.includes(key) && JSON.stringify(data[key]) !== JSON.stringify(originalData[key]);
}

/**
 * Lists the GUI properties where an instance differs from its main component.
 * @param data - Instance GUI node data.
 * @param originalData - Main component GUI node data.
 * @returns Keys of the overridden properties.
 */
export function resolveGUINodeOverriddenKeys(data: Partial<PluginGUINodeData>, originalData: Partial<PluginGUINodeData>): (keyof PluginGUINodeData)[] {
  const completeData = completeGUINodeData(data);
  const completeOriginalData = completeGUINodeData(originalData);
  const keys = new Set([ ...Object.keys(completeData), ...Object.keys(completeOriginalData) ]) as Set<keyof PluginGUINodeData>;
  return [ ...keys ].filter(key => isGUINodePropertyOverridden(key, completeData, completeOriginalData));
}

/**
 * Checks whether the instance GUI node data overrides the main component's data.
 * @param data - Instance GUI node data.
 * @param originalData - Main component GUI node data.
 * @returns Whether at least one property is overridden.
 */
export function hasGUINodeDataOverrides(data: Partial<PluginGUINodeData>, originalData: Partial<PluginGUINodeData>): boolean {
  return resolveGUINodeOverriddenKeys(data, originalData).length > 0;
}

/**
 * Takes component-level settings from the main component.
 * @param data - Instance GUI node data.
 * @param originalData - Main component GUI node data.
 * @returns Instance data with the main component's component-level settings.
 */
export function applyComponentGUINodeSettings(data: PluginGUINodeData, originalData: Partial<PluginGUINodeData>): PluginGUINodeData {
  const completeOriginalData = completeGUINodeData(originalData);
  const componentEntries = GUI_NODE_COMPONENT_PROPERTY_KEYS.map(key => [ key, completeOriginalData[key] ]);
  const componentSettings: Partial<PluginGUINodeData> = Object.fromEntries(componentEntries);
  return { ...data, ...componentSettings };
}

/**
 * Checks whether an instance's GUI data was copied from another instance's own settings, as a paste or duplicate does: the data names a different layer, and that layer has mirrored overrides. Data copied from a main component (following instances, switched variants) names the component, which never has them.
 * @param data - Instance's GUI data.
 * @param instanceId - Instance's id.
 * @param sourceHasOverrides - Whether the layer the data names has mirrored overrides.
 * @returns Whether the data is another instance's own settings.
 */
export function isCopiedGUINodeOverrideData(data: WithNull<PluginGUINodeData>, instanceId: string, sourceHasOverrides: boolean): boolean {
  const sourceId = data?.figma_node_id;
  return !!sourceId && sourceId !== instanceId && sourceHasOverrides;
}

/* Imperative shell */

/**
 * Checks whether the GUI node override plugin data can be changed.
 * @param layer - Layer to check.
 * @returns Whether the GUI node override plugin data can be changed.
 */
export async function canChangeGUINodeOverridesPluginData(layer: BaseNode): Promise<boolean> {
  return isFigmaComponentInstance(layer) && !await isLayerSprite(layer);
}

/**
 * Finds the GUI node data of the instance's main component.
 * @param instance - Component instance.
 * @returns Main component's GUI node data, or null if there is none.
 */
async function findMainComponentGUINodeData(instance: InstanceNode): Promise<WithNull<PluginGUINodeData>> {
  const mainComponent = await findMainFigmaComponent(instance);
  return mainComponent ? getPluginData(mainComponent, "defoldGUINode") : null;
}

/**
 * Removes the GUI node override plugin data of the layer from the document.
 * @param layer - Layer to remove the override plugin data for.
 */
export function removeGUINodeOverridesPluginData(layer: BaseNode | RemovedNode) {
  const key = resolveGUINodeOverridesDataKey(layer.id);
  removePluginData(figma.root, key);
}

/**
 * Copies the main component's GUI data to an instance, if it differs.
 * @param instance - Component instance to copy the data to.
 * @param mainComponent - Instance's main component.
 */
function copyMainComponentGUINodeData(instance: InstanceNode, mainComponent: WithNull<ComponentNode>) {
  const mainComponentData = mainComponent ? mainComponent.getPluginData("defoldGUINode") : "";
  const instanceData = instance.getPluginData("defoldGUINode");
  if (instanceData !== mainComponentData) {
    instance.setPluginData("defoldGUINode", mainComponentData);
  }
}

/**
 * Makes an instance follow its main component's GUI data again.
 * @param instance - Component instance to clear the overrides for.
 */
export async function clearGUINodeOverrides(instance: SceneNode) {
  removeGUINodeOverridesPluginData(instance);
  if (isFigmaComponentInstance(instance)) {
    const mainComponent = await findMainFigmaComponent(instance);
    copyMainComponentGUINodeData(instance, mainComponent);
  }
}

/**
 * Takes over GUI settings copied from another instance (pasted or duplicated), so the copy keeps them instead of being reset to its main component. Mirrored overrides are keyed by layer id, and a copy gets a new id.
 * @param instance - Instance without mirrored overrides.
 * @returns Whether the instance now has its own settings.
 */
async function tryAdoptCopiedGUINodeOverrides(instance: InstanceNode): Promise<boolean> {
  const data = getPluginData(instance, "defoldGUINode");
  const sourceId = data?.figma_node_id;
  const sourceOverridesKey = sourceId ? resolveGUINodeOverridesDataKey(sourceId) : null;
  const sourceHasOverrides = !!sourceOverridesKey && !!figma.root.getPluginData(sourceOverridesKey);
  const isCopied = isCopiedGUINodeOverrideData(data, instance.id, sourceHasOverrides);
  if (isCopied && data) {
    const instanceId = toFigmaNodeId(instance.id);
    const adoptedData: PluginGUINodeData = { ...data, figma_node_id: instanceId };
    instance.setPluginData("defoldGUINode", JSON.stringify(adoptedData));
    await trySyncGUINodeOverrides(instance);
  }
  return isCopied;
}

/**
 * Refreshes a following instance with its main component's data.
 * @param instance - Component instance.
 * @param mainComponent - Instance's main component.
 */
async function trySyncInstanceGUINodeDataWithComponent(instance: InstanceNode, mainComponent: WithNull<ComponentNode>) {
  if (await canChangeGUINodeOverridesPluginData(instance)) {
    const hasOwnSettings = hasOwnGUINodeSettings(instance) || await tryAdoptCopiedGUINodeOverrides(instance);
    if (hasOwnSettings) {
      await trySyncGUINodeOverrides(instance);
    } else {
      copyMainComponentGUINodeData(instance, mainComponent);
    }
  }
}

/**
 * Refreshes a layer with its main component's data, if it is a following instance.
 * @param layer - Layer.
 */
export async function trySyncFollowingInstanceGUINodeData(layer: BaseNode) {
  if (isFigmaComponentInstance(layer) && !hasOwnGUINodeSettings(layer)) {
    const mainComponent = await findMainFigmaComponent(layer);
    await trySyncInstanceGUINodeDataWithComponent(layer, mainComponent);
  }
}

/**
 * Clears an instance's overrides if they match the main component, otherwise mirrors them.
 * @param layer - Layer to synchronize the overrides for.
 */
export async function trySyncGUINodeOverrides(layer: BaseNode) {
  if (isFigmaComponentInstance(layer) && await canChangeGUINodeOverridesPluginData(layer)) {
    const originalData = await findMainComponentGUINodeData(layer);
    const ownData = getPluginData(layer, "defoldGUINode");
    const data = ownData && originalData ? tryApplyComponentGUINodeSettings(layer, ownData, originalData) : ownData;
    if (!data || (originalData && !hasGUINodeDataOverrides(data, originalData))) {
      await clearGUINodeOverrides(layer);
    } else {
      figma.root.setPluginData(resolveGUINodeOverridesDataKey(layer.id), JSON.stringify(data));
    }
  }
}

/**
 * Matches an instance's component-level settings to its main component.
 * @param instance - Component instance.
 * @param data - Instance GUI node data.
 * @param originalData - Main component GUI node data.
 * @returns Instance data with the main component's component-level settings.
 */
function tryApplyComponentGUINodeSettings(instance: InstanceNode, data: PluginGUINodeData, originalData: PluginGUINodeData): PluginGUINodeData {
  const appliedData = applyComponentGUINodeSettings(data, originalData);
  if (JSON.stringify(appliedData) !== JSON.stringify(data)) {
    instance.setPluginData("defoldGUINode", JSON.stringify(appliedData));
  }
  return appliedData;
}

/**
 * Updates a component's instances after its GUI data changed.
 * @param component - Main component whose GUI node data changed.
 */
export async function syncComponentGUINodeDataToInstances(component: ComponentNode) {
  const instances = await component.getInstancesAsync();
  for (const instance of instances) {
    await trySyncInstanceGUINodeDataWithComponent(instance, component);
  }
}

/**
 * Restores an instance's overrides from the document if Figma reset them.
 * @param instance - Component instance to restore the overrides for.
 */
export function tryRestoreGUINodeOverrides(instance: InstanceNode) {
  const overrides = getPluginData(figma.root, resolveGUINodeOverridesDataKey(instance.id));
  if (overrides) {
    const currentData = getPluginData(instance, "defoldGUINode");
    if (!currentData || hasGUINodeDataOverrides(overrides, currentData)) {
      setPluginData(instance, { defoldGUINode: overrides });
    }
  }
}

/**
 * Captures an instance's GUI data before a temporary change.
 * @param instance - Component instance to capture the data for.
 * @returns Captured snapshot.
 */
export async function captureGUINodeDataSnapshot(instance: InstanceNode): Promise<GUINodeDataSnapshot> {
  const instanceData = instance.getPluginData("defoldGUINode");
  const overridesData = figma.root.getPluginData(resolveGUINodeOverridesDataKey(instance.id));
  return {
    instanceData,
    overridesData,
  };
}

/**
 * Restores an instance's GUI data exactly as captured.
 * @param instance - Component instance to restore the data for.
 * @param snapshot - Captured snapshot.
 */
export function restoreGUINodeDataSnapshot(instance: InstanceNode, snapshot: GUINodeDataSnapshot) {
  const { instanceData, overridesData } = snapshot;
  instance.setPluginData("defoldGUINode", instanceData);
  figma.root.setPluginData(resolveGUINodeOverridesDataKey(instance.id), overridesData);
}

/**
 * Removes mirrored overrides of instances that no longer exist.
 */
export async function purgeUnusedGUIOverridesPluginData() {
  const keys = figma.root.getPluginDataKeys().filter(isGUINodeOverridesDataKey);
  await Promise.all(keys.map(tryPurgeUnusedGUINodeOverridesPluginData));
}

/**
 * Attempts to purge unused GUI node override plugin data.
 * @param key - Override plugin data key.
 */
async function tryPurgeUnusedGUINodeOverridesPluginData(key: PluginGUINodeDataOverrideKey) {
  const id = parseLayerIDFromGUINodeOverridesDataKey(key);
  const layer = await figma.getNodeByIdAsync(id);
  if (shouldPurgeGUINodeOverridesPluginData(layer)) {
    removePluginData(figma.root, key);
  }
}

/**
 * Checks whether mirrored overrides are orphaned.
 * @param layer - Layer the override data belongs to.
 * @returns Whether the GUI node overrides plugin data should be purged.
 */
function shouldPurgeGUINodeOverridesPluginData(layer: WithNull<BaseNode>) {
  return !layer || (isFigmaSceneNode(layer) && isFigmaRemoved(layer)) || !isFigmaComponentInstance(layer);
}

/**
 * Checks whether an instance has its own GUI settings.
 * @param instance - Component instance.
 * @returns Whether the instance has its own settings.
 */
export function hasOwnGUINodeSettings(instance: InstanceNode): boolean {
  const overridesKey = resolveGUINodeOverridesDataKey(instance.id);
  return !!figma.root.getPluginData(overridesKey);
}
