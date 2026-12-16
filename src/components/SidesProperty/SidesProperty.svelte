<!--
  @component
  Left, top, right and bottom property with a main component override.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Sides.
  - `originalValue` - Main component value, if any.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts">
  import PropertyLabel from "components/PropertyLabel";
  import SidesInput from "components/SidesInput";
  import { vector4 } from "utilities/math";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: Vector4 | undefined = vector4(0);
  export let originalValue: WithNull<Vector4> = null;
  export let disabled = false;

  const id = generateRandomId();
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  isOverridden={isValueOverridden(value, originalValue)} />
<SidesInput
  {id}
  bind:value={value}
  {originalValue}
  {disabled} />
