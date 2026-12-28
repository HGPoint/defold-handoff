/**
 * UI store for the last saved UI preferences.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Preferences as last loaded or saved, or null until they are loaded.
 */
const savedPreferencesState: Writable<WithNull<UIPreferencesData>> = writable(null);

export default savedPreferencesState;
