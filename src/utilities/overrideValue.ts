/**
 * Display and copy helpers for GUI override values, shared by the plugin and the UI.
 * @packageDocumentation
 */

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
