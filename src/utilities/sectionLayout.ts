/**
 * Pure layouts for arranging the atlases of a section.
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
 * Resolves the section size that holds the arranged atlases with padding, without cutting off other layers of the section.
 * @param layout - The atlas layout.
 * @param padding - The padding around the atlases.
 * @param otherLayersExtent - The right and bottom edges of the section's other layers, in section space.
 * @returns The section size.
 */
export function resolveSectionSize(layout: PackingLayout, padding: number, otherLayersExtent: { right: number, bottom: number }): { width: number, height: number } {
  const width = Math.max(layout.width + padding * 2, otherLayersExtent.right + padding);
  const height = Math.max(layout.height + padding * 2, otherLayersExtent.bottom + padding);
  return { width, height };
}
