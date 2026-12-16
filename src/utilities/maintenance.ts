/**
 * Pure helpers for Maintenance Mode: labels, values and scan findings.
 * @packageDocumentation
 */

/**
 * Readable labels by plugin data key.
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

/**
 * Document key prefix of mirrored overrides.
 */
const OVERRIDE_KEY_PREFIX = "defoldGUINodeOverride-";

/**
 * Resolves a readable name for a plugin data key.
 * @param key - Plugin data key.
 * @returns Readable name, or the key itself for unknown data.
 */
export function resolvePluginDataLabel(key: string): string {
  const isOverrideCopy = key.startsWith(OVERRIDE_KEY_PREFIX);
  return isOverrideCopy ? "Instance override copy" : PLUGIN_DATA_LABELS[key] ?? key;
}

/**
 * Checks whether the plugin data key is one the current plugin version uses.
 * @param key - Plugin data key.
 * @returns Whether the key is known.
 */
export function isKnownPluginDataKey(key: string): boolean {
  return key in PLUGIN_DATA_LABELS || key.startsWith(OVERRIDE_KEY_PREFIX);
}

/**
 * Formats a stored value for reading; JSON is pretty-printed.
 * @param value - Stored value.
 * @returns Readable value.
 */
export function formatPluginDataValue(value: string): string {
  let formattedValue: string;
  try {
    const parsedValue = JSON.parse(value);
    formattedValue = JSON.stringify(parsedValue, null, 2);
  } catch {
    formattedValue = value;
  }
  return formattedValue;
}

/**
 * Turns a setting key into a readable name ("size_mode" to "size mode").
 * @param key - Setting key.
 * @returns Readable name.
 */
export function formatSettingName(key: string): string {
  return key.replace(/_/g, " ");
}

/**
 * Explains why a plugin data key on a layer is a leftover, if it is one.
 * @param record - Scanned layer.
 * @param key - Plugin data key.
 * @returns Reason, or null when the data is in use.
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
 * @param record - Scanned layer.
 * @param detail - What the item is about.
 * @returns Report item.
 */
function createItem(record: MaintenanceNodeRecord, detail: string): MaintenanceItemUIData {
  const { id, name, pageName } = record;
  return { id, name, pageName, detail };
}

/**
 * Finds the leftover plugin data of a scanned layer.
 * @param record - Scanned layer.
 * @returns Leftovers, one per key.
 */
export function findLeftovers(record: MaintenanceNodeRecord): MaintenanceLeftoverUIData[] {
  return record.keys.reduce<MaintenanceLeftoverUIData[]>((leftovers, key) => {
    const reason = resolveLeftoverReason(record, key);
    return reason ? [ ...leftovers, { ...createItem(record, reason), key } ] : leftovers;
  }, []);
}

/**
 * Checks whether the layer has both GUI node and game object settings.
 * @param record - Scanned layer.
 * @returns Whether both are present.
 */
export function hasBothNodeData(record: Pick<MaintenanceNodeRecord, "keys">): boolean {
  return record.keys.includes("defoldGUINode") && record.keys.includes("defoldGameObject");
}

/**
 * Checks whether the layer is an atlas that no sprite instance in the file uses.
 * @param record - Scanned layer.
 * @returns Whether the atlas is unused.
 */
export function isUnusedAtlas(record: MaintenanceNodeRecord): boolean {
  return record.keys.includes("defoldAtlas") && record.isComponentSet && record.atlasInstanceCount === 0;
}

/**
 * Builds the Maintenance Mode report from a scan of a page.
 * @param pageName - Name of the scanned page.
 * @param records - Scanned layers with plugin data.
 * @param orphanOverrideCount - Number of override copies whose instance is gone.
 * @param overriddenInstances - Instances with their own GUI settings.
 * @returns Report.
 */
export function buildMaintenanceReport(pageName: string, records: MaintenanceNodeRecord[], orphanOverrideCount: number, overriddenInstances: MaintenanceItemUIData[]): MaintenanceReportUIData {
  const leftovers = records.flatMap(findLeftovers);
  const bothNodeData = records.filter(hasBothNodeData).map(record => createItem(record, "GUI node and game object settings"));
  const unusedAtlases = records.filter(isUnusedAtlas).map(record => createItem(record, "No sprite instances in the file"));
  return { pageName, scannedCount: records.length, leftovers, orphanOverrideCount, bothNodeData, unusedAtlases, overriddenInstances };
}
