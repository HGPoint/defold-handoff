/**
 * Remembers and restores the panel's scroll position (UI side).
 * @packageDocumentation
 */

import { SECTION_TITLE_ATTRIBUTE, PAGE_SELECTOR, TOP_BAR_SELECTOR, SCROLL_TOLERANCE } from "config/constants";
import { followElementSize, USER_INPUT_EVENTS } from "utilities/elementFollowing";
import { resolvePageScrollPosition, resolveRestoredScrollTop } from "utilities/pageScroll";

/**
 * Finds the page element.
 * @returns Page element, or null while the panel is collapsed or empty.
 */
function findPage(): WithNull<HTMLElement> {
  return document.querySelector<HTMLElement>(PAGE_SELECTOR);
}

/**
 * Measures the sections of a page.
 * @param page - Page element.
 * @returns Sections, top to bottom.
 */
function measurePageSections(page: HTMLElement): PageSectionData[] {
  const topBar = document.querySelector(TOP_BAR_SELECTOR);
  const visibleTop = topBar?.getBoundingClientRect().bottom ?? 0;
  const matches = page.querySelectorAll(`[${SECTION_TITLE_ATTRIBUTE}]`);
  const elements = Array.from(matches);
  return elements.map(element => {
    const title = element.getAttribute(SECTION_TITLE_ATTRIBUTE) ?? "";
    const { top, height } = element.getBoundingClientRect();
    return { title, top: top - visibleTop, height };
  });
}

/**
 * Scrolls a page to a remembered position, or to the top without one.
 * @param page - Page element.
 * @param position - Remembered position, if any.
 */
function applyPageScrollPosition(page: HTMLElement, position?: PageScrollPositionData): void {
  const sections = measurePageSections(page);
  const scrollTop = resolveRestoredScrollTop(position, window.scrollY, sections);
  const distance = Math.abs(scrollTop - window.scrollY);
  if (distance >= SCROLL_TOLERANCE) {
    window.scrollTo({ top: scrollTop, behavior: "instant" });
  }
}

/**
 * Creates a keeper of scroll positions. Positions last until the plugin closes.
 * @returns Scroll keeper.
 */
export function createPageScrollKeeper(): PageScrollKeeper {
  let positions: PageScrollPositionsData = {};
  let isTouchedByUser = false;
  let stopFollowing: WithNull<() => void> = null;

  function onUserInput(): void {
    isTouchedByUser = true;
  }

  function endFollowing(): void {
    stopFollowing?.();
    stopFollowing = null;
  }

  function capture(kind: PageKind): void {
    const page = findPage();
    endFollowing();
    if (page && (isTouchedByUser || !positions[kind])) {
      const sections = measurePageSections(page);
      const position = resolvePageScrollPosition(window.scrollY, sections);
      positions = { ...positions, [kind]: position };
    }
  }

  function restore(kind: PageKind): void {
    const page = findPage();
    endFollowing();
    isTouchedByUser = false;
    if (page) {
      const position = positions[kind];
      applyPageScrollPosition(page, position);
      stopFollowing = followElementSize(page, () => { applyPageScrollPosition(page, position); });
    }
  }

  function destroy(): void {
    endFollowing();
    USER_INPUT_EVENTS.forEach(type => { window.removeEventListener(type, onUserInput); });
  }

  USER_INPUT_EVENTS.forEach(type => { window.addEventListener(type, onUserInput, { passive: true }); });
  return { capture, restore, destroy };
}
