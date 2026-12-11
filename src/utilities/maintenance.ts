/**
 * Pure helpers for Maintenance Mode: describing plugin data, and finding leftovers and other issues in a scan of the file.
 * @packageDocumentation
 */

const PLUGIN_DATA_LABELS: Record<string, string> = {
  defoldProject: "Project settings",
  defoldSection: "Section settings",
  defoldGUINode: "GUI node settings",
  defoldGameObject: "Game object settings",
  defoldAtlas: "Atlas settings",
  defoldSprite: "Sprite settings",
  defoldSlice9: "Slice 9 helper flag",
  defoldTemplateExport: "Template export record",
  defoldSlice9Trim: "Slice 9 trim borders",
};

const OVERRIDE_KEY_PREFIX = "defoldGUINodeOverride-";

/**
 * Resolves a readable name for a plugin data key.
 * @param key - The plugin data key.
 * @returns The readable name, or the key itself for unknown data.
 */
export function resolvePluginDataLabel(key: string): string {
  const isOverrideCopy = key.startsWith(OVERRIDE_KEY_PREFIX);
  return isOverrideCopy ? "Instance override copy" : PLUGIN_DATA_LABELS[key] ?? key;
}

/**
 * Determines whether the plugin data key is one the current plugin version uses.
 * @param key - The plugin data key.
 * @returns True if the key is known, otherwise false.
 */
export function isKnownPluginDataKey(key: string): boolean {
  return key in PLUGIN_DATA_LABELS || key.startsWith(OVERRIDE_KEY_PREFIX);
}

/**
 * Formats a stored plugin data value for reading: JSON is pretty-printed, anything else is shown as it is.
 * @param value - The stored value.
 * @returns The readable value.
 */
export function formatPluginDataValue(value: string): string {
  let formattedValue = value;
  try {
    const parsedValue = JSON.parse(value);
    formattedValue = JSON.stringify(parsedValue, null, 2);
  } catch {
    formattedValue = value;
  }
  return formattedValue;
}

/**
 * Turns a setting key into a readable name, e.g. "size_mode" into "size mode".
 * @param key - The setting key.
 * @returns The readable name.
 */
export function formatSettingName(key: string): string {
  return key.replace(/_/g, " ");
}

/**
 * Explains why a plugin data key on a layer is a leftover, if it is one.
 * @param record - The scanned layer.
 * @param key - The plugin data key.
 * @returns The reason, or null when the data is in use.
 */
export function resolveLeftoverReason(record: MaintenanceNodeRecord, key: string): WithNull<string> {
  let reason: WithNull<string> = null;
  if (!isKnownPluginDataKey(key)) {
    reason = "Data from an older plugin version";
  } else if (key === "defoldSprite" && !record.isAtlasSpriteComponent) {
    reason = "Sprite settings on a layer that is no longer an atlas sprite";
  } else if (key === "defoldSlice9" && !record.isInSlice9Placeholder) {
    reason = "Slice 9 flag on a layer outside a Slice 9 helper";
  } else if (key === "defoldAtlas" && !record.isComponentSet) {
    reason = "Atlas settings on a layer that is not a component set";
  } else if (key === "defoldSection" && !record.isSection) {
    reason = "Section settings on a layer that is not a section";
  } else if (key === "defoldProject") {
    reason = "Project settings on a layer instead of the file";
  }
  return reason;
}

/**
 * Creates a report item for a scanned layer.
 * @param record - The scanned layer.
 * @param detail - What the item is about.
 * @returns The report item.
 */
function createItem(record: MaintenanceNodeRecord, detail: string): MaintenanceItemUIData {
  const { id, name, pageName } = record;
  return { id, name, pageName, detail };
}

/**
 * Finds the leftover plugin data of a scanned layer.
 * @param record - The scanned layer.
 * @returns The leftovers, one per key.
 */
export function findLeftovers(record: MaintenanceNodeRecord): MaintenanceLeftoverUIData[] {
  return record.keys.reduce<MaintenanceLeftoverUIData[]>((leftovers, key) => {
    const reason = resolveLeftoverReason(record, key);
    return reason ? [ ...leftovers, { ...createItem(record, reason), key } ] : leftovers;
  }, []);
}

/**
 * Determines whether the layer has both GUI node and game object settings.
 * @param record - The scanned layer.
 * @returns True if both are present, otherwise false.
 */
export function hasBothNodeData(record: Pick<MaintenanceNodeRecord, "keys">): boolean {
  return record.keys.includes("defoldGUINode") && record.keys.includes("defoldGameObject");
}

/**
 * Determines whether the layer is an atlas that no sprite instance in the file uses.
 * @param record - The scanned layer.
 * @returns True if the atlas is unused, otherwise false.
 */
export function isUnusedAtlas(record: MaintenanceNodeRecord): boolean {
  return record.keys.includes("defoldAtlas") && record.isComponentSet && record.atlasInstanceCount === 0;
}

/**
 * Builds the Maintenance Mode report from a scan of a page.
 * @param pageName - The name of the scanned page.
 * @param records - The scanned layers with plugin data.
 * @param orphanOverrideCount - The number of override copies whose instance is gone.
 * @param overriddenInstances - The instances with their own GUI settings.
 * @returns The report.
 */
export function buildMaintenanceReport(pageName: string, records: MaintenanceNodeRecord[], orphanOverrideCount: number, overriddenInstances: MaintenanceItemUIData[]): MaintenanceReportUIData {
  const leftovers = records.flatMap(findLeftovers);
  const bothNodeData = records.filter(hasBothNodeData).map(record => createItem(record, "GUI node and game object settings"));
  const unusedAtlases = records.filter(isUnusedAtlas).map(record => createItem(record, "No sprite instances in the file"));
  return { pageName, scannedCount: records.length, leftovers, orphanOverrideCount, bothNodeData, unusedAtlases, overriddenInstances };
}
