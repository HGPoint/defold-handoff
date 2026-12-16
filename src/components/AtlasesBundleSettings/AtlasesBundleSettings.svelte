<!--
  @component
  Bundle settings shared by the selected atlases.
-->

<script lang="ts">
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { postMessageToPlugin } from "utilities/ui";

  let { atlases } = $selectionState;
  let sharedSettings = generateSharedSettings(atlases);
  let lastSentUpdate = JSON.stringify(sharedSettings);

  function resolveSharedIgnore(atlases: PluginAtlasData[]) {
    const values = atlases.map(atlas => atlas.ignore);
    const [ firstValue ] = values;
    if (values.every(value => value === firstValue)) {
      return firstValue;
    }
    return null;
  }

  function generateSharedSettings(atlases: PluginAtlasData[]): PluginAtlasesData {
    return { ignore: resolveSharedIgnore(atlases) };
  }

  function shouldSendUpdate() {
    const sharedSettingsString = JSON.stringify(sharedSettings);
    if (sharedSettingsString !== lastSentUpdate) {
      lastSentUpdate = sharedSettingsString;
      return true;
    }
    return false;
  }

  function updateData(_selection: SelectionUIData) {
    ({ atlases } = $selectionState);
    sharedSettings = generateSharedSettings(atlases);
    lastSentUpdate = JSON.stringify(sharedSettings);
  }

  function updatePlugin(_updatedSettings: PluginAtlasesData) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateAtlases", { atlasesSettings: sharedSettings });
    }
  }

  $: updateData($selectionState);
  $: updatePlugin(sharedSettings);
</script>

<ToggleProperty label="Leave Out of Bundles" tip="atlas.leaveOutOfBundles" bind:value={sharedSettings.ignore} />
