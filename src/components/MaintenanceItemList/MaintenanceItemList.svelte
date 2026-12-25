<!--
  @component
  List of scanned layers with per-item actions.
  - `items` - Layers to list.
  - `actions` - Buttons shown for each layer.
-->

<script lang="ts">
  import Button from "components/Button";
  import { postMessageToPlugin } from "utilities/ui";

  export let items: MaintenanceItemUIData[];
  export let actions: { label: string, onAction: (item: MaintenanceItemUIData) => void }[] = [];

  function onItemClick(item: MaintenanceItemUIData) {
    postMessageToPlugin("selectLayerById", { maintenanceTarget: { layerId: item.id } });
  }
</script>

<ul class="maintenanceList">
  {#each items as item (item.id + item.detail)}
    <li class="maintenanceItem">
      <button class="maintenanceItemLink" on:click={() => onItemClick(item)}>
        <span class="maintenanceItemName">{item.name}</span>
        <span class="maintenanceItemDetail">{item.pageName ? `${item.detail} · ${item.pageName}` : item.detail}</span>
      </button>
      {#each actions as action (action.label)}
        <Button label={action.label} onClick={() => action.onAction(item)} />
      {/each}
    </li>
  {/each}
</ul>
