<!--
  @component
  Developer page for several selected sections.
-->

<script lang="ts">
  import ActionOptionButton from "components/ActionOptionButton";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import Tool from "components/Tool";
</script>

<Page>
  <Actions title="Tools" collapseKey="sectionsToolsCollapsed">
    <ActionTool label="Tidy Up Atlases" action="fixAtlases" />
    <ActionTool label="Sort Atlases by Name" action="sortSectionAtlasesName" />
    <ActionTool label="Pack Atlases Tightly" action="packSectionAtlases" />
  </Actions>
  <Tool id="exportSection" label="Export" collapseKey="sectionsActionsCollapsed">
    <Actions title="Export" collapseKey="sectionsActionsCollapsed">
      <ActionTool label="Export Atlases" action="exportAtlases" />
      <ActionOptionButton label="Export Sprites at Scale" value={1} action="exportSprites" />
    </Actions>
  </Tool>
  <Actions title="Remove" collapseKey="sectionsRemoveCollapsed">
    <ActionTool label="Clear Section Settings" action="removeSections" pinnable={false} />
    <ActionTool label="Unmark Atlases" action="removeAtlases" pinnable={false} />
  </Actions>
</Page>
