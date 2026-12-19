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
  import Property from "components/Property";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: number;
  export let disabled = false;
  export let originalValue: WithNull<number> = null;
  export let min: number = 0;

  let editedValue: number = value;

  function onApplyClick() {
    value = editedValue;
  }

  function refreshEditedValue(updatedValue: number) {
    editedValue = updatedValue;
  }

  $: refreshEditedValue(value);
</script>

<Property
  {label}
  {tip}
  bind:value
  {originalValue}
  containerClass="widgetScale" highlightsContainer
  let:id>
    <NumberInput
      {id}
      {min}
      {disabled}
      bind:value={editedValue} />
    <button
      class="widgetApply"
      {disabled}
      on:click={onApplyClick}>
        Apply
    </button>
</Property>
