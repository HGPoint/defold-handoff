<!--
  @component
  Saves the UI preferences whenever they change, once the saved ones are loaded.
-->

<script lang="ts">
  import config from "config/config.json";
  import panelHeightState from "state/panelHeight";
  import pinnedToolsState from "state/pinnedTools";
  import savedPreferencesState from "state/savedPreferences";
  import uiState from "state/ui";
  import { postMessageToPlugin } from "utilities/ui";
  import { areUIPreferencesChanged, collectUIPreferences } from "utilities/uiPreferences";

  function resolveChangedPanelHeight(panelHeight: number) {
    return panelHeight === config.uiSize.expanded.height ? undefined : panelHeight;
  }

  function trySavePreferences(savedPreferences: WithNull<UIPreferencesData>, state: UIData, pinnedTools: PinnedToolsData, panelHeight: number) {
    const changedPanelHeight = resolveChangedPanelHeight(panelHeight);
    const uiPreferences = collectUIPreferences(state, config.ui, pinnedTools, changedPanelHeight);
    if (savedPreferences && areUIPreferencesChanged(uiPreferences, savedPreferences)) {
      $savedPreferencesState = uiPreferences;
      postMessageToPlugin("saveUIPreferences", { uiPreferences });
    }
  }

  $: trySavePreferences($savedPreferencesState, $uiState, $pinnedToolsState, $panelHeightState);
</script>
