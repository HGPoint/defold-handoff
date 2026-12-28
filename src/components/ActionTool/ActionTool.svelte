<!--
  @component
  Action button that can be pinned; the pinned tool sends the same action.
  - `label` - Button label.
  - `action` - Plugin action to send.
  - `disabled` - Whether the button is disabled.
  - `pinnable` - Whether the tool can be pinned.
-->

<script lang="ts">
  import ActionButton from "components/ActionButton";
  import ToolPin from "components/ToolPin";
  import { postMessageToPlugin } from "utilities/ui";

  export let label: string;
  export let action: PluginRequestAction;
  export let disabled = false;
  export let pinnable = true;

  function onRun() {
    postMessageToPlugin(action);
  }
</script>

<div class="actionTool">
  <ActionButton {label} {action} {disabled} />
  {#if pinnable}
    <ToolPin id={action} {label} kind="action" {disabled} {onRun} />
  {/if}
</div>
