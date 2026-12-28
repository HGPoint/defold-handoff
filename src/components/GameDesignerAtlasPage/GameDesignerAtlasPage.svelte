<!--
  @component
  Game designer page for the selected atlas.
-->

<script lang="ts">
  import AtlasBundleSettings from "components/AtlasBundleSettings";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import Tool from "components/Tool";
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
      <ActionTool label="Add Sprites to Atlas" action="addSprites" />
    {/if}
    <ActionTool label="Tidy Up Atlas" action="fixAtlases" />
    <ActionTool label="Sort Sprites by Name" action="sortAtlasesAlphabet" />
    <ActionTool label="Sort Sprites by Size" action="sortAtlasesSize" />
    <ActionTool label="Fit Atlas" action="fitAtlases" />
    <ActionTool label="Copy Atlas" action="copyAtlases" />
    <ActionTool label="Unmark as Atlas" action="removeAtlases" pinnable={false} />
  </Actions>
  <Tool id="exportSection" label="Export" collapseKey="atlasActionsCollapsed">
    <Actions title="Export" collapseKey="atlasActionsCollapsed">
      <ActionTool label="Export Atlas" action="exportAtlases" />
    </Actions>
  </Tool>
</Page>
