<!--
  @component
  Width and height property.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Size.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts">
  import NumberInput from "components/NumberInput";
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: Vector4;
  export let disabled = false;

  const id = generateRandomId();
</script>

<PropertyLabel
  {id}
  {label}
  {tip} />
<div class="widgetDimensions">
  <span class="widgetComponentLabel">W:</span>
  <NumberInput
    {id}
    min={0}
    bind:value={value.x}
    {disabled} />
  <span class="widgetComponentLabel">H:</span>
  <NumberInput
    min={0}
    bind:value={value.y}
    {disabled} />
</div>
