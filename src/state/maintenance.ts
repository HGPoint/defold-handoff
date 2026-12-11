import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

const maintenanceReportState: Writable<WithNull<MaintenanceReportUIData>> = writable(null);

export default maintenanceReportState;
