/**
 * Pure comparisons of layer names, for sorting by name.
 * @packageDocumentation
 */

const NAME_CHUNK_PATTERN = /\d+|\D+/g;
const DIGITS_PATTERN = /^\d+$/;

/**
 * Splits a name into runs of digits and runs of other characters, lowercased.
 * @param name - The name to split.
 * @returns The name chunks.
 */
function splitNameIntoChunks(name: string): string[] {
  const lowercaseName = name.toLowerCase();
  return lowercaseName.match(NAME_CHUNK_PATTERN) ?? [];
}

/**
 * Compares two name chunks: numbers by value, other text alphabetically.
 * @param first - The first chunk.
 * @param second - The second chunk.
 * @returns A negative number if the first chunk comes first, a positive number if it comes second, otherwise 0.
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
 * Compares names in natural order: case-insensitive, with numbers compared by value (`atlas2` before `atlas10`).
 * Written by hand, as the Figma plugin sandbox may not provide Intl collation.
 * @param first - The first name.
 * @param second - The second name.
 * @returns A negative number if the first name comes first, a positive number if it comes second, otherwise 0.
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
 * Compares names in natural order (case-insensitive, numbers by value). Names that are equal in natural order are ordered by their exact text,
 * so the order does not depend on the order the names came in.
 * @param first - The first name.
 * @param second - The second name.
 * @returns A negative number if the first name comes first, a positive number if it comes second, otherwise 0.
 */
export function compareNames(first: string, second: string): number {
  const naturalComparison = compareNamesNaturally(first, second);
  let comparison = naturalComparison;
  if (naturalComparison === 0 && first !== second) {
    comparison = first < second ? -1 : 1;
  }
  return comparison;
}
