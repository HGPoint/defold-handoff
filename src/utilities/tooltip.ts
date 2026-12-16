/**
 * Pure tooltip helpers.
 * @packageDocumentation
 */

/**
 * Tooltip element id.
 */
export const TOOLTIP_ELEMENT_ID = "tooltip";

/**
 * Attribute marking a tooltip's owner element.
 */
export const TOOLTIP_OWNER_ATTRIBUTE = "data-tooltip-owner";

/**
 * Gap between a tooltip and its anchor.
 */
export const TOOLTIP_GAP = 4;

/**
 * Smallest gap between a tooltip and the viewport edge.
 */
export const TOOLTIP_VIEWPORT_MARGIN = 10;

/**
 * Checks whether the tooltip is shown for an owner.
 * @param state - Current tooltip state.
 * @param ownerId - ID of the tooltip owner.
 * @returns Whether the tooltip is shown for the owner.
 */
export function isTooltipShownFor(state: WithNull<TooltipData>, ownerId: string): boolean {
  return state?.ownerId === ownerId;
}

/**
 * Shows an unpinned tooltip, e.g. on hover or focus.
 * @param state - Current tooltip state.
 * @param tooltip - Tooltip to show.
 * @returns Next tooltip state.
 */
export function showTooltip(state: WithNull<TooltipData>, tooltip: TooltipData): WithNull<TooltipData> {
  const isOwnTooltip = state?.ownerId === tooltip.ownerId;
  const isPinnedElsewhere = !!state?.isPinned && !isOwnTooltip;
  if (isOwnTooltip || isPinnedElsewhere) {
    return state;
  }
  return { ...tooltip, isPinned: false };
}

/**
 * Toggles the pin of an owner's tooltip, e.g. on click.
 * @param state - Current tooltip state.
 * @param tooltip - Tooltip to pin.
 * @returns Next tooltip state.
 */
export function toggleTooltipPin(state: WithNull<TooltipData>, tooltip: TooltipData): WithNull<TooltipData> {
  const isOwnPinnedTooltip = state?.ownerId === tooltip.ownerId && state.isPinned;
  if (isOwnPinnedTooltip) {
    return null;
  }
  return { ...tooltip, isPinned: true };
}

/**
 * Hides an owner's tooltip unless it is pinned, e.g. on mouse leave or blur.
 * @param state - Current tooltip state.
 * @param ownerId - ID of the tooltip owner.
 * @returns Next tooltip state.
 */
export function hideUnpinnedTooltip(state: WithNull<TooltipData>, ownerId: string): WithNull<TooltipData> {
  const isOwnUnpinnedTooltip = state?.ownerId === ownerId && !state.isPinned;
  return isOwnUnpinnedTooltip ? null : state;
}

/**
 * Hides an owner's tooltip, pinned or not, e.g. when the owner is destroyed.
 * @param state - Current tooltip state.
 * @param ownerId - ID of the tooltip owner.
 * @returns Next tooltip state.
 */
export function hideOwnTooltip(state: WithNull<TooltipData>, ownerId: string): WithNull<TooltipData> {
  return state?.ownerId === ownerId ? null : state;
}

/**
 * Creates tooltip anchor data from an element's bounding rectangle.
 * @param rectangle - Anchor element's bounding rectangle.
 * @returns Tooltip anchor data.
 */
export function createTooltipAnchor(rectangle: DOMRect): TooltipAnchorData {
  return {
    top: rectangle.top,
    bottom: rectangle.bottom,
    left: rectangle.left,
    right: rectangle.right,
  };
}

/**
 * Clamps a value between a minimum and a maximum.
 * @param value - Value to clamp.
 * @param minimum - Minimum value.
 * @param maximum - Maximum value.
 * @returns Clamped value.
 */
function clamp(value: number, minimum: number, maximum: number): number {
  const limitedValue = Math.min(value, maximum);
  return Math.max(limitedValue, minimum);
}

/**
 * Places a tooltip below its anchor, or above if it only fits there.
 * @param anchor - Tooltip anchor.
 * @param height - Tooltip height.
 * @param viewportHeight - Viewport height.
 * @returns Top coordinate of the tooltip.
 */
function calculateTooltipTop(anchor: TooltipAnchorData, height: number, viewportHeight: number): number {
  const belowTop = anchor.bottom + TOOLTIP_GAP;
  const aboveTop = anchor.top - TOOLTIP_GAP - height;
  const fitsBelow = belowTop + height <= viewportHeight - TOOLTIP_VIEWPORT_MARGIN;
  const fitsAbove = aboveTop >= TOOLTIP_VIEWPORT_MARGIN;
  return !fitsBelow && fitsAbove ? aboveTop : belowTop;
}

/**
 * Places a tooltip next to its anchor, inside the viewport.
 * @param anchor - Tooltip anchor.
 * @param size - Tooltip size.
 * @param viewport - Viewport size.
 * @returns Tooltip position.
 */
export function calculateTooltipPosition(anchor: TooltipAnchorData, size: TooltipSizeData, viewport: TooltipSizeData): TooltipPositionData {
  const top = calculateTooltipTop(anchor, size.height, viewport.height);
  const maximumLeft = viewport.width - TOOLTIP_VIEWPORT_MARGIN - size.width;
  const left = clamp(anchor.left, TOOLTIP_VIEWPORT_MARGIN, maximumLeft);
  return { top, left };
}
