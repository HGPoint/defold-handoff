<!--
  @component
  Checkbox property with a main component override.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Checked state, or null when mixed.
  - `originalValue` - Main component value, if any.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts">
  import Override from "components/Override";
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: WithNull<boolean>;
  export let originalValue: WithNull<boolean> = null;
  export let disabled: WithNull<boolean> = false;

  const id = generateRandomId();
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  isOverridden={isValueOverridden(value, originalValue)} />
<div class="widgetContainer">
  <input
    class="widgetCheckbox"
    class:widgetCheckbox-is-overridden={isValueOverridden(value, originalValue)}
    type="checkbox"
    {id}
    bind:checked={value}
    indeterminate={value === null}
    {disabled} />
  <Override bind:value={value} {originalValue} />
</div>
