/**
 * Vector and number math.
 * @packageDocumentation
 */

/**
 * Largest distance to a whole number that positions snap to.
 */
export const POSITION_SNAP_TOLERANCE = 0.5;

/**
 * Constructs a Vector4.
 * @param x - X component of the vector.
 * @param y - Y component of the vector.
 * @param z - Z component of the vector.
 * @param w - W component of the vector.
 * @returns Vector4 with the specified components.
 */
export function vector4(x: number, y?: number, z?: number, w?: number): Vector4 {
  if (y == undefined && z == undefined && w == undefined) {
    return { x, y: x, z: x, w: x };
  }
  y = y !== undefined ? y : 0;
  z = z !== undefined ? z : 0;
  w = w !== undefined ? w : 0;
  return { x, y, z, w };
}

/**
 * Checks whether a value is a Vector4.
 * @param value - Value to check.
 * @returns Whether the value is a Vector4.
 */
export function isVector4(value: unknown): value is Vector4 {
  return (
    !!value &&
    typeof value === "object" &&
    "x" in value && typeof value.x === "number" &&
    "y" in value && typeof value.y === "number" &&
    "z" in value && typeof value.z === "number" &&
    "w" in value && typeof value.w === "number");
}

/**
 * Checks whether a vector is a zero vector.
 * @param vector - Vector to check.
 * @returns Whether the vector is a zero vector.
 */
export function isZeroVector(vector?: Vector4): boolean {
  if (!vector) {
    return false;
  }
  return vector.x === 0 && vector.y === 0 && vector.z === 0 && vector.w === 0;
}

/**
 * Checks whether a vector is a one-scale vector.
 * @param vector - Vector to check.
 * @returns Whether the vector is a one-scale vector.
 */
export function isOneScaleVector(vector?: Vector4): boolean {
  if (!vector) {
    return false;
  }
  return vector.x === 1 && vector.y === 1;
}

/**
 * Checks whether two vectors are equal.
 * @param a - First vector.
 * @param b - Second vector.
 * @returns Whether the vectors are equal.
 */
export function areVectorsEqual(a: Vector4, b: Vector4): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z && a.w === b.w;
}

/**
 * Adds multiple vectors component-wise.
 * @param vector - First vector.
 * @param vectors - Vectors to add.
 * @returns Component-wise sum.
 */
export function addVectors(vector: Vector4, ...vectors: Vector4[]): Vector4 {
  return vectors.reduce(vectorSumReducer, vector);
}

/**
 * Adds a vector to a running sum.
 * @param vectorSum - Sum so far.
 * @param vector - Vector to add.
 * @returns Sum.
 */
function vectorSumReducer(vectorSum: Vector4, vector: Vector4) {
  const x = vectorSum.x + vector.x;
  const y = vectorSum.y + vector.y;
  const z = vectorSum.z + vector.z;
  const w = vectorSum.w + vector.w;
  return vector4(x, y, z, w);
}

/**
 * Adds a number to every component.
 * @param vector - Vector.
 * @param value - Number to add.
 * @returns Result.
 */
export function addValueToVector(vector: Vector4, value: number): Vector4 {
  const x = vector.x + value;
  const y = vector.y + value;
  const z = vector.z + value;
  const w = vector.w + value;
  return vector4(x, y, z, w);
}

/**
 * Subtracts two vectors component-wise.
 * @param a - First vector.
 * @param b - Second vector.
 * @returns Component-wise difference.
 */
export function subVectors(a: Vector4, b: Vector4): Vector4 {
  return vector4(a.x - b.x, a.y - b.y, a.z, a.w);
}

/**
 * Multiplies every component by a number.
 * @param vector - Vector.
 * @param value - Multiplier.
 * @returns Result.
 */
export function multiplyVectorByValue(vector: Vector4, value: number): Vector4 {
  const x = vector.x * value;
  const y = vector.y * value;
  const z = vector.z * value;
  const w = vector.w * value;
  return vector4(x, y, z, w);
}

/**
 * Divides every component by a number; dividing by zero returns the vector.
 * @param vector - Vector.
 * @param value - Divisor.
 * @returns Result.
 */
export function divideVectorByValue(vector: Vector4, value: number): Vector4 {
  if (value === 0) {
    return vector;
  }
  const x = vector.x / value;
  const y = vector.y / value;
  const z = vector.z / value;
  const w = vector.w / value;
  return vector4(x, y, z, w);
}

/**
 * Creates a copy of the vector.
 * @param vector - Vector to copy.
 * @returns Copy of the vector.
 */
export function copyVector(vector: Vector4): Vector4 {
  return vector4(vector.x, vector.y, vector.z, vector.w);
}

/**
 * Negates every component.
 * @param vector - Vector.
 * @returns Result.
 */
export function flipVector(vector: Vector4): Vector4 {
  return multiplyVectorByValue(vector, -1);
}

/**
 * Negates the x component.
 * @param vector - Vector.
 * @returns Result.
 */
export function flipVectorX(vector: Vector4): Vector4 {
  const { x, y, z, w } = vector;
  return vector4(-x, y, z, w);
}

/**
 * Negates the y component.
 * @param vector - Vector.
 * @returns Result.
 */
export function flipVectorY(vector: Vector4): Vector4 {
  const { x, y, z, w } = vector;
  return vector4(x, -y, z, w);
}

/**
 * Negates the z component.
 * @param vector - Vector.
 * @returns Result.
 */
export function flipVectorZ(vector: Vector4): Vector4 {
  const { x, y, z, w } = vector;
  return vector4(x, y, -z, w);
}

