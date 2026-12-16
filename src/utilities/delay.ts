/**
 * Async delay helper.
 * @packageDocumentation
 */

/**
 * Waits for a duration.
 * @param time - Duration in milliseconds.
 * @returns Promise resolved after the delay.
 */
export default async function delay(time: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, time));
}