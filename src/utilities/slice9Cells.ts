/**
 * Pure layout of the nine slice 9 service frames: which exist, where they sit and how they stretch.
 * @packageDocumentation
 */

import { vector4 } from "utilities/math";

/**
 * Position of a cell along one axis: the start border, the stretched middle or the end border.
 */
export type Slice9AxisPart = "start" | "center" | "end"

/**
 * One of the nine slice 9 cells.
 */
export type Slice9Cell = {
  name: string,
  horizontal: Slice9AxisPart,
  vertical: Slice9AxisPart,
}

/**
 * Placement of a service frame along one axis.
 */
export type Slice9AxisPlacement = {
  /** Whether the frame exists (a border cell needs a non-zero border). */
  enabled: boolean,
  /** Frame length while the image is rendered at the layer's size. */
  size: number,
  offset: number,
  /** Offset of the layer clone inside the frame. */
  cloneOffset: number,
  constraint: "MIN" | "STRETCH" | "MAX",
  /** Frame length and offset once fitted to the placeholder. */
  finalSize: number,
  finalOffset: number,
}

/**
 * Width and height of a layer.
 */
export type Slice9Size = {
  width: number,
  height: number,
}

/**
 * Everything needed to create one service frame.
 */
export type Slice9CellPlan = {
  name: string,
  horizontal: Slice9AxisPlacement,
  vertical: Slice9AxisPlacement,
  scaleMode: "TILE" | "CROP",
}

/**
 * Prefix of every service frame name.
 */
export const SLICE9_SERVICE_FRAME_PREFIX = "slice9Frame-";

/**
 * The nine cells, in creation order.
 */
export const SLICE9_CELLS: readonly Slice9Cell[] = [
  { name: "leftTop", horizontal: "start", vertical: "start" },
  { name: "centerTop", horizontal: "center", vertical: "start" },
  { name: "rightTop", horizontal: "end", vertical: "start" },
  { name: "leftCenter", horizontal: "start", vertical: "center" },
  { name: "center", horizontal: "center", vertical: "center" },
  { name: "rightCenter", horizontal: "end", vertical: "center" },
  { name: "leftBottom", horizontal: "start", vertical: "end" },
  { name: "centerBottom", horizontal: "center", vertical: "end" },
  { name: "rightBottom", horizontal: "end", vertical: "end" },
];

/**
 * Places a cell along one axis.
 * @param part - Cell position on the axis.
 * @param startBorder - Start border (left or top).
 * @param endBorder - End border (right or bottom).
 * @param layerLength - Layer length on the axis.
 * @param placeholderLength - Placeholder length on the axis.
 * @returns Axis placement.
 */
export function resolveSlice9AxisPlacement(part: Slice9AxisPart, startBorder: number, endBorder: number, layerLength: number, placeholderLength: number): Slice9AxisPlacement {
  let placement: Slice9AxisPlacement;
  if (part === "start") {
    placement = { enabled: !!startBorder, size: startBorder, offset: 0, cloneOffset: 0, constraint: "MIN", finalSize: startBorder, finalOffset: 0 };
  } else if (part === "end") {
    const size = endBorder;
    placement = { enabled: !!endBorder, size, offset: layerLength - endBorder, cloneOffset: size - layerLength, constraint: "MAX", finalSize: endBorder, finalOffset: placeholderLength - endBorder };
  } else {
    const size = layerLength - startBorder - endBorder;
    const cloneOffset = (size - layerLength - startBorder + endBorder) / 2;
    placement = { enabled: true, size, offset: startBorder, cloneOffset, constraint: "STRETCH", finalSize: placeholderLength - startBorder - endBorder, finalOffset: startBorder };
  }
  return placement;
}

/**
 * Plans one service frame.
 * @param cell - Cell.
 * @param slice9 - Borders (left, top, right, bottom) at the displayed scale.
 * @param layerSize - Size of the slice 9 layer.
 * @param placeholderSize - Size of the placeholder.
 * @returns Frame plan.
 */
export function resolveSlice9CellPlan(cell: Slice9Cell, slice9: Vector4, layerSize: Slice9Size, placeholderSize: Slice9Size): Slice9CellPlan {
  const { x: left, y: top, z: right, w: bottom } = slice9;
  const horizontal = resolveSlice9AxisPlacement(cell.horizontal, left, right, layerSize.width, placeholderSize.width);
  const vertical = resolveSlice9AxisPlacement(cell.vertical, top, bottom, layerSize.height, placeholderSize.height);
  const scaleMode = cell.horizontal === "center" ? "CROP" : "TILE";
  const name = `${SLICE9_SERVICE_FRAME_PREFIX}${cell.name}`;
  return { name, horizontal, vertical, scaleMode };
}

/**
 * Plans the service frames that exist for the borders.
 * @param slice9 - Borders (left, top, right, bottom) at the displayed scale.
 * @param layerSize - Size of the slice 9 layer.
 * @param placeholderSize - Size of the placeholder.
 * @returns Plans of the enabled frames, in creation order.
 */
export function resolveSlice9CellPlans(slice9: Vector4, layerSize: Slice9Size, placeholderSize: Slice9Size): Slice9CellPlan[] {
  const plans = SLICE9_CELLS.map(cell => resolveSlice9CellPlan(cell, slice9, layerSize, placeholderSize));
  return plans.filter(plan => plan.horizontal.enabled && plan.vertical.enabled);
}

/**
 * Finds the cell a service frame stands for, by its name.
 * @param frameName - Service frame name.
 * @returns Cell, or undefined.
 */
export function findSlice9CellByFrameName(frameName: string): Slice9Cell | undefined {
  const cellName = frameName.slice(SLICE9_SERVICE_FRAME_PREFIX.length);
  return SLICE9_CELLS.find(cell => cell.name === cellName);
}

/**
 * Reads a border length from a cell's size along one axis.
 * @param part - Cell position on the axis.
 * @param length - Frame length on the axis.
 * @returns Start and end border.
 */
function resolveSlice9AxisBorders(part: Slice9AxisPart, length: number): [ number, number ] {
  let borders: [ number, number ] = [ 0, 0 ];
  if (part === "start") {
    borders = [ length, 0 ];
  } else if (part === "end") {
    borders = [ 0, length ];
  }
  return borders;
}

/**
 * Reads the borders a service frame stands for from its name and size.
 * @param frameName - Service frame name.
 * @param size - Frame size.
 * @returns Borders (left, top, right, bottom); zero for unknown frames and the middle.
 */
export function parseSlice9CellBorders(frameName: string, size: Slice9Size): Vector4 {
  const cell = findSlice9CellByFrameName(frameName);
  let borders = vector4(0, 0, 0, 0);
  if (cell) {
    const [ left, right ] = resolveSlice9AxisBorders(cell.horizontal, size.width);
    const [ top, bottom ] = resolveSlice9AxisBorders(cell.vertical, size.height);
    borders = vector4(left, top, right, bottom);
  }
  return borders;
}
