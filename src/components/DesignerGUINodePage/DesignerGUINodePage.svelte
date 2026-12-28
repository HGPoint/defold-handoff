<!--
  @component
  Designer page for the selected GUI node.
-->

<script lang="ts">
  import Button from "components/Button";
  import Slice9Trim from "components/Slice9Trim";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import PropertyLabel from "components/PropertyLabel";
  import ScaleProperty from "components/ScaleProperty";
  import Slice9Editor from "components/Slice9Editor";
  import ToggleProperty from "components/ToggleProperty";
  import Tool from "components/Tool";
  import selectionState from "state/selection";
  import { isGUIBoxType, isGUITemplateType, isGUITextType } from "utilities/gui";
  import { isZeroVector } from "utilities/math";
  import { formatScale, generateRandomId, postMessageToPlugin } from "utilities/ui";

  const slice9EditorId = generateRandomId();

  let { gui: [ guiNode ] } = $selectionState;
  let textScale = $selectionState.meta?.textScale;
  let originalValues = $selectionState.meta?.originalValues;
  let lastSentUpdate = JSON.stringify(guiNode);

  function shouldSendUpdate() {
    const guiNodeString = JSON.stringify(guiNode);
    if (guiNodeString !== lastSentUpdate) {
      lastSentUpdate = guiNodeString;
      return true;
    }
    return false;
  }

  function requestImage(_guiData: WithNull<PluginGUINodeData>) {
    if (guiNode) {
      postMessageToPlugin("requestImage");
    }
  }

  function updatePlugin(_updatedProperties: WithNull<PluginGUINodeData>) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateGUINode", { guiNode });
    }
  }

  function updateData(_selection: SelectionUIData) {
    ({ gui: [ guiNode ] } = $selectionState);
    lastSentUpdate = JSON.stringify(guiNode);
    textScale = $selectionState.meta?.textScale;
    originalValues = $selectionState.meta?.originalValues;
  }

  function onUseTrimmedSlice9Click() {
    const trimmedSlice9 = $selectionState.meta?.trimmedSlice9;
    if (trimmedSlice9) {
      guiNode.slice9 = { ...trimmedSlice9 };
    }
  }

  $: hasComponentActions = !!guiNode && (isGUITextType(guiNode.type) || !!$selectionState.meta?.canPullSpriteNames || ((isGUIBoxType(guiNode.type) || isGUITemplateType(guiNode.type)) && !isZeroVector(guiNode.slice9)));
  $: updateData($selectionState);
  $: updatePlugin(guiNode);
  $: requestImage(guiNode);
</script>

{#if guiNode}
  <Page>
    <Properties>
      <ScaleProperty label="Scale" bind:value={guiNode.scale_factor} originalValue={originalValues?.scale_factor} />
      {#if isGUITextType(guiNode.type)}
        <ToggleProperty label="Export as Sprite" bind:value={guiNode.text_as_sprite} originalValue={originalValues?.text_as_sprite} />
      {/if}
      {#if isGUITextType(guiNode.type) && textScale}
        <InfoProperty label="Text Scale" value={formatScale(textScale)} />
      {/if}
      {#if $selectionState.meta?.trimmedSlice9 && isZeroVector(guiNode.slice9)}
        <div class="propertiesButtonRow">
          <Button label="Use Trimmed Slice 9" onClick={onUseTrimmedSlice9Click} />
        </div>
      {/if}
      <PropertyLabel id={slice9EditorId} label="Slice 9" />
      <Slice9Editor id={slice9EditorId} label={guiNode.id} bind:value={guiNode.slice9} />
    </Properties>
    <Tool id="exportSection" label="Export" collapseKey="guiNodeActionsCollapsed">
      <Actions title="Export" collapseKey="guiNodeActionsCollapsed">
        <ActionTool label="Export GUI as Spine (Bones)" action="exportGUISpine" />
        <ActionTool label="Export GUI as Spine (Attachments)" action="exportGUISpineAttachments" />
        <ActionTool label="Export GUI as PSD (Images)" action="exportGUIPSD" />
        <ActionTool label="Export GUI as PSD (Text & Effects)" action="exportGUIEditablePSD" />
        <ActionTool label="Clone With Atlas" action="cloneWithAtlas" />







      </Actions>
    </Tool>
    {#if hasComponentActions}
      <Actions title="Components" collapseKey="guiNodeComponentsCollapsed">
        {#if isGUITextType(guiNode.type)}
          <ActionTool label="Re-read Text Style" action="fixGUIText" />
          <ActionTool label="Add Font to Project" action="importTextFonts" />
        {/if}
        {#if $selectionState.meta?.canPullSpriteNames}
          <ActionTool label="Pull Sprite Name from Atlas" action="pullSpriteNames" />
        {/if}
        {#if (isGUIBoxType(guiNode.type) || isGUITemplateType(guiNode.type)) && !isZeroVector(guiNode.slice9)}
          <ActionTool label="Refresh Slice 9" action="restoreSlice9" />
        {/if}
      </Actions>
    {/if}
    <Actions title="Atlas" collapseKey="guiNodeAtlasCollapsed">
      <ActionTool label="Extract Atlas" action="pullAtlasOutOfGUI" />
    </Actions>
    <Slice9Trim />
  </Page>
{/if}
