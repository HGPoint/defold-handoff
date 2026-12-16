<!--
  @component
  Maintenance mode: shows the layer or file page.
-->

<script lang="ts">
  import MaintenanceFilePage from "components/MaintenanceFilePage";
  import MaintenanceLayerPage from "components/MaintenanceLayerPage";
  import selectionState from "state/selection";
</script>

{#if $selectionState}
  {#if $selectionState.meta?.inspection}
    <MaintenanceLayerPage />
  {:else}
    <MaintenanceFilePage />
  {/if}
{/if}
