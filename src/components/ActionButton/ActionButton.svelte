<!--
  @component
  Button that sends a plugin action.
  - `label` - Button label.
  - `action` - Plugin action to send.
  - `disabled` - Whether the button is disabled.
-->

<script lang="ts">
  import Button from "components/Button";
  import { postMessageToPlugin } from "utilities/ui";

  export let label: string;
  export let action: PluginRequestAction;
  export let disabled = false;

  function onClick() {
    postMessageToPlugin(action);
  }
</script>

<Button {label} {disabled} {onClick} />
