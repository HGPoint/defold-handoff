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
  import Property from "components/Property";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: Vector4;
  export let originalValue: WithNull<Vector4> = null;
  export let disabled = false;
</script>

<Property
  {label}
  {tip}
  bind:value
  {originalValue}
  containerClass="widgetLayerPosition"
  highlightsContainer
  let:id>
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
</Property>
