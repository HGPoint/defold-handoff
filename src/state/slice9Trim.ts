import type { Writable } from "svelte/store";
import { writable } from "svelte/store";

const slice9TrimSourceState: Writable<WithNull<Slice9TrimSourceData>> = writable(null);

export default slice9TrimSourceState;
