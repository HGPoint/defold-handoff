<!--
  @component
  Visual slice 9 border editor over the sprite image. Renders no label of its own: pair it with a property label.
  - `id` - Id of the first input, for the property label.
  - `value` - Slice 9 borders.
  - `label` - Alternative text of the sprite image.
  - `disabled` - Whether the editor is disabled.
-->

<script lang="ts">
  import NumberInput from "components/NumberInput";
  import imageState from "state/image";
  import { vector4 } from "utilities/math";
  import { generateRandomId } from "utilities/ui";

  export let id: string = generateRandomId();
  export let value: Vector4 | undefined;
  export let label: string;
  export let disabled = false;

  let editedValue: Vector4 = copySlice9(value);
  let image: string;
  let size: Vector4 = vector4(0);
  let borderTransforms: Vector4 = vector4(0);
  let maxLeft: number;
  let maxTop: number;
  let maxRight: number;
  let maxBottom: number;

  function copySlice9(slice9: Vector4 | undefined): Vector4 {
    return slice9 ? { ...slice9 } : vector4(0);
  }

  function calculateRemainingSpace(total: number, oppositeBorder: number): number {
    const remainingSpace = total - oppositeBorder;
    return Math.max(0, remainingSpace);
  }

  function onApplyClick() {
    value = { ...editedValue };
  }

  function onHorizontalClick() {
    const halfPosition = Math.floor(size.x / 2) - 1;
    editedValue = vector4(halfPosition, 0, halfPosition, 0);
  }

  function onVerticalClick() {
    const halfPosition = Math.floor(size.y / 2) - 1;
    editedValue = vector4(0, halfPosition, 0, halfPosition);
  }

  function on4WayClick() {
    const halfPositionX = Math.floor(size.x / 2) - 1;
    const halfPositionY = Math.floor(size.y / 2) - 1;
    editedValue = vector4(halfPositionX, halfPositionY, halfPositionX, halfPositionY);
  }

  function onResetClick() {
    editedValue = vector4(0);
  }

  function refreshEditedValue(updatedValue: Vector4 | undefined) {
    editedValue = copySlice9(updatedValue);
  }

  function updateBorderTransforms(_updatedValue: Vector4, _updatedSize: Vector4) {
    const width = 264;
    const height = width * (size.y / size.x);
    const { x, y, z, w } = editedValue;
    const transformX = width * (x / size.x);
    const transformY = height * (y / size.y);
    const transformZ = -width * (z / size.x);
    const transformW = -height * (w / size.y);
    borderTransforms = vector4(transformX, transformY, transformZ, transformW);
  }

  function updateImage(data: WithNull<Uint8Array>) {
    if (data) {
      const payload = data.slice().buffer;
      const blob = new Blob([payload], { type: "image/png" });
      const url = URL.createObjectURL(blob);
      const imageElement = new Image();
      const onLoad = () => {
        size = vector4(imageElement.width, imageElement.height, 0, 0);
        image = url;
        imageElement.removeEventListener("load", onLoad);
      };
      imageElement.addEventListener("load", onLoad);
      imageElement.src = url;
    } else {
      image = "";
    }
  }

  $: refreshEditedValue(value);
  $: updateImage($imageState);
  $: updateBorderTransforms(editedValue, size);
  $: maxLeft = calculateRemainingSpace(size.x, editedValue.z);
  $: maxTop = calculateRemainingSpace(size.y, editedValue.w);
  $: maxRight = calculateRemainingSpace(size.x, editedValue.x);
  $: maxBottom = calculateRemainingSpace(size.y, editedValue.y);
</script>

<div class="slice9Editor">
  {#if image}
    <NumberInput
      {id}
      min={0}
      max={maxLeft}
      bind:value={editedValue.x}
      {disabled} />
    <NumberInput
      min={0}
      max={maxTop}
      bind:value={editedValue.y}
      {disabled} />
    <NumberInput
      min={0}
      max={maxRight}
      bind:value={editedValue.z}
      {disabled} />
    <NumberInput
      min={0}
      max={maxBottom}
      bind:value={editedValue.w}
      {disabled} />
    <div class="slice9ImageHolder">
      <div
        class="slice9borderTop"
        style:transform={`translateY(${borderTransforms.y}px)`}></div>
      <div
        class="slice9borderLeft"
        style:transform={`translateX(${borderTransforms.x}px)`}></div>
      <div
        class="slice9borderBottom"
        style:transform={`translateY(${borderTransforms.w}px)`}></div>
      <div
        class="slice9borderRight"
        style:transform={`translateX(${borderTransforms.z}px)`}></div>
        <img
          width={size.x}
          height={size.y}
          src={image}
          class="slice9Image"
          alt={label} />
    </div>
    <div class="slice9Size">
      {`Size: ${size.x}×${size.y}`}
    </div>
    <div class="slice9Tools">
      <button
        {disabled}
        on:click={onHorizontalClick}>
          Horizontal Stretch
      </button>
      <button
        {disabled}
        on:click={onVerticalClick}>
          Vertical Stretch
      </button>
      <button
        {disabled}
        on:click={on4WayClick}>
          4-Way Stretch
      </button>
      <button
        {disabled}
        on:click={onResetClick}>
          Reset
      </button>
    </div>
    <button
      class="widgetApply"
      {disabled}
      on:click={onApplyClick}>
        Apply
    </button>
  {:else}
    <div class="slice9Empty">No sprite to preview. Slice 9 works on atlas sprite instances.</div>
  {/if}
</div>
