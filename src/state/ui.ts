/**
 * UI store for UI state.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * UI state: mode, panel collapse flags and export options.
 */
const uiState: Writable<UIData> = writable();

export default uiState;