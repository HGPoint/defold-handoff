<!--
  @component
  Game designer page for the selected section.
-->

<script lang="ts">
  import Properties from "components/Properties";
  import SectionBundleSettings from "components/SectionBundleSettings";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Properties title="Atlases" collapseKey="sectionAtlasPropertiesCollapsed">
    <SectionBundleSettings />
  </Properties>
  <Actions title="Tools" collapseKey="sectionToolsCollapsed">
    <ActionButton label="Tidy Up Atlases" action="fixAtlases" />
    <ActionButton label="Sort Atlases by Name" action="sortSectionAtlasesName" />
    <ActionButton label="Pack Atlases Tightly" action="packSectionAtlases" />
  </Actions>
</Page>
