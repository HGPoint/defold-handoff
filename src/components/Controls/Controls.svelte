<!--
  @component
  Top bar with the version and the collapse toggle.
  - `version` - Plugin version.
-->

<script lang="ts">
  import uiState from "state/ui";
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
</script>

<div class="controls">
  <span class="pluginVersion">
    Defold Handoff v{version}
  </span>
  <button
    class="controlToggle"
    on:click={onCollapseClick}>
      {title}
  </button>
</div>
