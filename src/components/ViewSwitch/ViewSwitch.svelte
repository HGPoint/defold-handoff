<!--
  @component
  Compact on/off toggle between two views, shown as a checkbox with a text label (fits a property label row).
  - `label` - Toggle text, naming the view shown when checked.
  - `checked` - Whether the view named by the label is shown.
  - `onChange` - Called with the new checked state.
  - `disabled` - Whether the toggle is disabled.
-->

<script lang="ts">
  import { generateRandomId } from "utilities/ui";

  export let label: string;
  export let checked: boolean;
  export let onChange: (checked: boolean) => void;
  export let disabled = false;

  const id = generateRandomId();

  function onInputChange(event: Event & { currentTarget: HTMLInputElement }) {
    const isChecked = event.currentTarget.checked;
    onChange(isChecked);
  }
</script>

<input
  {id}
  class="viewSwitchInput"
  type="checkbox"
  {checked}
  {disabled}
  on:change={onInputChange} />
<label for={id} class="viewSwitch">
  {label}
</label>
