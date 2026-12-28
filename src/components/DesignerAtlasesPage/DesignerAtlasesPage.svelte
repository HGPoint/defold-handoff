<!--
  @component
  Designer page for several selected atlases.
-->

<script lang="ts">
  import AtlasesBundleSettings from "components/AtlasesBundleSettings";
  import Properties from "components/Properties";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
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
</Page>
