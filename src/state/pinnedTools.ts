/**
 * UI store for pinned tools.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Pinned tools, by UI mode.
 */
const pinnedToolsState: Writable<PinnedToolsData> = writable({});

export default pinnedToolsState;
