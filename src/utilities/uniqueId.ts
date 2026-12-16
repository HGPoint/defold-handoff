/**
 * Unique id resolution for exported nodes and game objects.
 * @packageDocumentation
 */

/**
 * Appends an index to an id.
 * @param originalId - Original id.
 * @param index - Index.
 * @returns Indexed id.
 */
export function resolveIndexedId(originalId: string, index: number): string {
  return `${originalId}_${index}`;
}

/**
 * Resolves an id not taken yet, appending the lowest free index if needed.
 * @param id - Wanted id.
 * @param usedIds - Ids taken so far.
 * @returns Free id.
 */
export function resolveUniqueId(id: string, usedIds: ReadonlySet<string>): string {
  let uniqueId = id;
  let index = 0;
  while (usedIds.has(uniqueId)) {
    index += 1;
    uniqueId = resolveIndexedId(id, index);
  }
  return uniqueId;
}
