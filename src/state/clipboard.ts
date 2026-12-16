/**
 * UI store for text waiting to be copied to the clipboard.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Text to copy, or null.
 */
const clipboardState: Writable<WithNull<string>> = writable();

export default clipboardState;