<script lang="ts">
  import Button from "components/Button";
  import Slice9Trim from "components/Slice9Trim";
  import CustomExport from "components/CustomExport";
  import ActionButton from "components/ActionButton";
  import Actions from "components/Actions";
  import InfoProperty from "components/InfoProperty";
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
  import { isFigmaComponentInstanceType, isFigmaComponentType, isFigmaFrameType } from "utilities/figma";
  import { isGUIBoxType, isGUITemplateType, isGUITextType } from "utilities/gui";
  import { isZeroVector } from "utilities/math";
  import { formatTemplateExportTime } from "utilities/templateReplacement";
  import { formatScale, postMessageToPlugin } from "utilities/ui";

  let { gui: [ guiNode ] } = $selectionState;
  let originalValues = $selectionState.meta?.originalValues;
  let textScale = $selectionState.meta?.textScale;
  let templateLastExportedAt = $selectionState.meta?.templateLastExportedAt;
  let fontFamilies: Record<string, string>;
  let layers: Record<string, string>;
  let materials: Record<string, string>;
  let lastSentUpdate = JSON.stringify(guiNode);

  function shouldSendUpdate() {
    const guiNodeString = JSON.stringify(guiNode);
    if (guiNodeString !== lastSentUpdate) {
      lastSentUpdate = guiNodeString;
      return true;
    }
    return false;
  }

  function updatePlugin(_updatedProperties: PluginGUINodeData) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateGUINode", { guiNode });
    }
  }

  function updateData(_selection: SelectionUIData) {
    ({ gui: [ guiNode ] } = $selectionState);
    originalValues = $selectionState.meta?.originalValues;
    textScale = $selectionState.meta?.textScale;
    templateLastExportedAt = $selectionState.meta?.templateLastExportedAt;
    fontFamilies = $selectionState.project.fontFamilies.reduce((fonts, font) => ({ ...fonts, [font.name]: font.id }), {});
    layers = $selectionState.context ? $selectionState.context.layers.reduce((layerOptions, layer) => ({ ...layerOptions, [layer.name]: layer.id }), {}) : {};
    materials = $selectionState.context ? $selectionState.context.materials.reduce((materialOptions, material) => ({ ...materialOptions, [material.name]: material.id }), {}) : {};
  }

  function requestImage(_guiData: PluginGUINodeData, slice9EditorShown?: boolean) {
    if (guiNode && slice9EditorShown && (isGUIBoxType(guiNode.type) || isGUITemplateType(guiNode.type))) {
      postMessageToPlugin("requestImage");
    }
  }

  function onUseTrimmedSlice9Click() {
    const trimmedSlice9 = $selectionState.meta?.trimmedSlice9;
    if (trimmedSlice9) {
      guiNode.slice9 = { ...trimmedSlice9 };
    }
  }

  $: updateData($selectionState);
  $: updatePlugin(guiNode);
  $: requestImage(guiNode, $uiState.slice9EditorShown);
</script>

