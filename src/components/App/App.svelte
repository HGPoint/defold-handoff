<!--
  @component
  Root UI component: controls, mode pages and message listeners.
  - `mode` - UI mode the plugin was launched in.
-->

<script lang="ts">
  import "styles/styles.css";
  import ClipboardHelper from "components/ClipboardHelper";
  import Controls from "components/Controls";
  import Pages from "components/Pages";
  import PluginSignals from "components/PluginSignals";
  import StateSignals from "components/StateSignals";
  import Tooltip from "components/Tooltip";
  import config from "config/config.json";
  import selectionState from "state/selection";
  import uiState from "state/ui";
  import { resolvePluginVersion } from "utilities/ui";

  export let mode: UIMode;
  const version = resolvePluginVersion();

  function initializeUIState() {
    const state = { ...config.ui, mode };
    uiState.set(state);
  }

  function tryResetScroll(_selectionState: SelectionUIData) {
    if ($uiState.resetScroll) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  initializeUIState();

  $: tryResetScroll($selectionState);
</script>

{#if $uiState.mode}
  <Controls {version} />
  {#if !$uiState.collapsed}
    <Pages />
  {/if}
  <ClipboardHelper />
  <Tooltip />
{/if}
<PluginSignals />
<StateSignals />
