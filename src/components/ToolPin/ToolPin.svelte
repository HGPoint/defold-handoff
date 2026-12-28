<!--
  @component
  Pin toggle of a tool. Also makes the tool known to the pinned bar while it is on the page.
  - `id` - Tool id.
  - `label` - Tool label.
  - `kind` - What the pinned tool does.
  - `onRun` - Called when the pinned tool is clicked.
  - `disabled` - Whether the tool is disabled.
-->

<script lang="ts">
  import { PINNED_TOOLS_LIMIT } from "config/constants";
  import pageToolsState from "state/pageTools";
  import pinnedToolsState from "state/pinnedTools";
  import uiState from "state/ui";
  import { onDestroy } from "svelte";
  import { isPinLimitReached, isToolPinned, registerPageTool, resolveModePins, toggleModeToolPin, unregisterPageTool } from "utilities/tools";
  import { generateRandomId } from "utilities/ui";

  export let id: ToolId;
  export let label: string;
  export let kind: ToolKind;
  export let onRun: () => void;
  export let disabled = false;

  const ownerId = generateRandomId();

  function registerTool(tool: PageToolData) {
    pageToolsState.update(tools => registerPageTool(tools, tool));
  }

  function resolveTitle(isToolPinnedNow: boolean, isLimitReached: boolean) {
    if (isToolPinnedNow) {
      return "Unpin";
    }
    return isLimitReached ? `Up to ${PINNED_TOOLS_LIMIT} tools can be pinned` : "Pin to Top";
  }

  function onPinClick() {
    const pin: PinnedToolData = { id, label, kind };
    pinnedToolsState.update(pinnedTools => toggleModeToolPin(pinnedTools, $uiState.mode, pin));
  }

  function onToolDestroy() {
    pageToolsState.update(tools => unregisterPageTool(tools, id, ownerId));
  }

  onDestroy(onToolDestroy);

  $: registerTool({ id, label, kind, ownerId, isDisabled: disabled, onRun });
  $: pins = resolveModePins($pinnedToolsState, $uiState.mode);
  $: isPinned = isToolPinned(pins, id);
  $: isBlockedByLimit = !isPinned && isPinLimitReached(pins);
  $: title = resolveTitle(isPinned, isBlockedByLimit);
</script>

<button
  class="toolPin"
  class:toolPin-is-active={isPinned}
  type="button"
  aria-label={`Pin ${label}`}
  aria-pressed={isPinned}
  disabled={isBlockedByLimit}
  {title}
  on:click={onPinClick}>
    {title}
</button>
