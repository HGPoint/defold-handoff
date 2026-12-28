<!--
  @component
  Game designer page for several selected game objects.
-->

<script lang="ts">
  import GameObjectBundleExport from "components/GameObjectBundleExport";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import Tool from "components/Tool";
  import selectionState from "state/selection";
</script>

<Page>
  <Tool id="exportSection" label="Export" collapseKey="gameObjectsActionsCollapsed">
    <Actions title="Export" collapseKey="gameObjectsActionsCollapsed">
      <ActionTool label="Check Before Export" action="checkExport" />
      <ActionTool label="Export Collections" action="exportGameCollections" />
      <ActionTool label="Clone With Atlas" action="cloneWithAtlas" />
    </Actions>
  </Tool>
  <GameObjectBundleExport />
  <Actions title="Components" collapseKey="gameObjectsComponentsCollapsed">
    <ActionTool label="Infer Properties from Figma" action="fixGameObjects" />
    {#if $selectionState.meta?.canPullSpriteNames}
      <ActionTool label="Pull Sprite Names from Atlases" action="pullSpriteNames" />
    {/if}
  </Actions>
  <Actions title="Atlas" collapseKey="gameObjectsAtlasCollapsed">
    {#if $selectionState.layers.length > 1}
      <ActionTool label="Create Atlas" action="createAtlas" />
    {/if}
    <ActionTool label="Extract Atlas" action="pullAtlasOutOfGUI" />
  </Actions>
  <Actions title="Remove" collapseKey="gameObjectsRemoveCollapsed">
    <ActionTool label="Clear Game Object Settings" action="removeGameObjects" pinnable={false} />
  </Actions>
</Page>
