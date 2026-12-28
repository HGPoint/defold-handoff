<!--
  @component
  Game designer page for the selected game object.
-->

<script lang="ts">
  import Button from "components/Button";
  import Slice9Trim from "components/Slice9Trim";
  import GameObjectBundleExport from "components/GameObjectBundleExport";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import NumberProperty from "components/NumberProperty";
  import OptionsProperty from "components/OptionsProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import ScaleProperty from "components/ScaleProperty";
  import Slice9Property from "components/Slice9Property";
  import TextProperty from "components/TextProperty";
  import ToggleProperty from "components/ToggleProperty";
  import Tool from "components/Tool";
  import config from "config/config.json";
  import selectionState from "state/selection";
  import uiState from "state/ui";
  import { isGameObjectLabelType, isGameObjectSpriteType } from "utilities/gameCollection";
  import { isZeroVector } from "utilities/math";
  import { formatScale, postMessageToPlugin } from "utilities/ui";

  let { gameObjects: [ gameObject ] } = $selectionState;
  let materials: Record<string, string>;
  let textScale = $selectionState.meta?.textScale;
  let lastSentUpdate = JSON.stringify(gameObject);

  function shouldSendUpdate() {
    const gameObjectString = JSON.stringify(gameObject);
    if (gameObjectString !== lastSentUpdate) {
      lastSentUpdate = gameObjectString;
      return true;
    }
    return false;
  }

  function updatePlugin(_updatedProperties: WithNull<PluginGameObjectData>) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateGameObject", { gameObject });
    }
  }

  function updateData(_selection: SelectionUIData) {
    ({ gameObjects: [ gameObject ] } = $selectionState);
    lastSentUpdate = JSON.stringify(gameObject);
    textScale = $selectionState.meta?.textScale;
    materials = $selectionState.context ? $selectionState.context.materials.reduce((materialOptions, material) => ({ ...materialOptions, [material.name]: material.id }), {}) : {};
  }

  function requestImage(_gameObjectData: PluginGameObjectData, slice9EditorShown?: boolean) {
    if (gameObject && slice9EditorShown && isGameObjectSpriteType(gameObject.type)) {
      postMessageToPlugin("requestImage");
    }
  }

  function onUseTrimmedSlice9Click() {
    const trimmedSlice9 = $selectionState.meta?.trimmedSlice9;
    if (trimmedSlice9) {
      gameObject.slice9 = { ...trimmedSlice9 };
    }
  }

  $: updateData($selectionState);
  $: updatePlugin(gameObject);
  $: requestImage(gameObject, $uiState.slice9EditorShown);
</script>

{#if gameObject}
  <Page>
    {#if !gameObject.exclude}
      <Properties collapseKey="gameObjectPropertiesCollapsed">
        <TextProperty label="Id" bind:value={gameObject.id} />
        <ScaleProperty label="Scale" bind:value={gameObject.scale_factor} disabled={true} />
        {#if isGameObjectLabelType(gameObject.type)}
          <ToggleProperty label="Export as Sprite" bind:value={gameObject.text_as_sprite} />
        {/if}
        {#if isGameObjectLabelType(gameObject.type) && textScale}
          <InfoProperty label="Text Scale" value={formatScale(textScale)} />
        {/if}
        {#if isGameObjectSpriteType(gameObject.type)}
          <OptionsProperty label="Material" bind:value={gameObject.material} options={materials} disabled={true} />
        {/if}
        {#if isGameObjectSpriteType(gameObject.type) || isGameObjectLabelType(gameObject.type)}
          <OptionsProperty label="Blend Mode" bind:value={gameObject.blend_mode} options={config.blendModes} />
        {/if}
        {#if isGameObjectSpriteType(gameObject.type)}
          <OptionsProperty label="Size Mode" bind:value={gameObject.size_mode} options={config.sizeModes} disabled={!!gameObject.slice9 && !isZeroVector(gameObject.slice9)} />
          <Slice9Property imageLabel={gameObject.id} bind:value={gameObject.slice9} bind:isEditorShown={$uiState.slice9EditorShown} />
          {#if $selectionState.meta?.trimmedSlice9 && isZeroVector(gameObject.slice9)}
            <div class="propertiesButtonRow">
              <Button label="Use Trimmed Slice 9" onClick={onUseTrimmedSlice9Click} />
            </div>
          {/if}
        {/if}
      </Properties>
    {/if}
    <Properties title="Export Settings" collapseKey="gameObjectSpecialPropertiesCollapsed">
      <ToggleProperty label="Don't Export" bind:value={gameObject.exclude} />
      {#if !gameObject.exclude}
        <ToggleProperty label="Skip" tip="gameObject.skip" bind:value={gameObject.skip} />
        <ToggleProperty label="Implied Game Object" tip="gameObject.impliedGameObject" bind:value={gameObject.implied_game_object} />
        <NumberProperty label="Depth Layer" bind:value={gameObject.depth_layer} min={Number.MIN_SAFE_INTEGER} />
        <ToggleProperty label="Auto Depth" bind:value={gameObject.arrange_depth} />
        {#if gameObject.arrange_depth}
          <TextProperty label="Depth Formula" bind:value={gameObject.depth_axis} tip="gameObject.depthFormula" />
        {/if}
        <TextProperty label="Path" tip="gameObject.path" bind:value={gameObject.path} />
      {/if}
    </Properties>
    {#if !gameObject.exclude}
      <Tool id="exportSection" label="Export" collapseKey="gameObjectActionsCollapsed">
        <Actions title="Export" collapseKey="gameObjectActionsCollapsed">
          <ActionTool label="Check Before Export" action="checkExport" />
          <ActionTool label="Export Collection" action="exportGameCollections" />
          <ActionTool label="Export Used Atlases" action="exportGameCollectionAtlases" />
          <ActionTool label="Copy Collection" action="copyGameCollection" />
          <ActionTool label="Clone With Atlas" action="cloneWithAtlas" />
        </Actions>
      </Tool>
      <GameObjectBundleExport />
      <Actions title="Components" collapseKey="gameObjectComponentsCollapsed">
        <ActionTool label="Infer Properties from Figma" action="fixGameObjects" />
        {#if isGameObjectLabelType(gameObject.type)}
          <ActionTool label="Re-read Text Style" action="fixGUIText" />
          <ActionTool label="Add Font to Project" action="importTextFonts" />
        {/if}
        {#if $selectionState.meta?.canPullSpriteNames}
          <ActionTool label="Pull Sprite Name from Atlas" action="pullSpriteNames" />
        {/if}
        {#if isGameObjectSpriteType(gameObject.type) && !isZeroVector(gameObject.slice9)}
          <ActionTool label="Refresh Slice 9" action="restoreSlice9" />
        {/if}
      </Actions>
      <Actions title="Atlas" collapseKey="gameObjectAtlasCollapsed">
        {#if $selectionState.layers.length > 1}
          <ActionTool label="Create Atlas" action="createAtlas" />
        {/if}
        <ActionTool label="Extract Atlas" action="pullAtlasOutOfGUI" />
      </Actions>
      <Slice9Trim />
      <Actions title="Remove" collapseKey="gameObjectRemoveCollapsed">
        <ActionTool label="Clear Game Object Settings" action="removeGameObjects" pinnable={false} />
      </Actions>
    {/if}
  </Page>
{/if}
