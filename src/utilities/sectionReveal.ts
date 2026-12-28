/**
 * Scrolls panel sections into view (UI side).
 * @packageDocumentation
 */

import { followElementSize } from "utilities/elementFollowing";

/**
 * Scrolls to a section, and again each time it grows shortly after, e.g. once a preview has rendered.
 * @param section - Section element.
 * @returns Function that stops following the section.
 */
export function revealSection(section: HTMLElement): () => void {
  return followElementSize(section, () => { section.scrollIntoView({ block: "start" }); });
}
