<!--
  @component
  Wrapper of a section that can be pinned; the pinned tool opens the section and scrolls to it.
  - `id` - Tool id.
  - `label` - Name shown in the pinned bar.
  - `collapseKey` - Collapse key of the wrapped section.
  - `pinnable` - Whether the tool can be pinned.
-->

<script lang="ts">
  import ToolPin from "components/ToolPin";
  import uiState from "state/ui";
  import { onDestroy, tick } from "svelte";
  import { revealSection } from "utilities/sectionReveal";

  export let id: ToolSectionId;
  export let label: string;
  export let collapseKey: UICollapseKey;
  export let pinnable = true;

  let section: WithNull<HTMLElement> = null;
  let stopReveal: WithNull<() => void> = null;

  function endReveal() {
    stopReveal?.();
    stopReveal = null;
  }

  function startReveal() {
    endReveal();
    if (section) {
      stopReveal = revealSection(section);
    }
  }

  function onRun() {
    $uiState[collapseKey] = false;
    tick()
      .then(startReveal)
      .catch(console.error);
  }

  onDestroy(endReveal);
</script>

<div class="tool" bind:this={section}>
  {#if pinnable}
    <ToolPin {id} {label} kind="section" {onRun} />
  {/if}
  <slot />
</div>
