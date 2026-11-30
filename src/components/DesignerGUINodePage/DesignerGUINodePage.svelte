<script lang="ts">
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import ScaleProperty from "components/ScaleProperty";
  import Slice9Editor from "components/Slice9Editor";
  import selectionState from "state/selection";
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

  $: updateData($selectionState);
  $: updatePlugin(guiNode);
  $: requestImage(guiNode);
</script>

{#if guiNode}
  <Page>
    <Properties>
      <ScaleProperty label="Scale" bind:value={guiNode.scale_factor} originalValue={originalValues?.scale_factor} />
      {#if isGUITextType(guiNode.type) && textScale}
        <InfoProperty label="Text Scale" value={formatScale(textScale)} />
      {/if}
      <Slice9Editor label={guiNode.id} bind:value={guiNode.slice9} />
    </Properties>
    <Actions title="Tools" collapseKey="guiNodeToolsCollapsed">
      {#if isGUITextType(guiNode.type)}
        <ActionButton label="Fix Text" action="fixGUIText" />
      {/if}
      {#if (isGUIBoxType(guiNode.type) || isGUITemplateType(guiNode.type)) && !isZeroVector(guiNode.slice9)}
        <ActionButton label="Refresh Slice 9" action="restoreSlice9" />
      {/if}
      <ActionButton label="Export GUI as Spine" action="exportGUISpine" />
      <ActionButton label="Export GUI as Spine Attachments" action="exportGUISpineAttachments" />
      <ActionButton label="Export GUI as PSD" action="exportGUIPSD" />
    </Actions>
  </Page>
{/if}