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
  import Property from "components/Property";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: T;
  export let options: Record<string, T>;
  export let originalValue: WithNull<T> = null;
  export let disabled = false;

  $: originalLabel = Object.keys(options).find(key => options[key] === originalValue);
</script>

<Property
  {label}
  {tip}
  bind:value
  {originalValue}
  displayValue={originalLabel}
  let:id let:isOverridden>
    <select
      class="widgetSelect"
      class:widgetSelect-is-overridden={isOverridden}
      {id}
      bind:value
      {disabled}>
        {#each Object.keys(options) as key (key)}
        <option value={options[key]}>{key}</option>
        {/each}
    </select>
</Property>
