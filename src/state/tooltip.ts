import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

const tooltipState: Writable<WithNull<TooltipData>> = writable(null);

export default tooltipState;
