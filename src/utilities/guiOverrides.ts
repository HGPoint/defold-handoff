/**
 * Handles GUI node data overrides of component instances.
 *
 * In Figma, plugin data of a component instance is inherited from its main component until the instance gets its own data.
 * The instance's own data is the override: it is kept on the instance and mirrored to the document
 * (under `defoldGUINodeOverride-<instance id>`), so it can be restored when Figma resets the instance, e.g. on a variant swap.
 * Instances with data equal to the main component's data hold no override, so they keep inheriting from the main component.
 * @packageDocumentation
 */

import config from "config/config.json";
import { findMainFigmaComponent, getPluginData, isFigmaComponentInstance, isFigmaRemoved, isFigmaSceneNode, isLayerSprite, removePluginData, setPluginData } from "utilities/figma";

const GUI_NODE_OVERRIDES_DATA_KEY_PREFIX = "defoldGUINodeOverride-";

/**
 * Properties that never count as overrides: those that identify the Figma layer rather than describe the GUI node,
 * and the inferred flag, which records the plugin's own bookkeeping per component rather than a choice made on the instance.
 */
const GUI_NODE_IDENTITY_PROPERTY_KEYS: (keyof PluginGUINodeData)[] = [
  "id",
  "figma_node_id",
  "figma_node_type",
  "inferred",
];

/**
 * Properties that belong to the component, not to an instance: its type, the template file and script it exports, and whether repeats of it
 * are exported once. Instances always take them from the main component, so they never count as overrides either.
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

const GUI_NODE_NON_OVERRIDABLE_PROPERTY_KEYS: (keyof PluginGUINodeData)[] = [ ...GUI_NODE_IDENTITY_PROPERTY_KEYS, ...GUI_NODE_COMPONENT_PROPERTY_KEYS ];

/**
 * Raw GUI node plugin data of an instance, captured to be restored exactly.
 */
type GUINodeDataSnapshot = {
  instanceData: string,
  isInherited: boolean,
  overridesData: string,
};

/* Pure core */

/**
 * Determines whether the key is a GUI node override plugin data key.
 * @param key - The key to check.
 * @returns True if the key is a GUI node override plugin data key, otherwise false.
 */
export function isGUINodeOverridesDataKey(key: string): key is PluginGUINodeDataOverrideKey {
  return key.startsWith(GUI_NODE_OVERRIDES_DATA_KEY_PREFIX);
}

/**
 * Resolves the GUI node override plugin data key.
 * @param id - The ID of the instance to resolve the key for.
 * @returns The resolved GUI node override plugin data key.
 */
export function resolveGUINodeOverridesDataKey(id: string): PluginGUINodeDataOverrideKey {
  return `${GUI_NODE_OVERRIDES_DATA_KEY_PREFIX}${id}`;
}

/**
 * Parses the layer ID from the GUI node override plugin data key.
 * @param key - The key to parse the layer ID from.
 * @returns The parsed layer ID.
 */
export function parseLayerIDFromGUINodeOverridesDataKey(key: PluginGUINodeDataOverrideKey): string {
  return key.slice(GUI_NODE_OVERRIDES_DATA_KEY_PREFIX.length);
}

/**
 * Completes the GUI node data with default values, so that data with missing properties compares by its effective values.
 * @param data - The GUI node data to complete.
 * @returns The completed GUI node data.
 */
function completeGUINodeData(data: Partial<PluginGUINodeData>): Partial<PluginGUINodeData> {
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    ...data,
  };
}

/**
 * Determines whether the GUI node property is overridden.
 * @param key - The property key.
 * @param data - The completed instance data.
 * @param originalData - The completed main component data.
 * @returns True if the property is overridden, otherwise false.
 */
function isGUINodePropertyOverridden(key: keyof PluginGUINodeData, data: Partial<PluginGUINodeData>, originalData: Partial<PluginGUINodeData>): boolean {
  return !GUI_NODE_NON_OVERRIDABLE_PROPERTY_KEYS.includes(key) && JSON.stringify(data[key]) !== JSON.stringify(originalData[key]);
}

/**
 * Resolves the keys of the GUI node properties of the instance that differ from the main component's.
 * @param data - The instance GUI node data.
 * @param originalData - The main component GUI node data.
 * @returns The keys of the overridden properties.
 */
