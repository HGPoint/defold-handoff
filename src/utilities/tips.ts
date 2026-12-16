/**
 * Resolves property tips stored in the tips config by key.
 * @packageDocumentation
 */

import tips from "config/tips.json";

export type PropertyTipKey = keyof typeof tips;

const PROPERTY_TIPS: Record<PropertyTipKey, TooltipContentData> = tips;

/**
 * Resolves the tooltip content of a property tip.
 * @param key - The property tip key.
 * @returns The tooltip content of the tip.
 */
export function resolvePropertyTip(key: PropertyTipKey): TooltipContentData {
  return PROPERTY_TIPS[key];
}
