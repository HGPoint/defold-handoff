<!--
  @component
  Maintenance page with the selected layer's plugin data and overrides.
-->

<script lang="ts">
  import Button from "components/Button";
  import InfoProperty from "components/InfoProperty";
  import Page from "components/Page";
  import Properties from "components/Properties";
  import selectionState from "state/selection";
  import { postMessageToPlugin } from "utilities/ui";

  function onRemoveClick(entry: PluginDataEntryUIData) {
    postMessageToPlugin("removeLayerPluginData", { maintenanceTarget: { key: entry.key } });
  }

  function onResetClick(override: OverrideEntryUIData) {
    postMessageToPlugin("resetGUINodeOverride", { maintenanceTarget: { key: override.key } });
  }

  function onKeepClick(keep: "gui" | "gameObject") {
    if (inspection) {
      postMessageToPlugin("keepNodeData", { maintenanceTarget: { layerId: inspection.id, keep } });
    }
  }

  $: inspection = $selectionState.meta?.inspection;
  $: removeSuffix = inspection && inspection.selectedCount > 1 ? ` from ${inspection.selectedCount} Layers` : "";
</script>

{#if inspection}
  <Page>
    <Properties title="Layer">
      <InfoProperty label="Name" value={inspection.name} />
      <InfoProperty label="Type" value={inspection.type} />
      {#if inspection.selectedCount > 1}
        <div class="maintenanceNote">{inspection.selectedCount} layers selected. The data shown is the first one's; Remove buttons apply to all of them.</div>
      {/if}
    </Properties>
    {#if inspection.hasBothNodeData}
      <Properties title="GUI and Game Object Settings">
        <div class="maintenanceNote">This layer has both kinds of settings. Keep the one it is used as.</div>
        <div class="propertiesButtonRow">
          <Button label="Keep GUI" onClick={() => onKeepClick("gui")} />
          <Button label="Keep Game Object" onClick={() => onKeepClick("gameObject")} />
        </div>
      </Properties>
    {/if}
    <Properties title={`Plugin Data (${inspection.entries.length})`}>
      {#if !inspection.entries.length}
        <div class="maintenanceNote">This layer holds no plugin data.</div>
      {/if}
      {#each inspection.entries as entry (entry.key)}
        <div class="maintenanceEntry">
          <div class="maintenanceEntryHeader">
            <span>{entry.label}</span>
            {#if entry.inherited}
              <span class="maintenanceTag">From main component</span>
            {/if}
          </div>
          <pre class="maintenanceValue">{entry.value}</pre>
          {#if !entry.inherited}
            <Button label={`Remove${removeSuffix}`} onClick={() => onRemoveClick(entry)} />
          {/if}
        </div>
      {/each}
    </Properties>
    {#if inspection.isInstance}
      <Properties title={`Overrides (${inspection.overrides.length})`}>
        {#if !inspection.overrides.length}
          <div class="maintenanceNote">This instance follows its main component's GUI settings.</div>
        {/if}
        {#each inspection.overrides as override (override.key)}
          <div class="maintenanceEntry">
            <div class="maintenanceEntryHeader"><span>{override.label}</span></div>
            <div class="maintenanceOverride">{override.value} <span class="maintenanceTag">main: {override.mainValue}</span></div>
            <Button label="Reset to Main Component" onClick={() => onResetClick(override)} />
          </div>
        {/each}
      </Properties>
    {/if}
  </Page>
{/if}
