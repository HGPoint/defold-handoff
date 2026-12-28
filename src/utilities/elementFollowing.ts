/**
 * Follows an element's size for a short time (UI side).
 * @packageDocumentation
 */

import { FOLLOW_DURATION } from "config/constants";

/**
 * User input in the panel.
 */
export const USER_INPUT_EVENTS = [ "wheel", "pointerdown", "keydown" ];

/**
 * Calls a handler with the element's first layout and each time it resizes shortly after, until the user does something in the panel.
 * @param element - Element to follow.
 * @param onResize - Resize handler, such as scrolling back to a position.
 * @returns Function that stops following the element.
 */
export function followElementSize(element: HTMLElement, onResize: () => void): () => void {
  const observer = new ResizeObserver(onResize);
  const timeout = setTimeout(stopFollowing, FOLLOW_DURATION);

  function stopFollowing(): void {
    clearTimeout(timeout);
    observer.disconnect();
    USER_INPUT_EVENTS.forEach(type => { window.removeEventListener(type, stopFollowing); });
  }

  USER_INPUT_EVENTS.forEach(type => { window.addEventListener(type, stopFollowing, { passive: true }); });
  observer.observe(element);
  return stopFollowing;
}
