/**
 * Tooltip types.
 * @packageDocumentation
 */

/**
 * Tooltip text.
 */
type TooltipContentData = {
  text: string,
  example?: string,
};

/**
 * Bounds of the element a tooltip points to.
 */
type TooltipAnchorData = {
  top: number,
  bottom: number,
  left: number,
  right: number,
};

/**
 * Tooltip size.
 */
type TooltipSizeData = {
  width: number,
  height: number,
};

/**
 * Tooltip position.
 */
type TooltipPositionData = {
  top: number,
  left: number,
};

/**
 * Shown tooltip.
 */
type TooltipData = {
  ownerId: string,
  content: TooltipContentData,
  anchor: TooltipAnchorData,
  isPinned: boolean,
};

/**
 * Key of a property tooltip in the tips file.
 */
type PropertyTipKey = keyof typeof import("config/tips.json");

/**
 * Change of the tooltip state when a tooltip is shown, toggled or hidden.
 */
type TooltipTransition = (state: WithNull<TooltipData>, tooltip: TooltipData) => WithNull<TooltipData>;
