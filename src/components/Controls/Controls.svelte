<!--
  @component
  Top bar with the selected layer, or the version when nothing is selected, the panel height buttons and the collapse toggle.
  - `version` - Plugin version.
-->

<script lang="ts">
  import PanelResizer from "components/PanelResizer";
  import SelectionSummary from "components/SelectionSummary";
  import selectionState from "state/selection";
  import uiState from "state/ui";
  import { summarizeSelection } from "utilities/selectionSummary";
  import { postMessageToPlugin } from "utilities/ui";

  export let version: string;

  let title: string;
  let lastSentUpdate = $uiState.collapsed;

  function shouldUpdate() {
    if ($uiState.collapsed !== lastSentUpdate) {
      lastSentUpdate = $uiState.collapsed;
      return true;
    }
    return false;
  }

  function updateTitle(collapsed: boolean) {
    title = collapsed ? "Expand" : "Collapse";
  }

  function updatePlugin(collapsed: boolean) {
    const message = collapsed ? "collapseUI" : "expandUI";
    postMessageToPlugin(message);
  }

  function update(_state: UIData) {
    if (shouldUpdate()) {
      const { collapsed } = $uiState;
      updateTitle(collapsed);
      updatePlugin(collapsed);
    }
  }

  function onCollapseClick() {
    $uiState.collapsed = !$uiState.collapsed;
  }

  updateTitle($uiState.collapsed);

  $: update($uiState);
  $: summary = $selectionState ? summarizeSelection($selectionState, $uiState.mode) : null;
</script>

<div class="controls">
  {#if summary}
    <SelectionSummary {summary} />
  {:else}
    <span class="pluginVersion">
      Defold Handoff v{version}
    </span>
  {/if}
  {#if !$uiState.collapsed}
    <PanelResizer />
  {/if}
  <button
    class="controlToggle"
    on:click={onCollapseClick}>
      {title}
  </button>
</div>
