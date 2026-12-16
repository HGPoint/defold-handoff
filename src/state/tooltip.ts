/**
 * UI store for the active tooltip.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Shown tooltip, or null.
 */
const tooltipState: Writable<WithNull<TooltipData>> = writable(null);

export default tooltipState;
