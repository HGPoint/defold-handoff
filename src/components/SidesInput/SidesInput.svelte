<!--
  @component
  Left, top, right and bottom inputs with an Apply button and a main component override.
  - `id` - Id of the first input, for the property label.
  - `value` - Sides.
  - `originalValue` - Main component value, if any.
  - `disabled` - Whether the inputs are disabled.
-->

<script lang="ts">
  import NumberInput from "components/NumberInput";
  import Override from "components/Override";
  import { vector4 } from "utilities/math";
  import { isValueOverridden } from "utilities/ui";

  export let id: string;
  export let value: Vector4 | undefined = vector4(0);
  export let originalValue: WithNull<Vector4> = null;
  export let disabled = false;

  let editedValue: Vector4 = copySides(value);

  function copySides(sides: Vector4 | undefined): Vector4 {
    return sides ? { ...sides } : vector4(0);
  }

  function onApplyClick() {
    value = { ...editedValue };
  }

  function refreshEditedValue(updatedValue: Vector4 | undefined) {
    editedValue = copySides(updatedValue);
  }

  $: refreshEditedValue(value);
</script>

<div
  class="widgetSlice9"
  class:widgetSlice9-is-overridden={isValueOverridden(value, originalValue)}>
    <span class="widgetComponentLabel">L:</span>
    <NumberInput
      {id}
      min={0}
      bind:value={editedValue.x}
      {disabled} />
    <span class="widgetComponentLabel">T:</span>
    <NumberInput
      min={0}
      bind:value={editedValue.y}
      {disabled} />
    <span class="widgetComponentLabel">R:</span>
    <NumberInput
      min={0}
      bind:value={editedValue.z}
      {disabled} />
    <span class="widgetComponentLabel">B:</span>
    <NumberInput
      min={0}
      bind:value={editedValue.w}
      {disabled} />
    <button
      class="widgetApply"
      {disabled}
      on:click={onApplyClick}>
        Apply
    </button>
    <Override bind:value={value} {originalValue} />
</div>
