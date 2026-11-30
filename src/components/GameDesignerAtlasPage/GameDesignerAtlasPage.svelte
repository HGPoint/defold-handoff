<script lang="ts">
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
  {#if spriteCount !== undefined}
    <Properties collapseKey="atlasPropertiesCollapsed">
      <InfoProperty label="Sprites" value={spriteCount} />
    </Properties>
  {/if}
  <Actions title="Tools" collapseKey="atlasToolsCollapsed">
    {#if isLayerSelected($selectionState) || areMultipleLayersSelected($selectionState)}
      <ActionButton label="Add Sprites to Atlas" action="addSprites" />
    {/if}
    <ActionButton label="Fix Atlas" action="fixAtlases" />
    <ActionButton label="Sort Atlas Alphabetically" action="sortAtlasesAlphabet" />
    <ActionButton label="Sort Atlas By Size" action="sortAtlasesSize" />
    <ActionButton label="Fit Atlas" action="fitAtlases" />
    <ActionButton label="Copy Atlas" action="copyAtlases" />
  </Actions>
  <Actions collapseKey="atlasActionsCollapsed">
    <ActionButton label="Export Atlas" action="exportAtlases" />
  </Actions>
</Page>
