<!--
  @component
  Read-only text property.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Value to show.
-->

<script lang="ts">
  import PropertyLabel from "components/PropertyLabel";
  import type { PropertyTipKey } from "utilities/tips";
  import { generateRandomId } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: string | number;

  const id = generateRandomId();
</script>

<PropertyLabel
  {id}
  {label}
  {tip} />
<div class="widgetContainer">
  <input
    class="widgetInput"
    type="text"
    {id}
    {value}
    readonly />
</div>
