<!--
  @component
  Bundle settings for the selected section.
-->

<script lang="ts">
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

  function updatePlugin(_updatedSection: PluginSectionData) {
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
  <ToggleProperty label="Leave Out of Bundles" tip="atlas.leaveOutOfBundles" bind:value={section.ignore} />
{/if}
