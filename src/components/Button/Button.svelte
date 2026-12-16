<!--
  @component
  Plain button.
  - `label` - Button label.
  - `onClick` - Click handler.
  - `disabled` - Whether the button is disabled.
-->

<script lang="ts">
  export let label: string;
  export let onClick: () => void;
  export let disabled = false;
</script>

<button on:click={onClick} {disabled}>{label}</button>

