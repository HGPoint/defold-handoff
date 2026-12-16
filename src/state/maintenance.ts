/**
 * UI store for the Maintenance Mode scan report.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Latest page scan report, or null.
 */
const maintenanceReportState: Writable<WithNull<MaintenanceReportUIData>> = writable(null);

export default maintenanceReportState;
