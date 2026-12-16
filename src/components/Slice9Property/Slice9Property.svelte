<!--
  @component
  Slice 9 property with a switch in its label row between the regular border inputs and the visual editor.
  - `value` - Slice 9 borders.
  - `originalValue` - Main component value, if any.
  - `imageLabel` - Alternative text of the editor's sprite image.
  - `isEditorShown` - Whether the visual editor is shown instead of the regular inputs.
  - `disabled` - Whether the property is disabled.
-->

<script lang="ts">
  import PropertyLabel from "components/PropertyLabel";
  import SidesInput from "components/SidesInput";
  import Slice9Editor from "components/Slice9Editor";
  import ViewSwitch from "components/ViewSwitch";
  import { vector4 } from "utilities/math";
  import { SLICE9_VIEW_OPTIONS, isSlice9EditorView, resolveSlice9View } from "utilities/slice9View";
  import { generateRandomId, isValueOverridden } from "utilities/ui";

  export let value: Vector4 | undefined = vector4(0);
  export let originalValue: WithNull<Vector4> = null;
  export let imageLabel: string;
  export let isEditorShown: boolean;
  export let disabled = false;

  const id = generateRandomId();

  function onViewChange(view: string) {
    isEditorShown = isSlice9EditorView(view);
  }

  $: view = resolveSlice9View(isEditorShown);
</script>

<PropertyLabel
  {id}
  label="Slice 9"
  isOverridden={isValueOverridden(value, originalValue)}>
    <svelte:fragment slot="controls">
      <ViewSwitch
        label="Slice 9 View"
        options={SLICE9_VIEW_OPTIONS}
        value={view}
        onChange={onViewChange} />
    </svelte:fragment>
</PropertyLabel>
{#if isEditorShown}
  <Slice9Editor
    {id}
    label={imageLabel}
    bind:value={value}
    {disabled} />
{:else}
  <SidesInput
    {id}
    bind:value={value}
    {originalValue}
    {disabled} />
{/if}
