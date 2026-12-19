<!--
  @component
  Game designer page for the selected atlas.
-->

<script lang="ts">
  import AtlasBundleSettings from "components/AtlasBundleSettings";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import selectionState from "state/selection";
  import { areMultipleLayersSelected, isLayerSelected } from "utilities/selection";

  $: spriteCount = $selectionState.meta?.atlasSpriteCount;
</script>

<Page>
  <Properties collapseKey="atlasPropertiesCollapsed">
    <AtlasBundleSettings />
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
  </Actions>
</Page>
