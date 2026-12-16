/**
 * Pivot direction checks.
 * @packageDocumentation
 */

/**
 * Checks whether the pivot point is located to the north.
 * @param pivot - The pivot point to check.
 * @returns True if the pivot point is located to the north.
 */
export function isPivotNorth(pivot: Pivot) {
  return pivot === "PIVOT_N" || pivot === "PIVOT_NE" || pivot === "PIVOT_NW";
}

/**
 * Checks whether the pivot point is located to the east.
 * @param pivot - Pivot point to check.
 * @returns Whether the pivot point is located to the east.
 */
export function isPivotEast(pivot: Pivot) {
  return pivot === "PIVOT_NE" || pivot === "PIVOT_E" || pivot === "PIVOT_SE";
}

/**
 * Checks whether the pivot point is located to the south.
 * @param pivot - Pivot point to check.
 * @returns Whether the pivot point is located to the south.
 */
export function isPivotSouth(pivot: Pivot) {
  return pivot === "PIVOT_S" || pivot === "PIVOT_SE" || pivot === "PIVOT_SW";
}

/**
 * Checks whether the pivot point is located to the west.
 * @param pivot - Pivot point to check.
 * @returns Whether the pivot point is located to the west.
 */
export function isPivotWest(pivot: Pivot) {
  return pivot === "PIVOT_NW" || pivot === "PIVOT_W" || pivot === "PIVOT_SW";
}

/**
 * Checks whether a pivot is horizontally centered.
 * @param pivot - Pivot.
 * @returns Whether it is centered.
 */
export function isPivotHorizontalCenter(pivot: Pivot) {
  return !isPivotEast(pivot) && !isPivotWest(pivot);
}

/**
 * Checks whether a pivot is vertically centered.
 * @param pivot - Pivot.
 * @returns Whether it is centered.
 */
export function isPivotVerticalCenter(pivot: Pivot) {
  return !isPivotNorth(pivot) && !isPivotSouth(pivot);
}
