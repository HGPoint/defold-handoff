<!--
  @component
  Export settings shared by the selected atlases.
-->

<script lang="ts">
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { postMessageToPlugin } from "utilities/ui";

  let { atlases } = $selectionState;
  let sharedSettings = generateSharedSettings(atlases);
  let lastSentUpdate = JSON.stringify(sharedSettings);

  function resolveSharedValue<TKey extends keyof PluginAtlasesData>(atlases: PluginAtlasData[], key: TKey) {
    const values = atlases.map(atlas => atlas[key]);
    const [ firstValue ] = values;
    if (values.every(value => value === firstValue)) {
      return firstValue;
    }
    return null;
  }

  function generateSharedSettings(atlases: PluginAtlasData[]): PluginAtlasesData {
    return {
      ignore: resolveSharedValue(atlases, "ignore"),
      exclude: resolveSharedValue(atlases, "exclude"),
    };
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

<ToggleProperty label="Don't Export" tip="atlas.dontExport" bind:value={sharedSettings.exclude} />
<ToggleProperty label="Leave Out of Bundles" tip="atlas.leaveOutOfBundles" bind:value={sharedSettings.ignore} />
