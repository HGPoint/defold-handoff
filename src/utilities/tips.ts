/**
 * Property tooltips.
 * @packageDocumentation
 */

import tips from "config/tips.json";

/**
 * Key of a property tooltip.
 */
export type PropertyTipKey = keyof typeof tips;

/**
 * Tooltips by property.
 */
const PROPERTY_TIPS: Record<PropertyTipKey, TooltipContentData> = tips;

/**
 * Resolves the tooltip content of a property tip.
 * @param key - Property tip key.
 * @returns Tooltip content of the tip.
 */
export function resolvePropertyTip(key: PropertyTipKey): TooltipContentData {
  return PROPERTY_TIPS[key];
}
