/**
 * Unique id and name resolution for exported nodes, game objects and files.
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
 * Resolves a name not taken yet, appending the lowest free index if needed.
 * @param name - Wanted name.
 * @param isNameTaken - Checks whether a candidate name is taken.
 * @returns Free name.
 */
export function resolveUniqueName(name: string, isNameTaken: (candidateName: string) => boolean): string {
  let uniqueName = name;
  let index = 0;
  while (isNameTaken(uniqueName)) {
    index += 1;
    uniqueName = resolveIndexedId(name, index);
  }
  return uniqueName;
}

/**
 * Resolves an id not taken yet, appending the lowest free index if needed.
 * @param id - Wanted id.
 * @param usedIds - Ids taken so far.
 * @returns Free id.
 */
export function resolveUniqueId(id: string, usedIds: ReadonlySet<string>): string {
  const isIdTaken = (candidateId: string) => usedIds.has(candidateId);
  return resolveUniqueName(id, isIdTaken);
}
