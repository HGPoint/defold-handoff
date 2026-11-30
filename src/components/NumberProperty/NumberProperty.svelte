<script lang="ts">
  import NumberInput from "components/NumberInput";
  import Override from "components/Override";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let value: number;
  export let originalValue: WithNull<number> = null;
  export let disabled = false;
  export let min: number = 0;

  const id = generateRandomId();
</script>

<label
  class="widgetLabel"
  class:widgetLabel-is-overridden={isValueOverridden(value, originalValue)}
  for={id}>
    {label}
</label>
<div
  class="widgetContainer"
  class:widgetContainer-is-overridden={isValueOverridden(value, originalValue)}>
    <NumberInput
      {id}
      {min}
      {disabled}
      bind:value={value} />
    <Override bind:value={value} {originalValue} />
    <slot />
</div>