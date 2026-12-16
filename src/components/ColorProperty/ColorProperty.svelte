<!--
  @component
  Color property with a color picker.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - RGBA color.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts">
  import PropertyLabel from "components/PropertyLabel";
  import { convertHexToRGBA, convertRGBAToHex } from "utilities/color";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: Vector4;
  export let disabled = false;

  const id = generateRandomId();

  $: color = convertRGBAToHex(value);

  function onChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const color = input.value;
    value = convertHexToRGBA(color);
  }
</script>

<PropertyLabel
  {id}
  {label}
  {tip} />
<input
  class="widgetColor"
  type="color"
  {id}
  value={color}
  on:change={onChange}
  {disabled} />
