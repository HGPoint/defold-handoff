<!--
  @component
  Developer page for the selected atlas.
-->

<script lang="ts">
  import ActionButton from "components/ActionButton";
  import ActionOptionButton from "components/ActionOptionButton";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import TextProperty from "components/TextProperty";
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { areMultipleLayersSelected, isLayerSelected } from "utilities/selection";
  import { postMessageToPlugin } from "utilities/ui";

  let { atlases: [ atlas ] } = $selectionState;
  let spriteCount = $selectionState.meta?.atlasSpriteCount;
  let lastSentUpdate = JSON.stringify(atlas);

  function shouldSendUpdate() {
    const sectionString = JSON.stringify(atlas);
    if (sectionString !== lastSentUpdate) {
      lastSentUpdate = sectionString;
      return true;
    }
    return false;
  }

  function updatePlugin(_updateProperties: WithNull<PluginAtlasData>) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateAtlas", { atlas });
    }
  }

  function updateData(_selection: SelectionUIData) {
    ({ atlases: [ atlas ] } = $selectionState);
    lastSentUpdate = JSON.stringify(atlas);
    spriteCount = $selectionState.meta?.atlasSpriteCount;
  }

  $: updateData($selectionState);
  $: updatePlugin(atlas);
</script>

<Page>
  <Properties collapseKey="atlasPropertiesCollapsed">
    <TextProperty label="Extension" tip="atlas.extension" bind:value={atlas.extension} />
    <ToggleProperty label="Leave Out of Bundles" tip="atlas.leaveOutOfBundles" bind:value={atlas.ignore} />
    {#if spriteCount !== undefined}
      <InfoProperty label="Sprites" value={spriteCount} />
    {/if}
  </Properties>
  <Actions title="Tools" collapseKey="atlasToolsCollapsed">
    {#if isLayerSelected($selectionState) || areMultipleLayersSelected($selectionState)}
      <ActionButton label="Add Sprites to Atlas" action="addSprites" />
    {/if}
    <ActionButton label="Tidy Up Atlas" action="fixAtlases" />
    <ActionButton label="Sort Sprites by Name" action="sortAtlasesAlphabet" />
    <ActionButton label="Sort Sprites by Size" action="sortAtlasesSize" />
    <ActionButton label="Fit Atlas" action="fitAtlases" />
    <ActionButton label="Copy Atlas" action="copyAtlases" />
    <ActionButton label="Unmark as Atlas" action="removeAtlases" />
  </Actions>
  <Actions title="Export" collapseKey="atlasActionsCollapsed">
    <ActionButton label="Export Atlas" action="exportAtlases" />
    <ActionOptionButton label="Export Sprites at Scale" value={1} action="exportSprites" />
  </Actions>
</Page>