{#if guiNode}
  <Page>
    <Properties collapseKey="guiNodePropertiesCollapsed">
      <TextProperty label="Id" bind:value={guiNode.id} />
      <ScaleProperty label="Scale" bind:value={guiNode.scale_factor} originalValue={originalValues?.scale_factor} />
      <OptionsProperty label="Size Mode" bind:value={guiNode.size_mode} originalValue={originalValues?.size_mode} options={config.sizeModes} />
      <ToggleProperty label="Enabled" bind:value={guiNode.enabled} originalValue={originalValues?.enabled} />
      <ToggleProperty label="Visible" bind:value={guiNode.visible} originalValue={originalValues?.visible} />
      {#if isGUITextType(guiNode.type)}
        <ToggleProperty label="Export as Sprite" bind:value={guiNode.text_as_sprite} originalValue={originalValues?.text_as_sprite} />
        <OptionsProperty label="Font" bind:value={guiNode.font} originalValue={originalValues?.font} options={fontFamilies} disabled={guiNode.text_as_sprite} />
        {#if textScale}
          <InfoProperty label="Text Scale" value={formatScale(textScale)} />
        {/if}
      {/if}
      <OptionsProperty label="Material" bind:value={guiNode.material} originalValue={originalValues?.material} options={materials} disabled={true} />
      {#if isGUIBoxType(guiNode.type) || isGUITemplateType(guiNode.type)}
        <SidesProperty label="Slice 9" bind:value={guiNode.slice9} originalValue={originalValues?.slice9} />
        {#if $selectionState.meta?.trimmedSlice9 && isZeroVector(guiNode.slice9)}
          <div class="propertiesButtonRow">
            <Button label="Use Trimmed Slice 9" onClick={onUseTrimmedSlice9Click} />
          </div>
        {/if}
        <ToggleProperty label="Slice 9 Editor" bind:value={$uiState.slice9EditorShown} />
        {#if $uiState.slice9EditorShown}
          <Slice9Editor label={guiNode.id} bind:value={guiNode.slice9} />
        {/if}
      {/if}
      <ToggleProperty label="Inherit Alpha" bind:value={guiNode.inherit_alpha} originalValue={originalValues?.inherit_alpha} />
      <OptionsProperty label="Layer" bind:value={guiNode.layer} originalValue={originalValues?.layer} options={layers} />
      <OptionsProperty label="Blend Mode" bind:value={guiNode.blend_mode} originalValue={originalValues?.blend_mode} options={config.blendModes} />
      {#if isGUIBoxType(guiNode.type) || isGUITemplateType(guiNode.type)}
        <OptionsProperty label="Pivot" bind:value={guiNode.pivot} originalValue={originalValues?.pivot} options={config.pivots} />
      {/if}
      <OptionsProperty label="X Anchor" bind:value={guiNode.xanchor} originalValue={originalValues?.xanchor} options={config.xAnchors} />
      <OptionsProperty label="Y Anchor" bind:value={guiNode.yanchor} originalValue={originalValues?.yanchor} options={config.yAnchors} />
      <OptionsProperty label="Adjust Mode" bind:value={guiNode.adjust_mode} originalValue={originalValues?.adjust_mode} options={config.adjustModes} />
      <OptionsProperty label="Clipping Mode" bind:value={guiNode.clipping_mode} originalValue={originalValues?.clipping_mode} options={config.clippingModes} />
      <ToggleProperty label="Clipping Inverted" bind:value={guiNode.clipping_inverted} originalValue={originalValues?.clipping_inverted} />
    </Properties>
    <Properties title="Export Settings" collapseKey="guiNodeSpecialPropertiesCollapsed">
      <ToggleProperty label="Don't Export" bind:value={guiNode.exclude} originalValue={originalValues?.exclude} />
      <ToggleProperty label="On Screen" bind:value={guiNode.screen} originalValue={originalValues?.screen} disabled={guiNode.exclude} />
      <TextProperty label="Also Export Variants" bind:value={guiNode.export_variants} originalValue={originalValues?.export_variants} disabled={guiNode.exclude}>
        <PropertyTip>
          Other variants of this component to export too, as comma-separated pairs (nested instances included). Example: <code>Status=Multiple,Status=Disabled</code>
        </PropertyTip>
      </TextProperty>
      <ToggleProperty label="Skip Node, Keep Children" bind:value={guiNode.skip} originalValue={originalValues?.skip} disabled={guiNode.exclude} />
      <ToggleProperty label="Keep as Separate Node" bind:value={guiNode.fixed} originalValue={originalValues?.fixed} disabled={guiNode.exclude} />
      <ToggleProperty label="Export Once (Duplicated in Code)" bind:value={guiNode.cloneable} originalValue={originalValues?.cloneable} disabled={guiNode.exclude || guiNode.replace_template || guiNode.replace_spine} />
      <ToggleProperty label="Export as Template" bind:value={guiNode.template} originalValue={originalValues?.template} disabled={guiNode.exclude || guiNode.replace_template || guiNode.replace_spine} />
      {#if guiNode.template && !guiNode.exclude && !guiNode.replace_template && !guiNode.replace_spine}
        <TextProperty label="Template Name" bind:value={guiNode.template_name} originalValue={originalValues?.template_name} />
        <TextProperty label="Template Path" bind:value={guiNode.template_path} originalValue={originalValues?.template_path} />
        {#if templateLastExportedAt}
          <InfoProperty label="Last Exported" value={formatTemplateExportTime(templateLastExportedAt)} />
        {/if}
      {/if}
      <ToggleProperty label="Attach Script" bind:value={guiNode.script} originalValue={originalValues?.script} disabled={guiNode.exclude || guiNode.replace_template || guiNode.replace_spine} />
      {#if guiNode.script && !guiNode.exclude && !guiNode.replace_template && !guiNode.replace_spine}
        <TextProperty label="Script Name" bind:value={guiNode.script_name} originalValue={originalValues?.script_name} />
        <TextProperty label="Script Path" bind:value={guiNode.script_path} originalValue={originalValues?.script_path} />
      {/if}
      {#if !guiNode.template && !guiNode.exclude}
        <TextProperty label="Save to Folder" bind:value={guiNode.path} originalValue={originalValues?.path} />
      {/if}
      <ToggleProperty label="Add Wrapper Node" bind:value={guiNode.wrapper} originalValue={originalValues?.wrapper} disabled={guiNode.exclude} />
      {#if guiNode.wrapper && !guiNode.exclude}
        <SidesProperty label="Wrapper Padding" bind:value={guiNode.wrapper_padding} originalValue={originalValues?.wrapper_padding} disabled={guiNode.exclude} />
      {/if}
      <ToggleProperty label="Replace with Template" bind:value={guiNode.replace_template} originalValue={originalValues?.replace_template} disabled={guiNode.exclude || guiNode.replace_spine} />
      {#if guiNode.replace_template && !guiNode.exclude && !guiNode.replace_spine}
        <TextProperty label="Replacement Name" bind:value={guiNode.replace_template_name} originalValue={originalValues?.replace_template_name} />  
        <TextProperty label="Replacement Path" bind:value={guiNode.replace_template_path} originalValue={originalValues?.replace_template_path} />
      {/if}
      <ToggleProperty label="Replace with Spine" bind:value={guiNode.replace_spine} originalValue={originalValues?.replace_spine} disabled={guiNode.exclude || guiNode.replace_template} />
      {#if guiNode.replace_spine && !guiNode.exclude && !guiNode.replace_template}
        <TextProperty label="Spine Scene Name" bind:value={guiNode.replace_spine_name} originalValue={originalValues?.replace_spine_name} />  
        <TextProperty label="Spine Scene Path" bind:value={guiNode.replace_spine_path} originalValue={originalValues?.replace_spine_path} />
        <TextProperty label="Default Animation" bind:value={guiNode.replace_spine_default_animation} originalValue={originalValues?.replace_spine_default_animation} />
        <TextProperty label="Skin" bind:value={guiNode.replace_spine_skin} originalValue={originalValues?.replace_spine_skin} />
      {/if}
    </Properties>
    <Slice9Trim />
    <Actions title="Tools" collapseKey="guiNodeToolsCollapsed">
      <ActionButton label="Infer Properties from Figma" action="fixGUI" />
      <ActionButton label="Force Children on Screen" action="forceGUIChildrenOnScreen" />
      {#if $selectionState.meta?.canTryMatch}
        <ActionButton label="Fit Parent to This" action="matchGUINodeToGUIChild" />
        <ActionButton label="Fit to Parent" action="matchGUINodeToGUIParent" />
      {/if}
      {#if isFigmaFrameType(guiNode.figma_node_type) || isFigmaComponentType(guiNode.figma_node_type)}
        <ActionButton label="Resize to Screen" action="resizeGUIToScreen" />
      {/if}
      {#if isGUITextType(guiNode.type)}
        <ActionButton label="Re-read Text Style" action="fixGUIText" />
      {/if}
      {#if $selectionState.meta?.canPullSpriteNames}
        <ActionButton label="Pull Sprite Name from Atlas" action="pullSpriteNames" />
      {/if}
      {#if (isGUIBoxType(guiNode.type) || isGUITemplateType(guiNode.type)) && !isZeroVector(guiNode.slice9)}
        <ActionButton label="Refresh Slice 9" action="restoreSlice9" />
      {/if}
      {#if isFigmaComponentInstanceType(guiNode.figma_node_type)}
        <ActionButton label="Reset to Main Component" action="removeGUIOverrides" />
      {/if}
      {#if isFigmaComponentInstanceType(guiNode.figma_node_type) || isFigmaFrameType(guiNode.figma_node_type) || isFigmaComponentType(guiNode.figma_node_type)}
        <ActionButton label="Reset Tree to Main Components" action="removeGUITreeOverrides" />
      {/if}
      {#if guiNode.template && !guiNode.replace_template}
        <ActionButton label="Switch to Replace with Template" action="switchTemplatesToReplacement" />
      {/if}
      <ActionButton label="Pull Out Atlas" action="pullAtlasOutOfGUI" />
      <ActionButton label="Clone With Atlas" action="cloneWithAtlas" />
      <ActionButton label="Clear GUI Settings" action="removeGUI" />
    </Actions>
    <Actions title="Export" collapseKey="guiNodeActionsCollapsed">
      <ActionButton label="Export GUI" action="exportGUI" />
      <ActionButton label="Copy GUI" action="copyGUI" />
      <ActionButton label="Copy Node Ids (Scheme)" action="copyGUIScheme" />
      <ActionButton label="Export Used Atlases" action="exportGUIAtlases" />
      <ActionButton label="Export Bundle" action="exportBundle" />
      <ActionButton label="Export Bundle (On The Fly Atlas)" action="exportGeneratedAtlasBundle" />
      <ActionButton label="Export Bundle (Used Sprites Only)" action="exportBareBundle" />
      <ActionButton label="Export Bundle (Skip Templates)" action="exportBundleWithoutTemplates" />
    </Actions>
    <CustomExport />
    {#if $selectionState.layers.length}
      <Actions title="Atlas" collapseKey="layersActionsCollapsed">
        <ActionButton label="Create Atlas" action="createAtlas" />
      </Actions>
    {/if}
  </Page>
{/if}
