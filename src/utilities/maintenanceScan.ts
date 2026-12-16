/**
 * Maintenance Mode shell: inspects the selected layers' plugin data, scans the file for leftovers and issues, and removes data on request.
 * @packageDocumentation
 */

import config from "config/config.json";
import { updateGUINode } from "handoff/gui";
import { findLayerPage, findMainFigmaComponent, isFigmaComponentInstance, isFigmaComponentSet, isFigmaSceneNode, isFigmaSection, isLayerAtlas, isLayerNode, resolveFigmaNodeId } from "utilities/figma";
import { getGUINodePluginData } from "utilities/gui";
import { clearGUINodeOverrides, isGUINodeOverridesDataKey, parseLayerIDFromGUINodeOverridesDataKey, purgeUnusedGUIOverridesPluginData, resolveGUINodeOverriddenKeys, trySyncGUINodeOverrides } from "utilities/guiOverrides";
import { buildMaintenanceReport, findLeftovers, formatPluginDataValue, formatSettingName, hasBothNodeData, resolvePluginDataLabel } from "utilities/maintenance";
import { isSlice9PlaceholderLayer } from "utilities/slice9";
import { formatOverrideValue } from "utilities/ui";

const NODE_DATA_KEYS = { gui: "defoldGUINode", gameObject: "defoldGameObject" } as const;

/* Inspecting the selection */

/**
 * Collects the plugin data keys of the layer, including those an instance inherits from its main component.
 * @param layer - The layer.
 * @param mainComponent - The instance's main component, if any.
 * @returns The keys that have a value on the layer.
 */
function collectPluginDataKeys(layer: SceneNode, mainComponent: WithNull<ComponentNode>): string[] {
  const ownKeys = layer.getPluginDataKeys();
  const mainKeys = mainComponent ? mainComponent.getPluginDataKeys() : [];
  const keys = [ ...new Set([ ...ownKeys, ...mainKeys ]) ];
  return keys.filter(key => !!layer.getPluginData(key));
}

/**
 * Describes one plugin data entry of the layer.
 * @param layer - The layer.
 * @param mainComponent - The instance's main component, if any.
 * @param key - The plugin data key.
 * @returns The entry, marked as inherited when the instance only follows its main component.
 */
function inspectPluginDataEntry(layer: SceneNode, mainComponent: WithNull<ComponentNode>, key: string): PluginDataEntryUIData {
  const rawValue = layer.getPluginData(key);
  const mainValue = mainComponent ? mainComponent.getPluginData(key) : "";
  const inherited = !!mainComponent && rawValue === mainValue;
  const label = resolvePluginDataLabel(key);
  const value = formatPluginDataValue(rawValue);
  return { key, label, value, inherited };
}

/**
 * Lists the GUI settings the instance overrides, with its own and its main component's values.
 * @param layer - The instance.
 * @param mainComponent - Its main component.
 * @returns The overridden settings.
 */
function inspectOverrides(layer: InstanceNode, mainComponent: ComponentNode): OverrideEntryUIData[] {
  const data = layer.getPluginData(NODE_DATA_KEYS.gui);
  const mainData = mainComponent.getPluginData(NODE_DATA_KEYS.gui);
  let overrides: OverrideEntryUIData[] = [];
  if (data && mainData) {
    const defaults = { ...config.guiNodeDefaultValues, ...config.guiNodeDefaultSpecialValues };
    const instanceData: Partial<PluginGUINodeData> = { ...defaults, ...JSON.parse(data) };
    const originalData: Partial<PluginGUINodeData> = { ...defaults, ...JSON.parse(mainData) };
    const keys = resolveGUINodeOverriddenKeys(instanceData, originalData);
    overrides = keys.map(key => ({
      key,
      label: formatSettingName(key),
      value: formatOverrideValue(instanceData[key] ?? null),
      mainValue: formatOverrideValue(originalData[key] ?? null),
    }));
  }
  return overrides;
}

/**
 * Inspects the first selected layer for Maintenance Mode.
 * @param selection - The selected layers.
 * @returns The inspection, or null when nothing is selected.
 */
