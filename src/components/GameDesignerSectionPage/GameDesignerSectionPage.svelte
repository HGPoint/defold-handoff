<!--
  @component
  Game designer page for the selected section.
-->

<script lang="ts">
  import Properties from "components/Properties";
  import SectionBundleSettings from "components/SectionBundleSettings";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Properties title="Atlases" collapseKey="sectionAtlasPropertiesCollapsed">
    <SectionBundleSettings />
  </Properties>
  <Actions title="Tools" collapseKey="sectionToolsCollapsed">
    <ActionTool label="Tidy Up Atlases" action="fixAtlases" />
    <ActionTool label="Sort Atlases by Name" action="sortSectionAtlasesName" />
    <ActionTool label="Pack Atlases Tightly" action="packSectionAtlases" />
  </Actions>
</Page>
