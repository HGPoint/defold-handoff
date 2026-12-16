/**
 * UI store for the slice 9 trim source image.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Trim source, or null.
 */
const slice9TrimSourceState: Writable<WithNull<Slice9TrimSourceData>> = writable(null);

export default slice9TrimSourceState;