export async function inspectSelectedLayers(selection: readonly SceneNode[]): Promise<WithNull<LayerInspectionUIData>> {
  const [ layer ] = selection;
  let inspection: WithNull<LayerInspectionUIData> = null;
  if (layer) {
    const isInstance = isFigmaComponentInstance(layer);
    const mainComponent = isInstance ? await findMainFigmaComponent(layer) : null;
    const keys = collectPluginDataKeys(layer, mainComponent);
    const entries = keys.map(key => inspectPluginDataEntry(layer, mainComponent, key));
    const overrides = isInstance && mainComponent ? inspectOverrides(layer, mainComponent) : [];
    const { name, type } = layer;
    const id = resolveFigmaNodeId(layer);
    inspection = { id, name, type, selectedCount: selection.length, isInstance, entries, overrides, hasBothNodeData: hasBothNodeData({ keys }) };
  }
  return inspection;
}

/* Changing data */

/**
 * Removes one kind of plugin data from the layer. GUI settings of an instance are removed with their document copy, so the instance follows its main component again.
 * @param layer - The layer.
 * @param key - The plugin data key.
 */
export async function removeLayerPluginData(layer: SceneNode, key: string) {
  if (key === NODE_DATA_KEYS.gui && isFigmaComponentInstance(layer)) {
    await clearGUINodeOverrides(layer);
  } else {
    layer.setPluginData(key, "");
  }
}

/**
 * Resets one overridden GUI setting of the instance to its main component's value.
 * @param instance - The instance.
 * @param key - The setting key.
 */
export async function resetGUINodeOverride(instance: InstanceNode, key: keyof PluginGUINodeData) {
  const mainComponent = await findMainFigmaComponent(instance);
  if (mainComponent && isLayerNode(instance)) {
    const data = getGUINodePluginData(instance);
    const mainData = getGUINodePluginData(mainComponent);
    const update = { ...data, [key]: mainData[key] };
    await updateGUINode(instance, update);
  }
}

/**
 * Keeps either the GUI node or the game object settings of the layer and removes the other.
 * @param layer - The layer.
 * @param keep - Which settings to keep.
 */
export async function keepNodeData(layer: SceneNode, keep: "gui" | "gameObject") {
  const removedKey = keep === "gui" ? NODE_DATA_KEYS.gameObject : NODE_DATA_KEYS.gui;
  await removeLayerPluginData(layer, removedKey);
}

/* Scanning the file */

/**
 * Resolves the name of the page the layer is on.
 * @param layer - The layer.
 * @returns The page name.
 */
function resolvePageName(layer: BaseNode): string {
  const page = findLayerPage(layer);
  return page ? page.name : "";
}

/**
 * Counts the instances of the atlas's sprites across the file.
 * @param atlas - The atlas.
 * @returns The number of sprite instances.
 */
async function countAtlasInstances(atlas: ComponentSetNode): Promise<number> {
  let count = 0;
  for (const sprite of atlas.children) {
    if (sprite.type === "COMPONENT") {
      const instances = await sprite.getInstancesAsync();
      count += instances.length;
    }
  }
  return count;
}

/**
 * Records what Maintenance Mode needs to know about a layer with plugin data.
 * @param layer - The layer.
 * @returns The scan record.
 */
async function recordLayer(layer: SceneNode): Promise<MaintenanceNodeRecord> {
  const { name, parent } = layer;
  const id = resolveFigmaNodeId(layer);
  const keys = layer.getPluginDataKeys().filter(key => !!layer.getPluginData(key));
  const isComponentSet = isFigmaComponentSet(layer);
  const isAtlas = isComponentSet && isLayerAtlas(layer);
  const atlasInstanceCount = isAtlas ? await countAtlasInstances(layer) : 0;
  return {
    id,
    name,
    pageName: resolvePageName(layer),
    keys,
    isComponentSet,
    isAtlasSpriteComponent: layer.type === "COMPONENT" && !!parent && isLayerAtlas(parent),
    isInSlice9Placeholder: !!parent && isSlice9PlaceholderLayer(parent),
    isSection: isFigmaSection(layer),
    atlasInstanceCount,
  };
}

