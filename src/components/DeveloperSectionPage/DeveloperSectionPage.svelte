<!--
  @component
  Developer page for the selected section.
-->

<script lang="ts">
  import ActionOptionButton from "components/ActionOptionButton";
  import ActionTool from "components/ActionTool";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import TextProperty from "components/TextProperty";
  import TextSetProperty from "components/TextSetProperty";
  import ToggleProperty from "components/ToggleProperty";
  import Tool from "components/Tool";
  import selectionState from "state/selection";
  import { postMessageToPlugin } from "utilities/ui";

  let { sections: [ section ] } = $selectionState;
  let lastSentUpdate = JSON.stringify(section);

  function shouldSendUpdate() {
    const sectionString = JSON.stringify(section);
    if (sectionString !== lastSentUpdate) {
      lastSentUpdate = sectionString;
      return true;
    }
    return false;
  }

  function updatePlugin(_updateProperties: WithNull<PluginSectionData>) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateSection", { section });
    }
  }

  function updateData(_selection: SelectionUIData) {
    ({ sections: [ section ] } = $selectionState);
    lastSentUpdate = JSON.stringify(section);
  }

  $: updateData($selectionState);
  $: updatePlugin(section);
</script>

{#if section}
  <Page>
    <Properties title="GUI" collapseKey="sectionGUIPropertiesCollapsed">
      <ToggleProperty label="Ignore Prefixes" tip="section.ignorePrefixes" bind:value={section.ignorePrefixes} />
      <TextSetProperty label="Layers" action="Add Layer" bind:value={section.layers} />
      <TextSetProperty label="Materials" action="Add Material" bind:value={section.materials} disabled={true} />
    </Properties>
    <Properties title="Atlases" collapseKey="sectionAtlasPropertiesCollapsed">
      <ToggleProperty label="Export Together" tip="section.exportTogether" bind:value={section.bundled} />
      <TextProperty label="Combine As" tip="section.combineAs" bind:value={section.jumbo} />
      <TextProperty label="Extension" tip="atlas.extension" bind:value={section.extension} />
      <ToggleProperty label="Leave Out of Bundles" tip="atlas.leaveOutOfBundles" bind:value={section.ignore} />
    </Properties>
    <Actions title="Tools" collapseKey="sectionToolsCollapsed">
      <ActionTool label="Tidy Up Atlases" action="fixAtlases" />
      <ActionTool label="Sort Atlases by Name" action="sortSectionAtlasesName" />
      <ActionTool label="Pack Atlases Tightly" action="packSectionAtlases" />
    </Actions>
    <Tool id="exportSection" label="Export" collapseKey="sectionActionsCollapsed">
      <Actions title="Export" collapseKey="sectionActionsCollapsed">
        <ActionTool label="Export Atlases" action="exportAtlases" />
        <ActionOptionButton label="Export Sprites at Scale" value={1} action="exportSprites" />
      </Actions>
    </Tool>
    <Actions title="Remove" collapseKey="sectionRemoveCollapsed">
      <ActionTool label="Clear Section Settings" action="removeSections" pinnable={false} />
      <ActionTool label="Unmark Atlases" action="removeAtlases" pinnable={false} />
    </Actions>
  </Page>
{/if}
