<!--
  @component
  Page for several selected atlas sprites.
-->

<script lang="ts">
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import TextProperty from "components/TextProperty";
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { postMessageToPlugin } from "utilities/ui";

  let { sprites } = $selectionState;
  let sharedSettings = generateSharedSettings(sprites);
  let lastSentUpdate = JSON.stringify(sharedSettings);

  function resolveSharedValue<TKey extends keyof PluginSpritesData>(sprites: PluginSpriteData[], key: TKey) {
    const values = sprites.map(sprite => sprite[key]);
    const [ firstValue ] = values;
    if (values.every(value => value === firstValue)) {
      return firstValue;
    }
    return null;
  }

  function generateSharedSettings(sprites: PluginSpriteData[]): PluginSpritesData {
    return {
      exclude: resolveSharedValue(sprites, "exclude"),
      theme: resolveSharedValue(sprites, "theme"),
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
    ({ sprites } = $selectionState);
    sharedSettings = generateSharedSettings(sprites);
    lastSentUpdate = JSON.stringify(sharedSettings);
  }

  function updatePlugin(_updatedSettings: PluginSpritesData) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateSprites", { spritesSettings: sharedSettings });
    }
  }

  $: updateData($selectionState);
  $: updatePlugin(sharedSettings);
</script>

<Page>
  <Properties title="Export Properties" collapseKey="spritesExportPropertiesCollapsed">
    <InfoProperty label="Sprites" value={sprites.length} />
    <ToggleProperty label="Don't Export" bind:value={sharedSettings.exclude} />
    <TextProperty label="Theme" bind:value={sharedSettings.theme} />
  </Properties>
  <Actions title="Tools" collapseKey="spritesToolsCollapsed">
    <ActionButton label="Tidy Up Sprites" action="fixSprites" />
  </Actions>
</Page>
