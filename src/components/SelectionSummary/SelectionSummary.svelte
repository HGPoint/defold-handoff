<!--
  @component
  Name and kind of the selected layer, or how many are selected.
  - `summary` - Selection summary.
-->

<script lang="ts">
  export let summary: SelectionSummaryData;
</script>

<span class="selectionSummary" title={summary.title}>
  <span class="selectionSummaryTitle">{summary.title}</span>
  {#if summary.detail}
    <span class="selectionSummaryDetail">{summary.detail}</span>
  {/if}
</span>
