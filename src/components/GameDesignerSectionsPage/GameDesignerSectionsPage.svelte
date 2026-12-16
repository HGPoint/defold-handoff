<!--
  @component
  Game designer page for several selected sections.
-->

<script lang="ts">
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Actions title="Tools" collapseKey="sectionsToolsCollapsed">
    <ActionButton label="Tidy Up Atlases" action="fixAtlases" />
    <ActionButton label="Sort Atlases by Name" action="sortSectionAtlasesName" />
    <ActionButton label="Pack Atlases Tightly" action="packSectionAtlases" />
  </Actions>
</Page>
