/**
 * Panel scroll position types.
 * @packageDocumentation
 */

/**
 * Kind of page the panel shows for a selection.
 */
type PageKind =
  "sections" |
  "section" |
  "atlases" |
  "atlas" |
  "sprites" |
  "sprite" |
  "guiNodes" |
  "guiNode" |
  "gameObjects" |
  "gameObject" |
  "layers" |
  "layer" |
  "project"

/**
 * Section of a page, measured from the top of the visible area.
 */
type PageSectionData = {
  title: string,
  top: number,
  height: number,
}

/**
 * Section at the top of the visible area, and how far it is scrolled past.
 */
type PageScrollAnchorData = {
  title: string,
  offset: number,
}

/**
 * Remembered scroll position; the anchor is null above the first section.
 */
type PageScrollPositionData = {
  scrollTop: number,
  anchor: WithNull<PageScrollAnchorData>,
}

/**
 * Remembered scroll positions, by page kind.
 */
type PageScrollPositionsData = Partial<Record<PageKind, PageScrollPositionData>>

/**
 * Remembers and restores the panel's scroll position for each page kind.
 */
type PageScrollKeeper = {
  capture: (kind: PageKind) => void,
  restore: (kind: PageKind) => void,
  destroy: () => void,
}
