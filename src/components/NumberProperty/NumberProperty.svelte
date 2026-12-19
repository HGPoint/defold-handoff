<!--
  @component
  Number property with a main component override.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Number.
  - `originalValue` - Main component value, if any.
  - `disabled` - Whether the property is disabled.
  - `min` - Minimum value.
-->

<script lang="ts">
  import NumberInput from "components/NumberInput";
  import Property from "components/Property";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: number;
  export let originalValue: WithNull<number> = null;
  export let disabled = false;
  export let min: number = 0;
</script>

<Property
  {label}
  {tip}
  bind:value
  {originalValue}
  highlightsContainer
  let:id>
    <NumberInput
      {id}
      {min}
      {disabled}
      bind:value={value} />
</Property>
