/**
 * UI store for the panel height.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import config from "config/config.json";
import { writable } from "svelte/store";

/**
 * Height the user chose for the expanded panel.
 */
const panelHeightState: Writable<number> = writable(config.uiSize.expanded.height);

export default panelHeightState;
