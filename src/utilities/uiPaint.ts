/**
 * UI helper that waits until state changes are painted.
 * @packageDocumentation
 */

import { tick } from "svelte";

/**
 * Longest paint wait in milliseconds; animation frames don't fire in a hidden UI.
 */
const PAINT_WAIT_TIMEOUT = 100;

/**
 * Waits for the next animation frame.
 * @returns Promise resolved before the next paint.
 */
function waitForAnimationFrame(): Promise<void> {
  return new Promise(resolve => { requestAnimationFrame(() => { resolve(); }); });
}

/**
 * Waits for two animation frames: the second one runs after the first paint.
 * @returns Promise resolved after a paint.
 */
async function waitForPaintedFrame(): Promise<void> {
  await waitForAnimationFrame();
  await waitForAnimationFrame();
}

/**
 * Waits for a duration.
 * @param duration - Duration in milliseconds.
 * @returns Promise resolved after the duration.
 */
function waitForTimeout(duration: number): Promise<void> {
  return new Promise(resolve => { setTimeout(resolve, duration); });
}

/**
 * Waits until pending Svelte updates are applied and painted, or the paint wait times out.
 * @returns Promise resolved after the paint.
 */
export async function waitForPaint(): Promise<void> {
  await tick();
  const paintedFrame = waitForPaintedFrame();
  const timeout = waitForTimeout(PAINT_WAIT_TIMEOUT);
  await Promise.race([ paintedFrame, timeout ]);
}
