/**
 * Finds where a rendered PSD layer image sits: Figma renders only the part of a layer its clipping ancestors leave visible.
 * @packageDocumentation
 */

import { vector4 } from "utilities/math";

/**
 * Intersects two rectangles.
 * @param first - First rectangle.
 * @param second - Second rectangle.
 * @returns Overlap, or null when they don't overlap.
 */
export function intersectPSDRects(first: Rect, second: Rect): Rect | null {
  const left = Math.max(first.x, second.x);
  const top = Math.max(first.y, second.y);
  const right = Math.min(first.x + first.width, second.x + second.width);
  const bottom = Math.min(first.y + first.height, second.y + second.height);
  const overlaps = right > left && bottom > top;
  return overlaps ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}

/**
 * Reduces a layer's render bounds to what its clipping ancestors leave visible.
 * @param renderBounds - Layer render bounds, absolute.
 * @param clipRects - Bounds of clipping ancestors, absolute.
 * @returns Visible region, or null when nothing is visible.
 */
export function resolvePSDVisibleRegion(renderBounds: Rect | null, clipRects: Rect[]): Rect | null {
  return clipRects.reduce((region: Rect | null, clipRect) => (region ? intersectPSDRects(region, clipRect) : null), renderBounds);
}

/**
 * Calculates how far the rendered image's top-left corner is from the box the layer position was calculated for.
 * @param region - Region the image covers, absolute.
 * @param baseBox - Box the layer position assumes, absolute.
 * @returns Offset, y-down.
 */
export function calculatePSDImageOffset(region: Rect, baseBox: Rect): Vector4 {
  const x = region.x - baseBox.x;
  const y = region.y - baseBox.y;
  return vector4(x, y, 0, 0);
}