export function resolveGUINodeOverriddenKeys(data: Partial<PluginGUINodeData>, originalData: Partial<PluginGUINodeData>): (keyof PluginGUINodeData)[] {
  const completeData = completeGUINodeData(data);
  const completeOriginalData = completeGUINodeData(originalData);
  const keys = new Set([ ...Object.keys(completeData), ...Object.keys(completeOriginalData) ]) as Set<keyof PluginGUINodeData>;
  return [ ...keys ].filter(key => isGUINodePropertyOverridden(key, completeData, completeOriginalData));
}

/**
 * Determines whether the instance GUI node data overrides the main component's data.
 * @param data - The instance GUI node data.
 * @param originalData - The main component GUI node data.
 * @returns True if at least one property is overridden, otherwise false.
 */
export function hasGUINodeDataOverrides(data: Partial<PluginGUINodeData>, originalData: Partial<PluginGUINodeData>): boolean {
  return resolveGUINodeOverriddenKeys(data, originalData).length > 0;
}

/**
 * Takes the component-level settings (type, template, script, export once) of the instance from its main component.
 * @param data - The instance GUI node data.
 * @param originalData - The main component GUI node data.
 * @returns The instance data with the main component's component-level settings.
 */
export function applyComponentGUINodeSettings(data: PluginGUINodeData, originalData: Partial<PluginGUINodeData>): PluginGUINodeData {
  const completeOriginalData = completeGUINodeData(originalData);
  const componentEntries = GUI_NODE_COMPONENT_PROPERTY_KEYS.map(key => [ key, completeOriginalData[key] ]);
  const componentSettings: Partial<PluginGUINodeData> = Object.fromEntries(componentEntries);
  return { ...data, ...componentSettings };
}

/* Imperative shell */

/**
 * Determines whether the GUI node override plugin data can be changed. Sprite instances hold their own data and are never overridden.
 * @param layer - The Figma layer to check.
 * @returns True if the GUI node override plugin data can be changed, otherwise false.
 */
export async function canChangeGUINodeOverridesPluginData(layer: BaseNode): Promise<boolean> {
  return isFigmaComponentInstance(layer) && !await isLayerSprite(layer);
}

/**
 * Finds the GUI node data of the instance's main component.
 * @param instance - The component instance.
 * @returns The main component's GUI node data, or null if there is none.
 */
async function findMainComponentGUINodeData(instance: InstanceNode): Promise<WithNull<PluginGUINodeData>> {
  const mainComponent = await findMainFigmaComponent(instance);
  return mainComponent ? getPluginData(mainComponent, "defoldGUINode") : null;
}

/**
 * Removes the GUI node override plugin data of the layer from the document.
 * @param layer - The Figma layer to remove the override plugin data for.
 */
export function removeGUINodeOverridesPluginData(layer: BaseNode | RemovedNode) {
  const key = resolveGUINodeOverridesDataKey(layer.id);
  removePluginData(figma.root, key);
}

/**
 * Clears the GUI node data overrides of the instance, so that it inherits the main component's data again.
 * The document copy is removed first, so that a pending restore can't bring the overrides back.
 * @param instance - The component instance to clear the overrides for.
 */
export function clearGUINodeOverrides(instance: SceneNode) {
  removeGUINodeOverridesPluginData(instance);
  if (isFigmaComponentInstance(instance)) {
    removePluginData(instance, "defoldGUINode");
  }
}

/**
 * Synchronizes the GUI node overrides of the instance with its current data:
 * data equal to the main component's is cleared (the instance inherits again), otherwise it's mirrored to the document.
 * The data is read after the asynchronous checks, so that quick successive writes always leave the latest data mirrored.
 * Also used for newly created instances (e.g. duplicates), which carry their own data but no document copy.
 * @param layer - The Figma layer to synchronize the overrides for.
 */
export async function trySyncGUINodeOverrides(layer: BaseNode) {
  if (isFigmaComponentInstance(layer) && await canChangeGUINodeOverridesPluginData(layer)) {
    const originalData = await findMainComponentGUINodeData(layer);
    const ownData = getPluginData(layer, "defoldGUINode");
    const data = ownData && originalData ? tryApplyComponentGUINodeSettings(layer, ownData, originalData) : ownData;
    if (!data || (originalData && !hasGUINodeDataOverrides(data, originalData))) {
      clearGUINodeOverrides(layer);
    } else {
      figma.root.setPluginData(resolveGUINodeOverridesDataKey(layer.id), JSON.stringify(data));
    }
  }
}

/**
 * Makes the instance's component-level settings match its main component's, writing the instance data only when they differ.
 * The raw write does not trigger another synchronization.
 * @param instance - The component instance.
 * @param data - The instance GUI node data.
 * @param originalData - The main component GUI node data.
 * @returns The instance data with the main component's component-level settings.
 */
