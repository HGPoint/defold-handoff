<!--
  @component
  Compact segmented switch between views, shown as icon buttons (fits a property label row).
  - `label` - Accessible name of the switch.
  - `options` - Views to switch between.
  - `value` - Current view.
  - `onChange` - Called with the chosen view.
  - `disabled` - Whether the switch is disabled.
-->

<script lang="ts">
  export let label: string;
  export let options: ViewSwitchOption[];
  export let value: string;
  export let onChange: (value: string) => void;
  export let disabled = false;

  function isOptionSelected(option: ViewSwitchOption, selectedValue: string): boolean {
    return option.value === selectedValue;
  }

  function onOptionClick(option: ViewSwitchOption) {
    if (!isOptionSelected(option, value)) {
      onChange(option.value);
    }
  }
</script>

<div
  class="viewSwitch"
  role="group"
  aria-label={label}>
    {#each options as option (option.value)}
      <button
        class="viewSwitchButton"
        class:viewSwitchButton-is-selected={isOptionSelected(option, value)}
        type="button"
        title={option.label}
        aria-label={option.label}
        aria-pressed={isOptionSelected(option, value)}
        {disabled}
        on:click={() => onOptionClick(option)}>
          <svg
            class="viewSwitchIcon"
            viewBox="0 0 12 12"
            aria-hidden="true">
              <path d={option.iconPath} />
          </svg>
      </button>
    {/each}
</div>
