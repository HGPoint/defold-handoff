<!--
  @component
  Developer page for several selected atlases.
-->

<script lang="ts">
  import AtlasesBundleSettings from "components/AtlasesBundleSettings";
  import Properties from "components/Properties";
  import ActionButton from "components/ActionButton";
  import ActionOptionButton from "components/ActionOptionButton";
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
    <ActionOptionButton label="Export Sprites at Scale" value={1} action="exportSprites" />
  </Actions>
</Page>
