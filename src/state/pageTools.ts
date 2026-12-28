/**
 * UI store for the pinnable tools on the current page.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Tools on the current page, by id.
 */
const pageToolsState: Writable<PageToolsData> = writable({});

export default pageToolsState;
