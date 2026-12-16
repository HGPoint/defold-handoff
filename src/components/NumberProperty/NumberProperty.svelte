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
  import Override from "components/Override";
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: number;
  export let originalValue: WithNull<number> = null;
  export let disabled = false;
  export let min: number = 0;

  const id = generateRandomId();
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  isOverridden={isValueOverridden(value, originalValue)} />
<div
  class="widgetContainer"
  class:widgetContainer-is-overridden={isValueOverridden(value, originalValue)}>
    <NumberInput
      {id}
      {min}
      {disabled}
      bind:value={value} />
    <Override bind:value={value} {originalValue} />
</div>
