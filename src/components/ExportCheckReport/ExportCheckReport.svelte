<!--
  @component
  Overlay with the export check report. Stays open while its items are selected one by one, until it is closed.
-->

<script lang="ts">
  import Button from "components/Button";
  import MaintenanceItemList from "components/MaintenanceItemList";
  import exportCheckReportState from "state/exportCheck";

  function closeReport() {
    $exportCheckReportState = null;
  }

  function onWindowKeyDown(event: KeyboardEvent) {
    if (report && event.key === "Escape") {
      closeReport();
    }
  }

  function focusOnMount(element: HTMLElement) {
    element.focus();
  }

  $: report = $exportCheckReportState;
</script>

<svelte:window on:keydown={onWindowKeyDown} />

{#if report}
  <div class="exportCheckOverlay">
    <div
      class="exportCheckPanel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exportCheckHeading"
      tabindex="-1"
      use:focusOnMount>
        <div class="exportCheckHeader">
          <div id="exportCheckHeading" class="exportCheckHeading">Check: {report.names}</div>
          <Button label="Close" onClick={closeReport} />
        </div>
        <div class="exportCheckContent">
          {#if !report.groups.length}
            <div class="maintenanceNote">No problems found.</div>
          {/if}
          {#each report.groups as group (group.kind)}
            <div class="exportCheckTitle">{group.title} ({group.items.length})</div>
            <div class="maintenanceNote">{group.note}</div>
            <MaintenanceItemList items={group.items} />
          {/each}
        </div>
    </div>
  </div>
{/if}
