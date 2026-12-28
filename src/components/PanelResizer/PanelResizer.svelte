<!--
  @component
  Buttons that make the panel shorter or taller. Not a drag handle: Figma stops sending mouse events once the cursor leaves the plugin window.
-->

<script lang="ts">
  import { MINIMUM_PANEL_HEIGHT, PANEL_HEIGHT_STEP } from "config/constants";
  import panelHeightState from "state/panelHeight";
  import { limitPanelHeight } from "utilities/panelHeight";
  import { postMessageToPlugin } from "utilities/ui";

  let windowHeight = window.innerHeight;

  function changeHeight(difference: number) {
    const panelHeight = limitPanelHeight(windowHeight + difference, window.screen.availHeight);
    $panelHeightState = panelHeight;
    postMessageToPlugin("resizePanel", { panelHeight });
  }

  function onShorterClick() {
    changeHeight(-PANEL_HEIGHT_STEP);
  }

  function onTallerClick() {
    changeHeight(PANEL_HEIGHT_STEP);
  }
</script>

<svelte:window bind:innerHeight={windowHeight} />
<div class="panelResizer" role="group" aria-label="Panel Height">
  <button
    type="button"
    aria-label="Shorter Panel"
    title="Shorter Panel"
    disabled={windowHeight <= MINIMUM_PANEL_HEIGHT}
    on:click={onShorterClick}>
      −
  </button>
  <button
    type="button"
    aria-label="Taller Panel"
    title="Taller Panel"
    on:click={onTallerClick}>
      +
  </button>
</div>
