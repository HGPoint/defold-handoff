<!--
  @component
  X and y position property with a main component override.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Position.
  - `originalValue` - Main component value, if any.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts">
  import NumberInput from "components/NumberInput";
  import Override from "components/Override";
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: Vector4;
  export let originalValue: WithNull<Vector4> = null;
  export let disabled = false;

  const id = generateRandomId();
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  isOverridden={isValueOverridden(value, originalValue)} />
<div
  class="widgetLayerPosition"
  class:widgetTransformation-is-overridden={isValueOverridden(value, originalValue)}>
    <span class="widgetComponentLabel">X:</span>
    <NumberInput
      {id}
      bind:value={value.x}
      disabled={true} />
    <span class="widgetComponentLabel">Y:</span>
    <NumberInput
      bind:value={value.y}
      disabled={true} />
    <span class="widgetComponentLabel">Z:</span>
    <NumberInput
      bind:value={value.z}
      {disabled} />
    <Override bind:value={value} {originalValue} />
</div>
