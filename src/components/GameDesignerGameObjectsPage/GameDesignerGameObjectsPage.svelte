<script lang="ts">
  import CustomExport from "components/CustomExport";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import selectionState from "state/selection";
</script>

<Page>
  <Actions title="Tools" collapseKey="gameObjectsToolsCollapsed">
    <ActionButton label="Infer Properties from Figma" action="fixGameObjects" />
    {#if $selectionState.meta?.canPullSpriteNames}
      <ActionButton label="Pull Sprite Names from Atlases" action="pullSpriteNames" />
    {/if}
    <ActionButton label="Pull Out Atlas" action="pullAtlasOutOfGUI" />
    <ActionButton label="Clone With Atlas" action="cloneWithAtlas" />
    <ActionButton label="Clear Game Object Settings" action="removeGameObjects" />
  </Actions>
  <Actions title="Export" collapseKey="gameObjectsActionsCollapsed">
    <ActionButton label="Export Collections" action="exportGameCollections" />
    <ActionButton label="Export Bundle" action="exportBundle" />
    <ActionButton label="Export Bundle (Used Sprites Only)" action="exportBareBundle" />
    <ActionButton label="Export Bundle (Vectors as Sprites)" action="exportGeneratedAtlasBundle" />
  </Actions>
  <CustomExport showGUIOptions={false} />
  {#if $selectionState.layers.length > 1}
    <Actions title="Atlas" collapseKey="layersActionsCollapsed">
      <ActionButton label="Create Atlas" action="createAtlas" />
    </Actions>
  {/if}
</Page>
