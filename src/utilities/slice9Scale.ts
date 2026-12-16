/**
 * Pure helpers that tell slice 9 border changes from placeholder scale changes.
 * @packageDocumentation
 */

import { multiplyVectorByValue, readableNumber, readableVector } from "utilities/math";

/**
 * Relative tolerance for treating border ratios as one uniform scale.
 */
const SLICE9_SCALE_TOLERANCE = 0.01;

/**
 * Slice 9 borders and the scale a placeholder is shown at.
 */
type ReconciledSlice9 = {
  slice9: Vector4,
  scale: number,
}

/**
 * Multiplies borders by the scale they are shown at.
 * @param slice9 - Slice 9 borders.
 * @param scale - Scale the node is shown at.
 * @returns Drawn borders.
 */
export function scaleSlice9(slice9: Vector4, scale: number): Vector4 {
  return multiplyVectorByValue(slice9, scale);
}

/**
 * Collects measured-to-stored ratios for borders present in both.
 * @param measuredSlice9 - Borders measured from the corner frames, in Figma units.
 * @param storedSlice9 - Stored borders.
 * @returns Ratios of the borders present on both sides.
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
 * Checks whether measured and stored borders have the same non-zero sides.
 * @param measuredSlice9 - Measured borders.
 * @param storedSlice9 - Stored borders.
 * @returns Whether both have the same sides.
 */
function haveSameBorderSides(measuredSlice9: Vector4, storedSlice9: Vector4): boolean {
  const measuredSides = [ measuredSlice9.x > 0, measuredSlice9.y > 0, measuredSlice9.z > 0, measuredSlice9.w > 0 ];
  const storedSides = [ storedSlice9.x > 0, storedSlice9.y > 0, storedSlice9.z > 0, storedSlice9.w > 0 ];
  return measuredSides.every((side, index) => side === storedSides[index]);
}

/**
 * Checks whether two scales are the same scale, within the tolerance.
 * @param scale - First scale.
 * @param otherScale - Second scale.
 * @returns Whether the scales agree.
 */
export function areScalesEqual(scale: number, otherScale: number): boolean {
  return Math.abs(scale - otherScale) <= Math.abs(otherScale) * SLICE9_SCALE_TOLERANCE;
}

/**
 * Checks whether all ratios are the same ratio, within the tolerance.
 * @param ratios - Ratios to compare.
 * @returns Whether the ratios agree.
 */
function areRatiosUniform(ratios: number[]): boolean {
  const [ firstRatio ] = ratios;
  return ratios.every(ratio => Math.abs(ratio - firstRatio) <= firstRatio * SLICE9_SCALE_TOLERANCE);
}

/**
 * Measures a placeholder's scale when its corners are the stored borders at one scale.
 * @param measuredSlice9 - Borders measured from the corner frames, in Figma units.
 * @param storedSlice9 - Stored borders.
 * @returns Scale, or null if not uniform.
 */
export function measureSlice9Scale(measuredSlice9: Vector4, storedSlice9: Vector4): WithNull<number> {
  const ratios = collectBorderRatios(measuredSlice9, storedSlice9);
  const isUniform = ratios.length > 0 && haveSameBorderSides(measuredSlice9, storedSlice9) && areRatiosUniform(ratios);
  return isUniform ? readableNumber(ratios[0]) : null;
}

/**
 * Works out the borders and the scale from a placeholder's corner frames.
 * @param measuredSlice9 - Borders measured from the corner frames, in Figma units.
 * @param storedSlice9 - Stored borders, if any.
 * @param expectedScale - Scale the node is expected to be shown at.
 * @returns Borders and the scale the placeholder is shown at.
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