function tryApplyComponentGUINodeSettings(instance: InstanceNode, data: PluginGUINodeData, originalData: PluginGUINodeData): PluginGUINodeData {
  const appliedData = applyComponentGUINodeSettings(data, originalData);
  if (JSON.stringify(appliedData) !== JSON.stringify(data)) {
    instance.setPluginData("defoldGUINode", JSON.stringify(appliedData));
  }
  return appliedData;
}

/**
 * Brings the component-level settings of the component's instances that have their own settings in line with the component, after the component's settings changed.
 * Only instances with a document override copy are visited (the others inherit everything already).
 * @param component - The main component whose GUI node data changed.
 */
export async function syncComponentGUINodeSettingsToInstances(component: ComponentNode) {
  const keys = figma.root.getPluginDataKeys().filter(isGUINodeOverridesDataKey);
  for (const key of keys) {
    const id = parseLayerIDFromGUINodeOverridesDataKey(key);
    const layer = await figma.getNodeByIdAsync(id);
    if (layer && isFigmaComponentInstance(layer)) {
      const mainComponent = await findMainFigmaComponent(layer);
      if (mainComponent?.id === component.id) {
        await trySyncGUINodeOverrides(layer);
      }
    }
  }
}

/**
 * Restores the GUI node overrides of the instance from the document copy, if Figma reset them.
 * @param instance - The component instance to restore the overrides for.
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
 * Captures the raw GUI node data of the instance and its document copy, before the plugin temporarily changes the instance.
 * @param instance - The component instance to capture the data for.
 * @returns The captured snapshot.
 */
export async function captureGUINodeDataSnapshot(instance: InstanceNode): Promise<GUINodeDataSnapshot> {
  const instanceData = instance.getPluginData("defoldGUINode");
  const mainComponent = await findMainFigmaComponent(instance);
  const mainComponentData = mainComponent ? mainComponent.getPluginData("defoldGUINode") : "";
  const overridesData = figma.root.getPluginData(resolveGUINodeOverridesDataKey(instance.id));
  return {
    instanceData,
    isInherited: instanceData === mainComponentData,
    overridesData,
  };
}

/**
 * Restores the raw GUI node data of the instance and its document copy exactly as captured.
 * @param instance - The component instance to restore the data for.
 * @param snapshot - The captured snapshot.
 */
export function restoreGUINodeDataSnapshot(instance: InstanceNode, snapshot: GUINodeDataSnapshot) {
  const { instanceData, isInherited, overridesData } = snapshot;
  instance.setPluginData("defoldGUINode", isInherited ? "" : instanceData);
  figma.root.setPluginData(resolveGUINodeOverridesDataKey(instance.id), overridesData);
}

/**
 * Purges GUI node override plugin data of instances that no longer exist from the document.
 */
export async function purgeUnusedGUIOverridesPluginData() {
  const keys = figma.root.getPluginDataKeys().filter(isGUINodeOverridesDataKey);
  await Promise.all(keys.map(tryPurgeUnusedGUINodeOverridesPluginData));
}

/**
 * Attempts to purge unused GUI node override plugin data.
 * @param key - The override plugin data key.
 */
async function tryPurgeUnusedGUINodeOverridesPluginData(key: PluginGUINodeDataOverrideKey) {
  const id = parseLayerIDFromGUINodeOverridesDataKey(key);
  const layer = await figma.getNodeByIdAsync(id);
  if (shouldPurgeGUINodeOverridesPluginData(layer)) {
    removePluginData(figma.root, key);
  }
}

/**
 * Determines whether the GUI node override plugin data should be purged: the instance is gone, or the layer is no longer an instance.
 * @param layer - The Figma layer the override data belongs to.
 * @returns True if the GUI node overrides plugin data should be purged, otherwise false.
 */
function shouldPurgeGUINodeOverridesPluginData(layer: WithNull<BaseNode>) {
  return !layer || (isFigmaSceneNode(layer) && isFigmaRemoved(layer)) || !isFigmaComponentInstance(layer);
}

/**
 * Determines whether the instance holds its own GUI settings (an override mirrored to the document) instead of inheriting its main component's.
 * @param instance - The component instance.
 * @returns True if the instance has its own settings, otherwise false.
 */
export function hasOwnGUINodeSettings(instance: InstanceNode): boolean {
  const overridesKey = resolveGUINodeOverridesDataKey(instance.id);
  return !!figma.root.getPluginData(overridesKey);
}
