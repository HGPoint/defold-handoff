<script lang="ts">
  import Override from "components/Override";
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: string;
  export let originalValue: WithNull<string> = null;
  export let disabled = false;

  const id = generateRandomId();
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  isOverridden={isValueOverridden(value, originalValue)} />
<div class="widgetContainer">
  <input
    class="widgetInput"
    class:widgetInput-is-overridden={isValueOverridden(value, originalValue)}
    type="text"
    {id}
    bind:value
    {disabled} />
  <Override bind:value={value} {originalValue} />
</div>
