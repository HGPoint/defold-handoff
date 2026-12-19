/**
 * Maintenance Mode actions: inspects plugin data, scans for leftovers and removes data.
 * @packageDocumentation
 */

import config from "config/config.json";
import { findLayerPage, findMainFigmaComponent, isFigmaComponentInstance, isFigmaComponentSet, isFigmaSceneNode, isFigmaSection, isLayerAtlas, isLayerNode, resolveFigmaNodeId } from "utilities/figma";
import { getGUINodePluginData, GUI_UPDATE_PIPELINE } from "utilities/gui";
import { clearGUINodeOverrides, isGUINodeOverridesDataKey, parseLayerIDFromGUINodeOverridesDataKey, purgeUnusedGUIOverridesPluginData, resolveGUINodeOverriddenKeys, trySyncGUINodeOverrides } from "utilities/guiOverrides";
import { ignoreJobProgress } from "utilities/jobs";
import { buildMaintenanceReport, findLeftovers, formatPluginDataValue, formatSettingName, hasBothNodeData, resolvePluginDataLabel } from "utilities/maintenance";
import { isSlice9PlaceholderLayer } from "utilities/slice9";
import { formatOverrideValue } from "utilities/overrideValue";
import { runUpdatePipeline } from "utilities/updatePipeline";

/**
 * Plugin data keys by node data kind.
 */
const NODE_DATA_KEYS = { gui: "defoldGUINode", gameObject: "defoldGameObject" } as const;

/**
 * Page scan and cleanup stages, as shown in the job progress.
 */
const MAINTENANCE_SCAN_STEPS = {
  layers: "Scanning layers",
  leftovers: "Removing leftovers",
  overrides: "Checking instance overrides",
};

/* Inspecting the selection */

/**
 * Collects a layer's plugin data keys, inherited ones included.
 * @param layer - Layer.
 * @param mainComponent - Instance's main component, if any.
 * @returns Keys with values.
 */
function collectPluginDataKeys(layer: SceneNode, mainComponent: WithNull<ComponentNode>): string[] {
  const ownKeys = layer.getPluginDataKeys();
  const mainKeys = mainComponent ? mainComponent.getPluginDataKeys() : [];
  const keys = [ ...new Set([ ...ownKeys, ...mainKeys ]) ];
  return keys.filter(key => !!layer.getPluginData(key));
}

/**
 * Describes a plugin data entry.
 * @param layer - Layer.
 * @param mainComponent - Instance's main component, if any.
 * @param key - Plugin data key.
 * @returns Entry, marked inherited if the instance follows its main component.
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
 * Lists an instance's overridden GUI settings with both values.
 * @param layer - Instance.
 * @param mainComponent - Its main component.
 * @returns Overridden settings.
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
 * @param selection - Selected layers.
 * @returns Inspection, or null when nothing is selected.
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
 * Removes one kind of plugin data from the layer.
 * @param layer - Layer.
 * @param key - Plugin data key.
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
 * @param instance - Instance.
 * @param key - Setting key.
 */
export async function resetGUINodeOverride(instance: InstanceNode, key: keyof PluginGUINodeData) {
  const mainComponent = await findMainFigmaComponent(instance);
  if (mainComponent && isLayerNode(instance)) {
    const data = getGUINodePluginData(instance);
    const mainData = getGUINodePluginData(mainComponent);
    const update = { ...data, [key]: mainData[key] };
    await runUpdatePipeline(GUI_UPDATE_PIPELINE, instance, update);
  }
}

/**
 * Keeps a layer's GUI or game object settings and removes the other.
 * @param layer - Layer.
 * @param keep - Which settings to keep.
 */
export async function keepNodeData(layer: SceneNode, keep: "gui" | "gameObject") {
  const removedKey = keep === "gui" ? NODE_DATA_KEYS.gameObject : NODE_DATA_KEYS.gui;
  await removeLayerPluginData(layer, removedKey);
}

/* Scanning the file */

/**
 * Resolves the name of the page the layer is on.
 * @param layer - Layer.
 * @returns Page name.
 */
function resolvePageName(layer: BaseNode): string {
  const page = findLayerPage(layer);
  return page ? page.name : "";
}

/**
 * Counts the instances of the atlas's sprites across the file.
 * @param atlas - Atlas.
 * @returns Number of sprite instances.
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
 * @param layer - Layer.
 * @returns Scan record.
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
 * Finds every layer on the current page that holds this plugin's data.
 * @returns Layers with plugin data.
 */
function findLayersWithPluginData(): SceneNode[] {
  return figma.currentPage.findAllWithCriteria({ pluginData: {} });
}

/**
 * Counts orphaned override copies and lists instances with overrides on the page.
 * @returns Orphan count and instances.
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
 * @param reportProgress - Job progress reporter.
 * @returns Report.
 */
export async function scanCurrentPage(reportProgress: JobProgressReporter = ignoreJobProgress): Promise<MaintenanceReportUIData> {
  const layers = findLayersWithPluginData();
  const total = layers.length;
  const records: MaintenanceNodeRecord[] = [];
  for (const [ index, layer ] of layers.entries()) {
    const record = await recordLayer(layer);
    records.push(record);
    await reportProgress({ completed: index + 1, total, step: MAINTENANCE_SCAN_STEPS.layers });
  }
  await reportProgress({ completed: total, total, step: MAINTENANCE_SCAN_STEPS.overrides });
  const overrideCopies = await inspectOverrideCopies();
  return buildMaintenanceReport(figma.currentPage.name, records, overrideCopies.orphanCount, overrideCopies.instances);
}

/**
 * Re-syncs the overrides of instances with their main components.
 * @param instances - Instances with overrides.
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
 * Removes every leftover on the current page, and orphaned override copies.
 * @param reportProgress - Job progress reporter.
 * @returns Number of removed entries.
 */
export async function cleanUpLeftovers(reportProgress: JobProgressReporter = ignoreJobProgress): Promise<number> {
  const layers = findLayersWithPluginData();
  const total = layers.length;
  let removedCount = 0;
  figma.commitUndo();
  for (const [ index, layer ] of layers.entries()) {
    const record = await recordLayer(layer);
    const leftovers = findLeftovers(record);
    leftovers.forEach(({ key }) => { layer.setPluginData(key, ""); });
    removedCount += leftovers.length;
    await reportProgress({ completed: index + 1, total, step: MAINTENANCE_SCAN_STEPS.leftovers });
  }
  await reportProgress({ completed: total, total, step: MAINTENANCE_SCAN_STEPS.overrides });
  const overrideCopies = await inspectOverrideCopies();
  await purgeUnusedGUIOverridesPluginData();
  await syncPageInstanceOverrides(overrideCopies.instances);
  figma.commitUndo();
  return removedCount + overrideCopies.orphanCount;
}

/**
 * Keeps one kind of node settings on every layer of the current page that has both.
 * @param keep - Which settings to keep.
 * @returns Number of changed layers.
 */
export async function keepNodeDataEverywhere(keep: "gui" | "gameObject"): Promise<number> {
  const layers = findLayersWithPluginData();
  const layersWithBoth = layers.filter(layer => !!layer.getPluginData(NODE_DATA_KEYS.gui) && !!layer.getPluginData(NODE_DATA_KEYS.gameObject));
  figma.commitUndo();
  await Promise.all(layersWithBoth.map(layer => keepNodeData(layer, keep)));
  figma.commitUndo();
  return layersWithBoth.length;
}
