<script lang="ts" generics="T extends PluginGUINodeData[keyof PluginGUINodeData]">
  import { copyOverrideValue, formatOverrideValue, isValueOverridden } from "utilities/ui";

  export let value: WithNull<T>;
  export let originalValue: WithNull<T>;
  export let displayValue: string | undefined = undefined;

  function restoreValue() {
    if (originalValue !== null && originalValue !== undefined) {
      value = copyOverrideValue(originalValue);
    }
  }

  $: originalDisplayValue = displayValue ?? formatOverrideValue(originalValue);
</script>

{#if isValueOverridden(value, originalValue)}
  <button
    class="restoreButton"
    title={`Restore main component value: ${originalDisplayValue}`}
    on:click={restoreValue}>
      Restore
  </button>
  <span class="originalValue">
    {originalDisplayValue}
  </span>
{/if}
