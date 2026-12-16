<!--
  @component
  Maintenance page with the page scan report and cleanup actions.
-->

<script lang="ts">
  import Button from "components/Button";
  import InfoProperty from "components/InfoProperty";
  import MaintenanceItemList from "components/MaintenanceItemList";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import maintenanceReportState from "state/maintenance";
  import { postMessageToPlugin } from "utilities/ui";

  const keepGUIAction = { label: "Keep GUI", onAction: (item: MaintenanceItemUIData) => onKeepClick(item, "gui") };
  const keepGameObjectAction = { label: "Keep Game Object", onAction: (item: MaintenanceItemUIData) => onKeepClick(item, "gameObject") };
  const unmarkAction = { label: "Unmark as Atlas", onAction: onUnmarkClick };

  function onScanClick() {
    postMessageToPlugin("scanFile");
  }

  function onCleanUpClick() {
    postMessageToPlugin("cleanUpLeftovers");
  }

  function onKeepClick(item: MaintenanceItemUIData, keep: "gui" | "gameObject") {
    postMessageToPlugin("keepNodeData", { maintenanceTarget: { layerId: item.id, keep } });
  }

  function onKeepEverywhereClick(keep: "gui" | "gameObject") {
    postMessageToPlugin("keepNodeDataEverywhere", { maintenanceTarget: { keep } });
  }

  function onUnmarkClick(item: MaintenanceItemUIData) {
    postMessageToPlugin("unmarkAtlasById", { maintenanceTarget: { layerId: item.id } });
  }

  $: report = $maintenanceReportState;
  $: leftoverCount = report ? report.leftovers.length + report.orphanOverrideCount : 0;
</script>

<Page>
  <Properties title="Current Page">
    <div class="propertiesButtonRow">
      <Button label={report ? "Scan Current Page Again" : "Scan Current Page"} onClick={onScanClick} />
    </div>
    {#if report}
      <InfoProperty label="Page" value={report.pageName} />
      <InfoProperty label="Layers with Data" value={report.scannedCount} />
    {:else}
      <div class="maintenanceNote">Scanning reads the current page only; nothing is changed. Switch pages to check another one. Select a layer to see its data.</div>
    {/if}
  </Properties>
  {#if report}
    <Properties title={`Leftovers (${leftoverCount})`}>
      <div class="maintenanceNote">
        Data nothing uses any more on this page: settings on layers that changed type, Slice 9 flags without helper layers, data from older plugin versions{report.orphanOverrideCount ? `, plus ${report.orphanOverrideCount} override copies of deleted instances (file-wide)` : ""}.
      </div>
      {#if report.leftovers.length}
        <MaintenanceItemList items={report.leftovers} />
      {/if}
      {#if leftoverCount}
        <div class="propertiesButtonRow">
          <Button label={`Clean Up ${leftoverCount} Leftovers`} onClick={onCleanUpClick} />
        </div>
      {/if}
    </Properties>
    <Properties title={`GUI and Game Object Settings (${report.bothNodeData.length})`}>
      <div class="maintenanceNote">Layers with both kinds of settings. Keep the one the layer is used as.</div>
      {#if report.bothNodeData.length}
        <MaintenanceItemList items={report.bothNodeData} actions={[ keepGUIAction, keepGameObjectAction ]} />
        <div class="propertiesButtonRow">
          <Button label="Keep GUI for All on Page" onClick={() => onKeepEverywhereClick("gui")} />
          <Button label="Keep Game Object for All on Page" onClick={() => onKeepEverywhereClick("gameObject")} />
        </div>
      {/if}
    </Properties>
    <Properties title={`Unused Atlases (${report.unusedAtlases.length})`}>
      <div class="maintenanceNote">Atlases no sprite instance in this file uses. The game may still use them directly.</div>
      {#if report.unusedAtlases.length}
        <MaintenanceItemList items={report.unusedAtlases} actions={[ unmarkAction ]} />
      {/if}
    </Properties>
    <Properties title={`Instances with Overrides (${report.overriddenInstances.length})`}>
      {#if report.overriddenInstances.length}
        <MaintenanceItemList items={report.overriddenInstances} />
      {/if}
    </Properties>
  {/if}
</Page>
