<!--
  @component
  Developer page for several selected sections.
-->

<script lang="ts">
  import ActionButton from "components/ActionButton";
  import ActionOptionButton from "components/ActionOptionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Actions title="Tools" collapseKey="sectionsToolsCollapsed">
    <ActionButton label="Tidy Up Atlases" action="fixAtlases" />
    <ActionButton label="Sort Atlases by Name" action="sortSectionAtlasesName" />
    <ActionButton label="Pack Atlases Tightly" action="packSectionAtlases" />
  </Actions>
  <Actions title="Export" collapseKey="sectionsActionsCollapsed">
    <ActionButton label="Export Atlases" action="exportAtlases" />
    <ActionOptionButton label="Export Sprites at Scale" value={1} action="exportSprites" />
  </Actions>
  <Actions title="Remove" collapseKey="sectionsRemoveCollapsed">
    <ActionButton label="Clear Section Settings" action="removeSections" />
    <ActionButton label="Unmark Atlases" action="removeAtlases" />
  </Actions>
</Page>
