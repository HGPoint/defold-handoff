<!--
  @component
  Floating tooltip for the active property tip.
-->

<script lang="ts">
  import { TOOLTIP_ELEMENT_ID, TOOLTIP_OWNER_ATTRIBUTE } from "config/constants";
  import tooltipState from "state/tooltip";
  import { tick } from "svelte";
  import { calculateTooltipPosition } from "utilities/tooltip";

  const tooltipAreaSelector = `#${TOOLTIP_ELEMENT_ID}, [${TOOLTIP_OWNER_ATTRIBUTE}]`;

  let element: WithNull<HTMLDivElement> = null;
  let position: WithNull<TooltipPositionData> = null;

  function measureTooltip(tooltipElement: HTMLDivElement): TooltipSizeData {
    return { width: tooltipElement.offsetWidth, height: tooltipElement.offsetHeight };
  }

  function measureViewport(): TooltipSizeData {
    return { width: document.documentElement.clientWidth, height: window.innerHeight };
  }

  function isInsideTooltipArea(target: EventTarget | null): boolean {
    return target instanceof Element && !!target.closest(tooltipAreaSelector);
  }

  function closeTooltip() {
    tooltipState.set(null);
  }

  async function placeTooltip(tooltip: WithNull<TooltipData>) {
    position = null;
    if (tooltip) {
      await tick();
      const isCurrentTooltip = $tooltipState === tooltip;
      if (element && isCurrentTooltip) {
        const size = measureTooltip(element);
        const viewport = measureViewport();
        position = calculateTooltipPosition(tooltip.anchor, size, viewport);
      }
    }
  }

  function onWindowPointerDown(event: PointerEvent) {
    if ($tooltipState && !isInsideTooltipArea(event.target)) {
      closeTooltip();
    }
  }

  function onWindowKeyDown(event: KeyboardEvent) {
    if ($tooltipState && event.key === "Escape") {
      closeTooltip();
    }
  }

  function onWindowScroll() {
    if ($tooltipState) {
      closeTooltip();
    }
  }

  function onWindowResize() {
    if ($tooltipState) {
      closeTooltip();
    }
  }

  $: placeTooltip($tooltipState);
  $: topStyle = position ? `${position.top}px` : null;
  $: leftStyle = position ? `${position.left}px` : null;
</script>

<svelte:window
  on:pointerdown={onWindowPointerDown}
  on:keydown={onWindowKeyDown}
  on:scroll={onWindowScroll}
  on:resize={onWindowResize} />

{#if $tooltipState}
  <div
    bind:this={element}
    id={TOOLTIP_ELEMENT_ID}
    class="tooltip"
    class:tooltip-is-measuring={!position}
    class:tooltip-is-pinned={$tooltipState.isPinned}
    role="tooltip"
    style:top={topStyle}
    style:left={leftStyle}>
      {$tooltipState.content.text}
      {#if $tooltipState.content.example}
        Example: <code>{$tooltipState.content.example}</code>
      {/if}
  </div>
{/if}