/**
 * Finds every layer on the current page that holds this plugin's data. Scans are limited to one page, as scanning a whole real-world file takes too long.
 * @returns The layers with plugin data.
 */
function findLayersWithPluginData(): SceneNode[] {
  return figma.currentPage.findAllWithCriteria({ pluginData: {} });
}

/**
 * Looks at the document's instance override copies: counts the orphaned ones (their instance is gone, on any page)
 * and lists the instances on the current page that have overrides.
 * @returns The number of orphaned copies and the overridden instances.
 */
async function inspectOverrideCopies(): Promise<{ orphanCount: number, instances: MaintenanceItemUIData[] }> {
  const keys = figma.root.getPluginDataKeys().filter(isGUINodeOverridesDataKey);
  let orphanCount = 0;
  const instances: MaintenanceItemUIData[] = [];
  for (const key of keys) {
    const id = parseLayerIDFromGUINodeOverridesDataKey(key);
    const layer = await figma.getNodeByIdAsync(id);
    const isInstance = !!layer && isFigmaSceneNode(layer) && isFigmaComponentInstance(layer);
    if (!isInstance) {
      orphanCount += 1;
    } else if (findLayerPage(layer) === figma.currentPage) {
      instances.push({ id, name: layer.name, pageName: resolvePageName(layer), detail: "Has its own GUI settings" });
    }
  }
  return { orphanCount, instances };
}

/**
 * Scans the current page for Maintenance Mode.
 * @returns The report.
 */
export async function scanCurrentPage(): Promise<MaintenanceReportUIData> {
  const layers = findLayersWithPluginData();
  const records: MaintenanceNodeRecord[] = [];
  for (const layer of layers) {
    const record = await recordLayer(layer);
    records.push(record);
  }
  const overrideCopies = await inspectOverrideCopies();
  return buildMaintenanceReport(figma.currentPage.name, records, overrideCopies.orphanCount, overrideCopies.instances);
}

/**
 * Re-synchronizes the overrides of the listed instances, so stale component-level settings (template, script, export once) follow the main component
 * and instances that no longer differ inherit again.
 * @param instances - The instances with overrides on the current page.
 */
async function syncPageInstanceOverrides(instances: MaintenanceItemUIData[]) {
  for (const { id } of instances) {
    const layer = await figma.getNodeByIdAsync(id);
    if (layer) {
      await trySyncGUINodeOverrides(layer);
    }
  }
}

/**
 * Removes every leftover on the current page, and orphaned override copies. One undo step.
 * @returns The number of removed entries.
 */
export async function cleanUpLeftovers(): Promise<number> {
  const layers = findLayersWithPluginData();
  let removedCount = 0;
  figma.commitUndo();
  for (const layer of layers) {
    const record = await recordLayer(layer);
    const leftovers = findLeftovers(record);
    leftovers.forEach(({ key }) => { layer.setPluginData(key, ""); });
    removedCount += leftovers.length;
  }
  const overrideCopies = await inspectOverrideCopies();
  await purgeUnusedGUIOverridesPluginData();
  await syncPageInstanceOverrides(overrideCopies.instances);
  figma.commitUndo();
  return removedCount + overrideCopies.orphanCount;
}

/**
 * Keeps one kind of node settings on every layer of the current page that has both. One undo step.
 * @param keep - Which settings to keep.
 * @returns The number of changed layers.
 */
export async function keepNodeDataEverywhere(keep: "gui" | "gameObject"): Promise<number> {
  const layers = findLayersWithPluginData();
  const layersWithBoth = layers.filter(layer => !!layer.getPluginData(NODE_DATA_KEYS.gui) && !!layer.getPluginData(NODE_DATA_KEYS.gameObject));
  figma.commitUndo();
  await Promise.all(layersWithBoth.map(layer => keepNodeData(layer, keep)));
  figma.commitUndo();
  return layersWithBoth.length;
}
