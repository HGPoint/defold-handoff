/**
 * UI store for the extracted sprite image.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Selected sprite image, or null.
 */
const imageState: Writable<WithNull<Uint8Array>> = writable();

export default imageState;