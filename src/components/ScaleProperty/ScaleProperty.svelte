<!--
  @component
  Scale factor property with a main component override.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Scale factor.
  - `disabled` - Whether the property is disabled.
  - `originalValue` - Main component value, if any.
  - `min` - Minimum value.
-->

<script lang="ts">
  import NumberInput from "components/NumberInput";
  import Override from "components/Override";
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: number;
  export let disabled = false;
  export let originalValue: WithNull<number> = null;
  export let min: number = 0;

  const id = generateRandomId();

  let editedValue: number = value;

  function onApplyClick() {
    value = editedValue;
  }

  function refreshEditedValue(updatedValue: number) {
    editedValue = updatedValue;
  }

  $: refreshEditedValue(value);
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  isOverridden={isValueOverridden(value, originalValue)} />
<div
  class="widgetScale"
  class:widgetScale-is-overridden={isValueOverridden(value, originalValue)}>
    <NumberInput
      {id}
      {min}
      {disabled}
      bind:value={value} />
    <button
      class="widgetApply"
      {disabled}
      on:click={onApplyClick}>
        Apply
    </button>
    <Override bind:value={value} {originalValue} />
</div>
