/**
 * Handles pivot point directions.
 * @packageDocumentation
 */

/**
 * Determines whether the pivot point is located to the north.
 * @param pivot - The pivot point to check.
 * @returns True if the pivot point is located to the north, otherwise false.
 */
export function isPivotNorth(pivot: Pivot) {
  return pivot === "PIVOT_N" || pivot === "PIVOT_NE" || pivot === "PIVOT_NW";
}

/**
 * Determines whether the pivot point is located to the east.
 * @param pivot - The pivot point to check.
 * @returns True if the pivot point is located to the east, otherwise false.
 */
export function isPivotEast(pivot: Pivot) {
  return pivot === "PIVOT_NE" || pivot === "PIVOT_E" || pivot === "PIVOT_SE";
}

/**
 * Determines whether the pivot point is located to the south.
 * @param pivot - The pivot point to check.
 * @returns True if the pivot point is located to the south, otherwise false.
 */
export function isPivotSouth(pivot: Pivot) {
  return pivot === "PIVOT_S" || pivot === "PIVOT_SE" || pivot === "PIVOT_SW";
}

/**
 * Determines whether the pivot point is located to the west.
 * @param pivot - The pivot point to check.
 * @returns True if the pivot point is located to the west, otherwise false.
 */
export function isPivotWest(pivot: Pivot) {
  return pivot === "PIVOT_NW" || pivot === "PIVOT_W" || pivot === "PIVOT_SW";
}

export function isPivotHorizontalCenter(pivot: Pivot) {
  return !isPivotEast(pivot) && !isPivotWest(pivot);
}

export function isPivotVerticalCenter(pivot: Pivot) {
  return !isPivotNorth(pivot) && !isPivotSouth(pivot);
}
