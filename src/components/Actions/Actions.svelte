<!--
  @component
  Collapsible panel of action buttons. Collapsed buttons stay mounted, so pinned ones keep working.
  - `title` - Panel title.
  - `collapseKey` - UI state key that remembers whether the panel is collapsed.
-->

<script lang="ts">
  import { SECTION_TITLE_ATTRIBUTE } from "config/constants";
  import uiState from "state/ui";

  export let title = "Actions";
  export let collapseKey: UICollapseKey | undefined = undefined;

  function onCollapseClick() {
    if (collapseKey) {
      $uiState[collapseKey] = !$uiState[collapseKey];
    }
  }

  $: isCollapsed = !!collapseKey && !!$uiState[collapseKey];
  $: titleAttributes = { [SECTION_TITLE_ATTRIBUTE]: title };
</script>

<section class="actions" {...titleAttributes}>
  <header class="sectionHeader">
    {#if collapseKey}
      <button
        class="sectionToggle"
        on:click={onCollapseClick}
        class:sectionToggle-is-collapsed={$uiState[collapseKey]}>
          {title}
      </button>
    {:else}
      {title}
    {/if}
  </header>
  <div class="actionsContent" class:actionsContent-is-collapsed={isCollapsed}>
    <slot />
  </div>
</section>