/**
 * Negates the w component.
 * @param vector - Vector.
 * @returns Result.
 */
export function flipVectorW(vector: Vector4): Vector4 {
  const { x, y, z, w } = vector;
  return vector4(x, y, z, -w);
}

/**
 * Clamps a value between a minimum and maximum value.
 * @param value - Value to clamp.
 * @param min - Minimum allowable value.
 * @param max - Maximum allowable value.
 * @returns Clamped value.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Gets the sign of a number; zero counts as positive.
 * @param value - Number.
 * @returns 1 or -1.
 */
export function detectSign(value: number): 1 | -1 {
  if (value >= 0) {
    return 1;
  }
  return -1;
}

/**
 * Rounds a number toward zero.
 * @param value - Number.
 * @returns Rounded number.
 */
export function absFloor(value: number): number {
  const sign = detectSign(value);
  const flooredValue = Math.floor(Math.abs(value));
  return flooredValue * sign;
}

/**
 * Rounds a number to three decimals.
 * @param number - Number.
 * @returns Rounded number.
 */
export function readableNumber(number: number): number {
  return Math.round(number * 1000) / 1000;
}

/**
 * Rounds every component for output.
 * @param vector - Vector.
 * @returns Rounded vector.
 */
export function readableVector(vector: Vector4): Vector4 {
  const x = readableNumber(vector.x);
  const y = readableNumber(vector.y);
  const z = readableNumber(vector.z);
  const w = readableNumber(vector.w);
  return vector4(x, y, z, w);
}

/**
 * Snaps a number to a whole number within a tolerance.
 * @param value - Number to snap.
 * @param tolerance - Largest distance from the whole number that is snapped.
 * @returns Snapped number.
 */
export function snapNumberToInteger(value: number, tolerance: number): number {
  const nearestInteger = Math.round(value);
  const distance = Math.abs(value - nearestInteger);
  const snapped = distance <= tolerance;
  // Adding 0 turns -0 into 0, so a snapped coordinate never serializes as negative zero.
  return snapped ? nearestInteger + 0 : value;
}

/**
 * Snaps x and y to whole numbers when within the tolerance.
 * @param position - Position to snap.
 * @param tolerance - Largest distance from a whole number that is snapped.
 * @returns Snapped position.
 */
export function snapPositionToIntegers(position: Vector4, tolerance: number = POSITION_SNAP_TOLERANCE): Vector4 {
  const x = snapNumberToInteger(position.x, tolerance);
  const y = snapNumberToInteger(position.y, tolerance);
  return vector4(x, y, position.z, position.w);
}

/**
 * Rounds a number to five decimals.
 * @param number - Number.
 * @returns Rounded number.
 */
export function readablePreciseNumber(number: number): number {
  return Math.round(number * 100000) / 100000;
}

/**
 * Rounds every quaternion component to five decimals.
 * @param vector - Quaternion.
 * @returns Rounded quaternion.
 */
export function readableQuaternion(vector: Vector4): Vector4 {
  const x = readablePreciseNumber(vector.x);
  const y = readablePreciseNumber(vector.y);
  const z = readablePreciseNumber(vector.z);
  const w = readablePreciseNumber(vector.w);
  return vector4(x, y, z, w);
}

/**
 * Calculates the center of a rectangle rotated around its top-left corner.
 * @param x - X-coordinate of the top-left corner.
 * @param y - Y-coordinate of the top-left corner.
 * @param width - Width of the rectangle.
 * @param height - Height of the rectangle.
 * @param rotation - Rotation angle in degrees.
 * @returns Center coordinates of the rotated  rectangle.
 */
export function calculateCenter(x: number, y: number, width: number, height: number, rotation: number): Vector4 {
  const radians = convertDegreesToRadians(rotation);
  const upperRightX = x + width * Math.cos(radians);
  const upperRightY = y - width * Math.sin(radians);
  const lowerLeftX = x + height * Math.sin(radians);
  const lowerLeftY = y + height * Math.cos(radians);
  const lowerRightX = upperRightX + height * Math.sin(radians);
  const lowerRightY = upperRightY + height * Math.cos(radians);
  const centerX = (x + lowerRightX + upperRightX + lowerLeftX) / 4;
  const centerY = (y + lowerRightY + upperRightY + lowerLeftY) / 4;
  return vector4(centerX, centerY, 0, 0);
}

/**
 * Calculates the hypotenuse of a right triangle.
 * @param a - Length of the first leg.
 * @param b - Length of the second leg.
 * @returns Length of the hypotenuse.
 */
export function calculateHypotenuse(a: number, b: number): number {
  return Math.sqrt(a * a + b * b);
}

/**
 * Converts degrees to radians.
 * @param degrees - Angle in degrees.
 * @returns Angle in radians.
 */
export function convertDegreesToRadians(degrees: number): number {
  return degrees * Math.PI / 180;
}

/**
 * Converts the rotation around the z-axis into a quaternion.
 * @param degrees - Rotation in degrees.
 * @returns Quaternion representing the rotation.
 */
export function convertRotationToQuaternion(degrees: number): Vector4 {
  const radians = convertDegreesToRadians(degrees);
  const half = radians / 2;
  const z = Math.sin(half);
  const w = Math.cos(half);
  return vector4(0, 0, z, w);
}

/**
 * Wraps the angle into the [-180, 180) degrees range.
 * @param degrees - Angle to wrap.
 * @returns Wrapped angle.
 */
export function wrapDegrees(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}
