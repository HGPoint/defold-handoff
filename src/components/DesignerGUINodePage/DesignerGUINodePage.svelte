<script lang="ts">
  import Button from "components/Button";
  import Slice9Trim from "components/Slice9Trim";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import ScaleProperty from "components/ScaleProperty";
  import Slice9Editor from "components/Slice9Editor";
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { isFigmaComponentType, isFigmaFrameType } from "utilities/figma";
  import { isGUIBoxType, isGUITemplateType, isGUITextType } from "utilities/gui";
  import { isZeroVector } from "utilities/math";
  import { formatScale, postMessageToPlugin } from "utilities/ui";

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
    textScale = $selectionState.meta?.textScale;
    originalValues = $selectionState.meta?.originalValues;
  }

  function onUseTrimmedSlice9Click() {
    const trimmedSlice9 = $selectionState.meta?.trimmedSlice9;
    if (trimmedSlice9) {
      guiNode.slice9 = { ...trimmedSlice9 };
    }
  }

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
      <Slice9Editor label={guiNode.id} bind:value={guiNode.slice9} />
    </Properties>
    <Slice9Trim />
    <Actions title="Tools" collapseKey="guiNodeToolsCollapsed">
      {#if isGUITextType(guiNode.type)}
        <ActionButton label="Re-read Text Style" action="fixGUIText" />
      {/if}
      {#if $selectionState.meta?.canPullSpriteNames}
        <ActionButton label="Pull Sprite Name from Atlas" action="pullSpriteNames" />
      {/if}
      {#if (isGUIBoxType(guiNode.type) || isGUITemplateType(guiNode.type)) && !isZeroVector(guiNode.slice9)}
        <ActionButton label="Refresh Slice 9" action="restoreSlice9" />
      {/if}
      {#if isFigmaFrameType(guiNode.figma_node_type) || isFigmaComponentType(guiNode.figma_node_type)}
        <ActionButton label="Turn Graphics into Atlas" action="pullAtlasOutOfGUI" />
      {/if}
      <ActionButton label="Export GUI as Spine" action="exportGUISpine" />
      <ActionButton label="Export GUI as Spine Attachments" action="exportGUISpineAttachments" />
      <ActionButton label="Export GUI as PSD" action="exportGUIPSD" />
    </Actions>
  </Page>
{/if}