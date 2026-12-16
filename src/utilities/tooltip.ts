/**
 * Pure state transitions and positioning for the shared tooltip.
 * @packageDocumentation
 */

export const TOOLTIP_ELEMENT_ID = "tooltip";
export const TOOLTIP_OWNER_ATTRIBUTE = "data-tooltip-owner";
export const TOOLTIP_GAP = 4;
export const TOOLTIP_VIEWPORT_MARGIN = 10;

/**
 * Determines whether the tooltip is shown for an owner.
 * @param state - The current tooltip state.
 * @param ownerId - The ID of the tooltip owner.
 * @returns True if the tooltip is shown for the owner, otherwise false.
 */
export function isTooltipShownFor(state: WithNull<TooltipData>, ownerId: string): boolean {
  return state?.ownerId === ownerId;
}

/**
 * Shows an unpinned tooltip, e.g. on hover or focus. A tooltip pinned by another owner stays, and the owner's own tooltip keeps its pin.
 * @param state - The current tooltip state.
 * @param tooltip - The tooltip to show.
 * @returns The next tooltip state.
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
 * Toggles the pin of an owner's tooltip, e.g. on click. Pinning replaces any other tooltip.
 * @param state - The current tooltip state.
 * @param tooltip - The tooltip to pin.
 * @returns The next tooltip state.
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
 * @param state - The current tooltip state.
 * @param ownerId - The ID of the tooltip owner.
 * @returns The next tooltip state.
 */
export function hideUnpinnedTooltip(state: WithNull<TooltipData>, ownerId: string): WithNull<TooltipData> {
  const isOwnUnpinnedTooltip = state?.ownerId === ownerId && !state.isPinned;
  return isOwnUnpinnedTooltip ? null : state;
}

/**
 * Hides an owner's tooltip, pinned or not, e.g. when the owner is destroyed.
 * @param state - The current tooltip state.
 * @param ownerId - The ID of the tooltip owner.
 * @returns The next tooltip state.
 */
export function hideOwnTooltip(state: WithNull<TooltipData>, ownerId: string): WithNull<TooltipData> {
  return state?.ownerId === ownerId ? null : state;
}

/**
 * Creates tooltip anchor data from an element's bounding rectangle.
 * @param rectangle - The anchor element's bounding rectangle.
 * @returns The tooltip anchor data.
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
 * Clamps a value between a minimum and a maximum. The minimum wins when the range is empty.
 * @param value - The value to clamp.
 * @param minimum - The minimum value.
 * @param maximum - The maximum value.
 * @returns The clamped value.
 */
function clamp(value: number, minimum: number, maximum: number): number {
  const limitedValue = Math.min(value, maximum);
  return Math.max(limitedValue, minimum);
}

/**
 * Calculates the vertical tooltip position: below the anchor, or above it when it does not fit below but fits above.
 * @param anchor - The tooltip anchor.
 * @param height - The tooltip height.
 * @param viewportHeight - The viewport height.
 * @returns The top coordinate of the tooltip.
 */
function calculateTooltipTop(anchor: TooltipAnchorData, height: number, viewportHeight: number): number {
  const belowTop = anchor.bottom + TOOLTIP_GAP;
  const aboveTop = anchor.top - TOOLTIP_GAP - height;
  const fitsBelow = belowTop + height <= viewportHeight - TOOLTIP_VIEWPORT_MARGIN;
  const fitsAbove = aboveTop >= TOOLTIP_VIEWPORT_MARGIN;
  return !fitsBelow && fitsAbove ? aboveTop : belowTop;
}

/**
 * Calculates the tooltip position next to its anchor, kept inside the viewport horizontally.
 * @param anchor - The tooltip anchor.
 * @param size - The tooltip size.
 * @param viewport - The viewport size.
 * @returns The tooltip position.
 */
export function calculateTooltipPosition(anchor: TooltipAnchorData, size: TooltipSizeData, viewport: TooltipSizeData): TooltipPositionData {
  const top = calculateTooltipTop(anchor, size.height, viewport.height);
  const maximumLeft = viewport.width - TOOLTIP_VIEWPORT_MARGIN - size.width;
  const left = clamp(anchor.left, TOOLTIP_VIEWPORT_MARGIN, maximumLeft);
  return { top, left };
}
