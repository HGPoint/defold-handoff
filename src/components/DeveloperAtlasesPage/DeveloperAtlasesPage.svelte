<!--
  @component
  Developer page for several selected atlases.
-->

<script lang="ts">
  import AtlasesBundleSettings from "components/AtlasesBundleSettings";
  import Properties from "components/Properties";
  import ActionOptionButton from "components/ActionOptionButton";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import Tool from "components/Tool";
</script>

<Page>
  <Properties collapseKey="atlasPropertiesCollapsed">
    <AtlasesBundleSettings />
  </Properties>
  <Actions title="Tools" collapseKey="atlasesToolsCollapsed">
    <ActionTool label="Tidy Up Atlases" action="fixAtlases" />
    <ActionTool label="Sort Sprites by Name" action="sortAtlasesAlphabet" />
    <ActionTool label="Sort Sprites by Size" action="sortAtlasesSize" />
    <ActionTool label="Fit Atlases" action="fitAtlases" />
    <ActionTool label="Copy Atlases" action="copyAtlases" />
    <ActionTool label="Unmark Atlases" action="removeAtlases" pinnable={false} />
  </Actions>
  <Tool id="exportSection" label="Export" collapseKey="atlasesActionsCollapsed">
    <Actions title="Export" collapseKey="atlasesActionsCollapsed">
      <ActionTool label="Export Atlases" action="exportAtlases" />
      <ActionOptionButton label="Export Sprites at Scale" value={1} action="exportSprites" />
    </Actions>
  </Tool>
</Page>
