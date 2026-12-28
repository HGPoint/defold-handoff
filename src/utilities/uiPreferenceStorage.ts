/**
 * Storage of UI preferences in Figma's client storage (plugin side).
 * @packageDocumentation
 */

import { UI_PREFERENCES_STORAGE_KEY } from "config/constants";
import { parseUIPreferences } from "utilities/uiPreferences";

/**
 * Loads the UI preferences; a storage failure gives the defaults, so the plugin still starts.
 * @returns UI preferences.
 */
export async function loadUIPreferences(): Promise<UIPreferencesData> {
  let storedPreferences: unknown = null;
  try {
    storedPreferences = await figma.clientStorage.getAsync(UI_PREFERENCES_STORAGE_KEY);
  } catch (error) {
    console.error(error);
  }
  return parseUIPreferences(storedPreferences);
}

/**
 * Saves the UI preferences.
 * @param preferences - UI preferences.
 */
export async function saveUIPreferences(preferences: UIPreferencesData): Promise<void> {
  await figma.clientStorage.setAsync(UI_PREFERENCES_STORAGE_KEY, preferences);
}
