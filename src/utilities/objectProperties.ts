/**
 * Pure helpers for plain data objects.
 * @packageDocumentation
 */

/**
 * Determines whether the entry holds a value, i.e. its value is not null.
 * @param entry - The key and value pair to check.
 * @returns True if the value is not null, otherwise false.
 */
function hasNonNullValue(entry: [string, unknown]): boolean {
  const [ , value ] = entry;
  return value !== null;
}

/**
 * Removes the properties whose value is null, so that defaults spread before the object show through.
 * Null is how the panel marks a setting that differs across a multiple selection; it is never a stored value.
 * @param data - The object to clean.
 * @returns A copy of the object without null properties.
 */
export function omitNullProperties<T extends object>(data: T): Partial<T> {
  const entries = Object.entries(data);
  const nonNullEntries = entries.filter(hasNonNullValue);
  return Object.fromEntries(nonNullEntries) as Partial<T>;
}
