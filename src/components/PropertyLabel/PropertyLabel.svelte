<!--
  @component
  Property label with a tooltip button and an override mark.
  - `id` - Label id.
  - `label` - Label text.
  - `controlId` - Id of the labeled control.
  - `isOverridden` - Whether the value overrides the main component.
  - `tip` - Tooltip key.
  Slot `controls`: extra controls at the end of the label row (e.g. a view switch).
-->

<script lang="ts">
  import tooltipState from "state/tooltip";
  import { onDestroy } from "svelte";
  import { resolvePropertyTip } from "utilities/tips";
  import type { PropertyTipKey } from "utilities/tips";
  import { TOOLTIP_ELEMENT_ID, TOOLTIP_OWNER_ATTRIBUTE, createTooltipAnchor, hideOwnTooltip, hideUnpinnedTooltip, isTooltipShownFor, showTooltip, toggleTooltipPin } from "utilities/tooltip";

  type TooltipTransition = (state: WithNull<TooltipData>, tooltip: TooltipData) => WithNull<TooltipData>;

  export let id: string;
  export let label: string;
  export let controlId: WithNull<string> = id;
  export let isOverridden = false;
  export let tip: WithNull<PropertyTipKey> = null;

  const tooltipOwnerAttributes = { [TOOLTIP_OWNER_ATTRIBUTE]: id };

  let toggle: WithNull<HTMLButtonElement> = null;

  function createTipTooltip(tipKey: PropertyTipKey, toggleElement: HTMLButtonElement): TooltipData {
    const content = resolvePropertyTip(tipKey);
    const rectangle = toggleElement.getBoundingClientRect();
    const anchor = createTooltipAnchor(rectangle);
    return { ownerId: id, content, anchor, isPinned: false };
  }

  function updateTipTooltip(transition: TooltipTransition) {
    if (tip && toggle) {
      const tooltip = createTipTooltip(tip, toggle);
      tooltipState.update(state => transition(state, tooltip));
    }
  }

  function hideUnpinnedTipTooltip() {
    tooltipState.update(state => hideUnpinnedTooltip(state, id));
  }

  function onToggleMouseEnter() {
    updateTipTooltip(showTooltip);
  }

  function onToggleFocus() {
    updateTipTooltip(showTooltip);
  }

  function onToggleClick() {
    updateTipTooltip(toggleTooltipPin);
  }

  function onToggleMouseLeave() {
    hideUnpinnedTipTooltip();
  }

  function onToggleBlur() {
    hideUnpinnedTipTooltip();
  }

  function onLabelDestroy() {
    tooltipState.update(state => hideOwnTooltip(state, id));
  }

  onDestroy(onLabelDestroy);

  $: isTipShown = isTooltipShownFor($tooltipState, id);
  $: isTipPinned = isTipShown && !!$tooltipState?.isPinned;
  $: toggleLabel = isTipPinned ? "Hide Tip" : "Show Tip";
  $: describedBy = isTipShown ? TOOLTIP_ELEMENT_ID : null;
</script>

<div class="widgetLabelRow">
  {#if controlId}
    <label
      class="widgetLabel"
      class:widgetLabel-is-overridden={isOverridden}
      for={controlId}>
        {label}
    </label>
  {:else}
    <span
      class="widgetLabel"
      class:widgetLabel-is-overridden={isOverridden}>
        {label}
    </span>
  {/if}
  {#if tip}
    <button
      bind:this={toggle}
      {...tooltipOwnerAttributes}
      class="propertyTipToggle"
      class:propertyTipToggle-is-active={isTipPinned}
      type="button"
      aria-label={toggleLabel}
      aria-expanded={isTipPinned}
      aria-describedby={describedBy}
      on:mouseenter={onToggleMouseEnter}
      on:mouseleave={onToggleMouseLeave}
      on:focus={onToggleFocus}
      on:blur={onToggleBlur}
      on:click={onToggleClick}>
        ?
    </button>
  {/if}
  <slot name="controls" />
</div>
