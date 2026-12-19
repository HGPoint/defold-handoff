<!--
  @component
  Game designer page for several selected atlases.
-->

<script lang="ts">
  import AtlasesBundleSettings from "components/AtlasesBundleSettings";
  import Properties from "components/Properties";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
</script>

<Page>
  <Properties collapseKey="atlasPropertiesCollapsed">
    <AtlasesBundleSettings />
  </Properties>
  <Actions title="Tools" collapseKey="atlasesToolsCollapsed">
    <ActionButton label="Tidy Up Atlases" action="fixAtlases" />
    <ActionButton label="Sort Sprites by Name" action="sortAtlasesAlphabet" />
    <ActionButton label="Sort Sprites by Size" action="sortAtlasesSize" />
    <ActionButton label="Fit Atlases" action="fitAtlases" />
    <ActionButton label="Copy Atlases" action="copyAtlases" />
    <ActionButton label="Unmark Atlases" action="removeAtlases" />
  </Actions>
  <Actions title="Export" collapseKey="atlasesActionsCollapsed">
    <ActionButton label="Export Atlases" action="exportAtlases" />
  </Actions>
</Page>
