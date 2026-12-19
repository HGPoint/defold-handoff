<!--
  @component
  Text property with a main component override.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Text.
  - `originalValue` - Main component value, if any.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts">
  import Property from "components/Property";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: string;
  export let originalValue: WithNull<string> = null;
  export let disabled = false;
</script>

<Property
  {label}
  {tip}
  bind:value
  {originalValue}
  let:id
  let:isOverridden>
    <input
      class="widgetInput"
      class:widgetInput-is-overridden={isOverridden}
      type="text"
      {id}
      bind:value
      {disabled} />
</Property>
