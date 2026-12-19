/**
 * UI store for the jobs running in the plugin.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Jobs the plugin reported as running.
 */
const pluginJobsState: Writable<JobData[]> = writable([]);

export default pluginJobsState;
