/**
 * Array helpers.
 * @packageDocumentation
 */

/**
 * Deep-copies an array.
 * @param array - Array to copy.
 * @returns Copy.
 */
export function copyArray<TArray>(array: TArray[]): TArray[] {
  return JSON.parse(JSON.stringify(array));
}

/**
 * Removes duplicate values.
 * @param array - Source array.
 * @returns Unique values.
 */
export function removeDoubles<TArray>(array: TArray[]): TArray[] {
  const uniqueValues = new Set(array);
  return [ ...uniqueValues ];
}

/**
 * Checks whether a value is a non-empty array.
 * @param array - Value to check.
 * @returns Whether it is a non-empty array.
 */
export function checkMeaningfulArray<TArray>(array?: TArray[]): array is TArray[] {
  return !!array && Array.isArray(array) && !!array.length;
}