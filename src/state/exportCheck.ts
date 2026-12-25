/**
 * UI store for the export check report.
 * @packageDocumentation
 */

import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

/**
 * Latest export check report, or null when none is shown.
 */
const exportCheckReportState: Writable<WithNull<ExportCheckReportUIData>> = writable(null);

export default exportCheckReportState;
