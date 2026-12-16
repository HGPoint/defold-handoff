/**
 * UI store for the current Figma selection.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Selection data received from the plugin.
 */
const selectionState: Writable<SelectionUIData> = writable();

export default selectionState;