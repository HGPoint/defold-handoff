/**
 * UI store for the jobs running in the UI, such as packing downloads.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Jobs the UI runs itself.
 */
const uiJobsState: Writable<JobData[]> = writable([]);

export default uiJobsState;
