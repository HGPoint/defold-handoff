<script lang="ts">
  import ActionButton from "components/ActionButton";
  import ActionOptionButton from "components/ActionOptionButton";
  import Actions from "components/Actions";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import TextProperty from "components/TextProperty";
  import TextSetProperty from "components/TextSetProperty";
  import ToggleProperty from "components/ToggleProperty";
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
  }

  $: updateData($selectionState);
  $: updatePlugin(section);
</script>

{#if section}
  <Page>
    <Properties title="GUI" collapseKey="sectionGUIPropertiesCollapsed">
      <ToggleProperty label="Plain Ids (No Instance Prefix)" bind:value={section.ignorePrefixes} />
      <TextSetProperty label="Layers" action="Add Layer" bind:value={section.layers} />
      <TextSetProperty label="Materials" action="Add Material" bind:value={section.materials} disabled={true} />
    </Properties>
    <Properties title="Atlases" collapseKey="sectionAtlasPropertiesCollapsed">
      <ToggleProperty label="Always Export Together" bind:value={section.bundled} />
      <TextProperty label="Combine into One Atlas Named" bind:value={section.jumbo} />
      <TextProperty label="Atlas File Extension" bind:value={section.extension} />
      <ToggleProperty label="Leave Out of Bundles" bind:value={section.ignore} />
    </Properties>
    <Actions title="Tools" collapseKey="sectionToolsCollapsed">
      <ActionButton label="Tidy Up Atlases" action="fixAtlases" />
      <ActionButton label="Sort Atlases by Name" action="sortSectionAtlasesName" />
      <ActionButton label="Pack Atlases Tightly" action="packSectionAtlases" />
      <ActionButton label="Clear Section Settings" action="removeSections" />
      <ActionButton label="Unmark Atlases" action="removeAtlases" />
    </Actions>
    <Actions title="Export" collapseKey="sectionActionsCollapsed">
      <ActionButton label="Export Atlases" action="exportAtlases" />
      <ActionOptionButton label="Export Sprites at Scale" value={1} action="exportSprites" />
    </Actions>
  </Page>
{/if}