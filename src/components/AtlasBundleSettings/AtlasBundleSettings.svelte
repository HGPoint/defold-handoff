<script lang="ts">
  import PropertyTip from "components/PropertyTip";
  import ToggleProperty from "components/ToggleProperty";
  import selectionState from "state/selection";
  import { postMessageToPlugin } from "utilities/ui";

  let { atlases: [ atlas ] } = $selectionState;
  let lastSentUpdate = JSON.stringify(atlas);

  function shouldSendUpdate() {
    const atlasString = JSON.stringify(atlas);
    if (atlasString !== lastSentUpdate) {
      lastSentUpdate = atlasString;
      return true;
    }
    return false;
  }

  function updatePlugin(_updatedAtlas: PluginAtlasData) {
    if (shouldSendUpdate()) {
      postMessageToPlugin("updateAtlas", { atlas });
    }
  }

  function updateData(_selection: SelectionUIData) {
    ({ atlases: [ atlas ] } = $selectionState);
    lastSentUpdate = JSON.stringify(atlas);
  }

  $: updateData($selectionState);
  $: updatePlugin(atlas);
</script>

{#if atlas}
  <ToggleProperty label="Leave Out of Bundles" bind:value={atlas.ignore}>
    <PropertyTip>
      The atlas is not exported with bundles or used-atlas exports. Use it for atlases the game already has.
    </PropertyTip>
  </ToggleProperty>
{/if}
