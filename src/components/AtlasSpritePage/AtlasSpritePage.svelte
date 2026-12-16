<!--
  @component
  Page for the selected atlas sprite.
-->

<script lang="ts">
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import DimensionsProperty from "components/DimensionsProperty";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import TextProperty from "components/TextProperty";
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { areVectorsEqual } from "utilities/math";
  import { resolveProportionalSize, resolveSpriteExportName } from "utilities/spriteSettings";
  import { postMessageToPlugin } from "utilities/ui";

  let { sprites: [ sprite ] } = $selectionState;
  let keepProportions = true;
  let previousSize = { ...sprite.size };
  let lastSentUpdate = JSON.stringify(sprite);

  function shouldSendUpdate() {
    const spriteString = JSON.stringify(sprite);
    if (spriteString !== lastSentUpdate) {
      lastSentUpdate = spriteString;
      return true;
    }
    return false;
  }

  function applyProportions(size: Vector4) {
    if (keepProportions) {
      const proportionalSize = resolveProportionalSize(previousSize, size);
      if (!areVectorsEqual(proportionalSize, size)) {
        sprite.size = proportionalSize;
      }
    }
    previousSize = { ...sprite.size };
  }

  function updatePlugin(_updatedProperties: PluginSpriteData) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateSprite", { sprite });
    }
  }

  function updateData(_selection: SelectionUIData) {
    ({ sprites: [ sprite ] } = $selectionState);
    previousSize = { ...sprite.size };
    lastSentUpdate = JSON.stringify(sprite);
  }

  $: updateData($selectionState);
  $: applyProportions(sprite.size);
  $: updatePlugin(sprite);
  $: exportName = resolveSpriteExportName(sprite.name, sprite);
</script>

<Page>
  <Properties collapseKey="spritePropertiesCollapsed">
    <TextProperty label="Name" bind:value={sprite.name} />
    <DimensionsProperty label="Size" bind:value={sprite.size} />
    <ToggleProperty label="Keep Proportions" bind:value={keepProportions} />
    <InfoProperty label="Atlas" value={sprite.atlas} />
  </Properties>
  <Properties title="Export Properties" collapseKey="spriteExportPropertiesCollapsed">
    <TextProperty label="Alias" bind:value={sprite.alias} />
    <InfoProperty label="Exported As" value={exportName} />
    <ToggleProperty label="Don't Export" bind:value={sprite.exclude} />
    <TextProperty label="Theme" bind:value={sprite.theme} />
  </Properties>
  <Actions title="Tools" collapseKey="spriteToolsCollapsed">
    <ActionButton label="Tidy Up Sprite" action="fixSprites" />
  </Actions>
</Page>
