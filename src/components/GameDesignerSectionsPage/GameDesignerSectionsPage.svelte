<!--
  @component
  Game designer page for several selected sections.
-->

<script lang="ts">
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Actions title="Tools" collapseKey="sectionsToolsCollapsed">
    <ActionTool label="Tidy Up Atlases" action="fixAtlases" />
    <ActionTool label="Sort Atlases by Name" action="sortSectionAtlasesName" />
    <ActionTool label="Pack Atlases Tightly" action="packSectionAtlases" />
  </Actions>
</Page>
