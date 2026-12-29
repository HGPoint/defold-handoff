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
  import Property from "components/Property";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: WithNull<boolean>;
  export let originalValue: WithNull<boolean> = null;
  export let disabled: WithNull<boolean> = false;

  function onChange(event: Event & { currentTarget: HTMLInputElement }) {
    value = event.currentTarget.checked;
  }
</script>

<!-- Not bind:checked: it writes false into a mixed (null) value as soon as it is shown. -->
<Property
  {label}
  {tip}
  bind:value
  {originalValue}
  let:id
  let:isOverridden>
    <input
      class="widgetCheckbox"
      class:widgetCheckbox-is-overridden={isOverridden}
      type="checkbox"
      {id}
      checked={!!value}
      indeterminate={value === null}
      on:change={onChange}
      {disabled} />
</Property>
