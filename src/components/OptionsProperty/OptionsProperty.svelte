<!--
  @component
  Dropdown property with a main component override.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Selected option value.
  - `options` - Option values by label.
  - `originalValue` - Main component value, if any.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts" generics="T extends PluginGUINodeData[keyof PluginGUINodeData]">
  import Override from "components/Override";
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: T;
  export let options: Record<string, T>;
  export let originalValue: WithNull<T> = null;
  export let disabled = false;

  const id = generateRandomId();

  $: originalLabel = Object.keys(options).find(key => options[key] === originalValue);
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  isOverridden={isValueOverridden(value, originalValue)} />
<div class="widgetContainer">
  <select
    class="widgetSelect"
    class:widgetSelect-is-overridden={isValueOverridden(value, originalValue)}
    {id}
    bind:value
    {disabled}>
      {#each Object.keys(options) as key (key)}
      <option value={options[key]}>{key}</option>
      {/each}
  </select>
  <Override bind:value={value} {originalValue} displayValue={originalLabel} />
</div>
