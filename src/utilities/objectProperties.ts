/**
 * Object property helpers.
 * @packageDocumentation
 */

/**
 * Checks whether the entry holds a value, i.e. its value is not null.
 * @param entry - The key and value pair to check.
 * @returns True if the value is not null.
 */
function hasNonNullValue(entry: [string, unknown]): boolean {
  const [ , value ] = entry;
  return value !== null;
}

/**
 * Removes null properties, so spread defaults show through.
 * @param data - Object to clean.
 * @returns Copy of the object without null properties.
 */
export function omitNullProperties<T extends object>(data: T): Partial<T> {
  const entries = Object.entries(data);
  const nonNullEntries = entries.filter(hasNonNullValue);
  return Object.fromEntries(nonNullEntries) as Partial<T>;
}
