<script lang="ts">
  import Button from "components/Button";
  import Slice9Trim from "components/Slice9Trim";
  import CustomExport from "components/CustomExport";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import NumberProperty from "components/NumberProperty";
  import OptionsProperty from "components/OptionsProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import PropertyTip from "components/PropertyTip";
  import ScaleProperty from "components/ScaleProperty";
  import SidesProperty from "components/SidesProperty";
  import Slice9Editor from "components/Slice9Editor";
  import TextProperty from "components/TextProperty";
  import ToggleProperty from "components/ToggleProperty";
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
        <OptionsProperty label="Size Mode" bind:value={gameObject.size_mode} options={config.sizeModes} />
        <SidesProperty label="Slice 9" bind:value={gameObject.slice9} />
        {#if $selectionState.meta?.trimmedSlice9 && isZeroVector(gameObject.slice9)}
          <div class="propertiesButtonRow">
            <Button label="Use Trimmed Slice 9" onClick={onUseTrimmedSlice9Click} />
          </div>
        {/if}
        <ToggleProperty label="Slice 9 Editor" bind:value={$uiState.slice9EditorShown} />
        {#if $uiState.slice9EditorShown}
          <Slice9Editor label={gameObject.id} bind:value={gameObject.slice9} />
        {/if}
      {/if}
    </Properties>
    <Properties title="Export Settings" collapseKey="gameObjectSpecialPropertiesCollapsed">
      <ToggleProperty label="Don't Export" bind:value={gameObject.exclude} />
      <ToggleProperty label="Skip Node, Keep Children" bind:value={gameObject.skip} disabled={gameObject.exclude} />
      <ToggleProperty label="Wrap in Own Game Object" bind:value={gameObject.implied_game_object} disabled={gameObject.exclude} />
      <NumberProperty label="Depth Layer" bind:value={gameObject.depth_layer} min={Number.MIN_SAFE_INTEGER} disabled={gameObject.exclude} />
      <ToggleProperty label="Auto Depth" bind:value={gameObject.arrange_depth} disabled={gameObject.exclude} />
      {#if gameObject.arrange_depth && !gameObject.exclude}
        <TextProperty label="Depth Formula" bind:value={gameObject.depth_axis} disabled={gameObject.exclude}>
          <PropertyTip>
            Formula for the object's depth. You can use x, y, z, layer and index (the layer's position in its parent). Example: <code>layer*10+y*0.001</code>
          </PropertyTip>
        </TextProperty>
      {/if}
      {#if !gameObject.exclude}
        <TextProperty label="Save to Folder" bind:value={gameObject.path} />
      {/if}
    </Properties>
    <Slice9Trim />
    <Actions title="Tools" collapseKey="gameObjectToolsCollapsed">
      <ActionButton label="Infer Properties from Figma" action="fixGameObjects" />
      {#if isGameObjectLabelType(gameObject.type)}
        <ActionButton label="Re-read Text Style" action="fixGUIText" />
      {/if}
      {#if $selectionState.meta?.canPullSpriteNames}
        <ActionButton label="Pull Sprite Name from Atlas" action="pullSpriteNames" />
      {/if}
      {#if isGameObjectSpriteType(gameObject.type) && !isZeroVector(gameObject.slice9)}
        <ActionButton label="Refresh Slice 9" action="restoreSlice9" />
      {/if}
      <ActionButton label="Pull Out Atlas" action="pullAtlasOutOfGUI" />
      <ActionButton label="Clone With Atlas" action="cloneWithAtlas" />
      <ActionButton label="Clear Game Object Settings" action="removeGameObjects" />
    </Actions>
    <Actions title="Export" collapseKey="gameObjectActionsCollapsed">
      <ActionButton label="Export Collection" action="exportGameCollections" />
      <ActionButton label="Export Used Atlases" action="exportGameCollectionAtlases" />
      <ActionButton label="Export Bundle" action="exportBundle" />
      <ActionButton label="Export Bundle (Used Sprites Only)" action="exportBareBundle" />
      <ActionButton label="Export Bundle (Vectors as Sprites)" action="exportGeneratedAtlasBundle" />
      <ActionButton label="Copy Collection" action="copyGameCollection" />
    </Actions>
    <CustomExport showGUIOptions={false} />
    {#if $selectionState.layers.length > 1}
      <Actions title="Atlas" collapseKey="layersActionsCollapsed">
        <ActionButton label="Create Atlas" action="createAtlas" />
      </Actions>
    {/if}
  </Page>
{/if}
