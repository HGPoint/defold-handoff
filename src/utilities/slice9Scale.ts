/**
 * Pure helpers that keep slice 9 borders and the scale of a slice 9 placeholder apart.
 * The placeholder's corner frames are drawn at the borders times the scale the node is shown at, so their measured size
 * alone cannot tell a border change from a scale change; the stored borders, which scaling never changes, can.
 * @packageDocumentation
 */

import { multiplyVectorByValue, readableNumber, readableVector } from "utilities/math";

/**
 * How far apart the border ratios of a placeholder may be and still count as one uniform scale (relative to the ratio).
 * It only absorbs rounding of the frame sizes.
 */
const SLICE9_SCALE_TOLERANCE = 0.01;

type ReconciledSlice9 = {
  slice9: Vector4,
  scale: number,
}

/**
 * Calculates the borders as they are drawn in Figma: the borders times the scale the node is shown at.
 * @param slice9 - The slice 9 borders.
 * @param scale - The scale the node is shown at.
 * @returns The drawn borders.
 */
export function scaleSlice9(slice9: Vector4, scale: number): Vector4 {
  return multiplyVectorByValue(slice9, scale);
}

/**
 * Collects, for every border the stored borders and the measured frames both have, how many times larger the measured border is.
 * @param measuredSlice9 - The borders measured from the corner frames, in Figma units.
 * @param storedSlice9 - The stored borders.
 * @returns The ratios of the borders present on both sides.
 */
function collectBorderRatios(measuredSlice9: Vector4, storedSlice9: Vector4): number[] {
  const measuredBorders = [ measuredSlice9.x, measuredSlice9.y, measuredSlice9.z, measuredSlice9.w ];
  const storedBorders = [ storedSlice9.x, storedSlice9.y, storedSlice9.z, storedSlice9.w ];
  const ratios: number[] = [];
  for (let index = 0; index < storedBorders.length; index++) {
    const storedBorder = storedBorders[index];
    const measuredBorder = measuredBorders[index];
    if (storedBorder > 0 && measuredBorder > 0) {
      ratios.push(measuredBorder / storedBorder);
    }
  }
  return ratios;
}

/**
 * Determines whether the measured borders are the stored borders on every side: none is missing or added.
 * @param measuredSlice9 - The measured borders.
 * @param storedSlice9 - The stored borders.
 * @returns True if both have the same sides, otherwise false.
 */
function haveSameBorderSides(measuredSlice9: Vector4, storedSlice9: Vector4): boolean {
  const measuredSides = [ measuredSlice9.x > 0, measuredSlice9.y > 0, measuredSlice9.z > 0, measuredSlice9.w > 0 ];
  const storedSides = [ storedSlice9.x > 0, storedSlice9.y > 0, storedSlice9.z > 0, storedSlice9.w > 0 ];
  return measuredSides.every((side, index) => side === storedSides[index]);
}

/**
 * Determines whether two scales are the same scale, within the tolerance.
 * @param scale - The first scale.
 * @param otherScale - The second scale.
 * @returns True if the scales agree, otherwise false.
 */
export function areScalesEqual(scale: number, otherScale: number): boolean {
  return Math.abs(scale - otherScale) <= Math.abs(otherScale) * SLICE9_SCALE_TOLERANCE;
}

/**
 * Determines whether all ratios are the same ratio, within the tolerance.
 * @param ratios - The ratios to compare.
 * @returns True if the ratios agree, otherwise false.
 */
function areRatiosUniform(ratios: number[]): boolean {
  const [ firstRatio ] = ratios;
  return ratios.every(ratio => Math.abs(ratio - firstRatio) <= firstRatio * SLICE9_SCALE_TOLERANCE);
}

/**
 * Measures the scale the placeholder is drawn at: how many times larger its corner frames are than the stored borders, when that is the same on every side.
 * @param measuredSlice9 - The borders measured from the corner frames, in Figma units.
 * @param storedSlice9 - The stored borders.
 * @returns The scale, or null when the frames do not match the stored borders at one uniform scale.
 */
export function measureSlice9Scale(measuredSlice9: Vector4, storedSlice9: Vector4): WithNull<number> {
  const ratios = collectBorderRatios(measuredSlice9, storedSlice9);
  const isUniform = ratios.length > 0 && haveSameBorderSides(measuredSlice9, storedSlice9) && areRatiosUniform(ratios);
  return isUniform ? readableNumber(ratios[0]) : null;
}

/**
 * Works out the borders and the scale from a placeholder's corner frames.
 * When the frames are the stored borders at one uniform scale, the borders are kept and the frames give the scale (the placeholder was scaled);
 * otherwise the frames give the borders at the expected scale (there are no stored borders yet, or they no longer describe the frames).
 * @param measuredSlice9 - The borders measured from the corner frames, in Figma units.
 * @param storedSlice9 - The stored borders, if any.
 * @param expectedScale - The scale the node is expected to be shown at.
 * @returns The borders and the scale the placeholder is shown at.
 */
export function reconcileSlice9(measuredSlice9: Vector4, storedSlice9: WithNull<Vector4> | undefined, expectedScale: number): ReconciledSlice9 {
  const measuredScale = storedSlice9 ? measureSlice9Scale(measuredSlice9, storedSlice9) : null;
  let reconciled: ReconciledSlice9;
  if (storedSlice9 && measuredScale !== null) {
    reconciled = { slice9: storedSlice9, scale: measuredScale };
  } else {
    const unscaledSlice9 = multiplyVectorByValue(measuredSlice9, 1 / expectedScale);
    const slice9 = readableVector(unscaledSlice9);
    reconciled = { slice9, scale: expectedScale };
  }
  return reconciled;
}
