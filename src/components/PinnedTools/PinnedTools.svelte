<!--
  @component
  Bar of pinned tools that stays under the top bar. Tools missing from the current page are dimmed.
  - `height` - Height of the bar, for binding.
-->

<script lang="ts">
  import pageToolsState from "state/pageTools";
  import pinnedToolsState from "state/pinnedTools";
  import uiState from "state/ui";
  import { resolveModePins, resolvePinnedTools, toggleModeToolPin } from "utilities/tools";

  export let height = 0;

  function onToolClick({ id }: PinnedToolUIData) {
    $pageToolsState[id]?.onRun();
  }

  function onUnpinClick(tool: PinnedToolUIData) {
    pinnedToolsState.update(pinnedTools => toggleModeToolPin(pinnedTools, $uiState.mode, tool));
  }

  $: pins = resolveModePins($pinnedToolsState, $uiState.mode);
  $: tools = resolvePinnedTools(pins, $pageToolsState);
</script>

<div class="pinnedTools" bind:offsetHeight={height}>
  {#if tools.length}
    <ul class="pinnedToolsList" aria-label="Pinned Tools">
      {#each tools as tool (tool.id)}
        <li class="pinnedTool">
          <button
            class="pinnedToolRun"
            class:pinnedToolRun-is-section={tool.kind === "section"}
            type="button"
            disabled={!tool.isAvailable}
            title={tool.isAvailable ? tool.label : `${tool.label}: not available for this selection`}
            on:click={() => onToolClick(tool)}>
              {tool.label}
          </button>
          <button
            class="pinnedToolUnpin"
            type="button"
            aria-label={`Unpin ${tool.label}`}
            title="Unpin"
            on:click={() => onUnpinClick(tool)}>
              ×
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>
