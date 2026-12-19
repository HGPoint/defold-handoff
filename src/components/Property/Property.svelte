<!--
  @component
  Property row: label, widget slot and main component override. The slot gets `id` for its control and `isOverridden` to mark its widget.
  - `label` - Property label.
  - `tip` - Tooltip key.
  - `value` - Current value; bound, so Restore can write it back.
  - `originalValue` - Main component value, if any.
  - `displayValue` - Main component value as text for Override; formatted from the value if omitted.
  - `containerClass` - Class of the row; marked with its `-is-overridden` variant.
  - `highlightsContainer` - Whether the whole row, not just the widget, is marked when overridden.
-->

<script lang="ts" generics="T extends PluginGUINodeData[keyof PluginGUINodeData]">
  import Override from "components/Override";
  import PropertyLabel from "components/PropertyLabel";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let label: string;
  export let tip: WithNull<PropertyTipKey> = null;
  export let value: WithNull<T>;
  export let originalValue: WithNull<T> = null;
  export let displayValue: string | undefined = undefined;
  export let containerClass = "widgetContainer";
  export let highlightsContainer = false;

  const id = generateRandomId();

  $: isOverridden = isValueOverridden(value, originalValue);
  $: overriddenContainerClass = highlightsContainer && isOverridden ? `${containerClass}-is-overridden` : "";
</script>

<PropertyLabel
  {id}
  {label}
  {tip}
  {isOverridden} />
<div class="{containerClass} {overriddenContainerClass}">
  <slot {id} {isOverridden} />
  <Override
    bind:value={value}
    {originalValue}
    {displayValue} />
</div>
