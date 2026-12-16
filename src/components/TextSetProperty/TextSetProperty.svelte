<!--
  @component
  Editable list of named entries.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `action` - Add button label.
  - `value` - Entries.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts">
  import Button from "components/Button";
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let action: string;
  export let value: { id: string, name: string }[];
  export let disabled = false;

  const id = generateRandomId();

  function addValue() {
    const valueId = generateRandomId();
    value = [ ...value, { id: valueId, name: "" } ];
  }

  function removeValue(index: number) {
    value = value.filter((itemValue, itemIndex) => index !== itemIndex);
  }

  function onAddClick() {
    addValue();
  }

  function onRemoveClick(index: number) {
    removeValue(index);
  }

  $: labelControlId = value[0] ? `${id}-0` : null;
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  controlId={labelControlId} />
<div class="widgetTextSet">
  {#each value as setValue, index (setValue.id)}
    <div class="widgetTextSetItem">
      <input
        class="widgetInput"
        type="text"
        id={`${id}-${index}`}
        bind:value={setValue.name}
        {disabled} />
      <Button label="Remove" {disabled} onClick={() => { onRemoveClick(index); }} />
    </div>
  {/each}
  <Button label={action} {disabled} onClick={onAddClick} />
</div>
