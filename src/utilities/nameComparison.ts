/**
 * Natural-order name comparison.
 * @packageDocumentation
 */

/**
 * Splits names into digit and non-digit chunks.
 */
const NAME_CHUNK_PATTERN = /\d+|\D+/g;

/**
 * Matches a digit chunk.
 */
const DIGITS_PATTERN = /^\d+$/;

/**
 * Splits a name into runs of digits and runs of other characters, lowercased.
 * @param name - Name to split.
 * @returns Name chunks.
 */
function splitNameIntoChunks(name: string): string[] {
  const lowercaseName = name.toLowerCase();
  return lowercaseName.match(NAME_CHUNK_PATTERN) ?? [];
}

/**
 * Compares two name chunks: numbers by value, other text alphabetically.
 * @param first - First chunk.
 * @param second - Second chunk.
 * @returns Sort order.
 */
function compareNameChunks(first: string, second: string): number {
  const areNumbers = DIGITS_PATTERN.test(first) && DIGITS_PATTERN.test(second);
  let comparison = 0;
  if (areNumbers) {
    comparison = Number(first) - Number(second);
  } else if (first !== second) {
    comparison = first < second ? -1 : 1;
  }
  return comparison;
}

/**
 * Compares names case-insensitively, with numbers by value.
 * @param first - First name.
 * @param second - Second name.
 * @returns Sort order.
 */
export function compareNamesNaturally(first: string, second: string): number {
  const firstChunks = splitNameIntoChunks(first);
  const secondChunks = splitNameIntoChunks(second);
  const sharedLength = Math.min(firstChunks.length, secondChunks.length);
  let comparison = 0;
  let index = 0;
  while (comparison === 0 && index < sharedLength) {
    comparison = compareNameChunks(firstChunks[index], secondChunks[index]);
    index += 1;
  }
  return comparison !== 0 ? comparison : firstChunks.length - secondChunks.length;
}

/**
 * Compares names in natural order (case-insensitive, numbers by value).
 * @param first - First name.
 * @param second - Second name.
 * @returns Sort order.
 */
export function compareNames(first: string, second: string): number {
  const naturalComparison = compareNamesNaturally(first, second);
  let comparison = naturalComparison;
  if (naturalComparison === 0 && first !== second) {
    comparison = first < second ? -1 : 1;
  }
  return comparison;
}
