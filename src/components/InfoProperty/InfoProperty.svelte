<script lang="ts">
  import { generateRandomId } from "utilities/ui";

  export let label: string;
  export let value: string | number;

  const id = generateRandomId();
</script>

<label
  class="widgetLabel"
  for={id}>
    {label}
</label>
<div class="widgetContainer">
  <input
    class="widgetInput"
    type="text"
    {id}
    {value}
    readonly />
</div>
