<!--
  @component
  Read-only text property.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Value to show.
-->

<script lang="ts">
  import Property from "components/Property";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: string | number;
</script>

<Property
  {label}
  {tip}
  {value}
  let:id>
    <input
      class="widgetInput"
      type="text"
      {id}
      {value}
      readonly />
</Property>
