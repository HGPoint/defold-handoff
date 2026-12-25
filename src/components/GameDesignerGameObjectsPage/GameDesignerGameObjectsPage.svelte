<!--
  @component
  Game designer page for several selected game objects.
-->

<script lang="ts">
  import GameObjectBundleExport from "components/GameObjectBundleExport";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import selectionState from "state/selection";
</script>

<Page>
  <Actions title="Export" collapseKey="gameObjectsActionsCollapsed">
    <ActionButton label="Check Before Export" action="checkExport" />
    <ActionButton label="Export Collections" action="exportGameCollections" />
    <ActionButton label="Clone With Atlas" action="cloneWithAtlas" />
  </Actions>
  <GameObjectBundleExport />
  <Actions title="Components" collapseKey="gameObjectsComponentsCollapsed">
    <ActionButton label="Infer Properties from Figma" action="fixGameObjects" />
    {#if $selectionState.meta?.canPullSpriteNames}
      <ActionButton label="Pull Sprite Names from Atlases" action="pullSpriteNames" />
    {/if}
  </Actions>
  <Actions title="Atlas" collapseKey="gameObjectsAtlasCollapsed">
    {#if $selectionState.layers.length > 1}
      <ActionButton label="Create Atlas" action="createAtlas" />
    {/if}
    <ActionButton label="Extract Atlas" action="pullAtlasOutOfGUI" />
  </Actions>
  <Actions title="Remove" collapseKey="gameObjectsRemoveCollapsed">
    <ActionButton label="Clear Game Object Settings" action="removeGameObjects" />
  </Actions>
</Page>
