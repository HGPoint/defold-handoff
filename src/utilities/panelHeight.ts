/**
 * Pure helpers for the panel height.
 * @packageDocumentation
 */

import { MINIMUM_PANEL_HEIGHT, PANEL_HEIGHT_MARGIN } from "config/constants";
import { clamp } from "utilities/math";

/**
 * Limits the panel height, so its bottom stays on screen.
 * @param height - Wanted height.
 * @param availableHeight - Height of the area the plugin window is in.
 * @returns Panel height.
 */
export function limitPanelHeight(height: number, availableHeight: number): number {
  const maximumHeight = Math.max(availableHeight - PANEL_HEIGHT_MARGIN, MINIMUM_PANEL_HEIGHT);
  const limitedHeight = clamp(height, MINIMUM_PANEL_HEIGHT, maximumHeight);
  return Math.round(limitedHeight);
}
