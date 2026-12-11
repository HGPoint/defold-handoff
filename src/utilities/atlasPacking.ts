/**
 * Packs atlas sprites into a compact layout.
 * @packageDocumentation
 */


const CANDIDATE_WIDTH_FACTORS = [ 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2, 2.5, 3 ];

function createRectangle(x: number, y: number, width: number, height: number): PackingRectangle {
  return { x, y, width, height };
}

function doRectanglesIntersect(first: PackingRectangle, second: PackingRectangle): boolean {
  return (
    first.x < second.x + second.width &&
    second.x < first.x + first.width &&
    first.y < second.y + second.height &&
    second.y < first.y + first.height
  );
}

function isRectangleContained(inner: PackingRectangle, outer: PackingRectangle): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

function hasArea(rectangle: PackingRectangle): boolean {
  return rectangle.width > 0 && rectangle.height > 0;
}

/**
 * Splits the free rectangle around the used rectangle into the (up to four) maximal free rectangles left over.
 * @param free - The free rectangle.
 * @param used - The rectangle just occupied by a sprite.
 * @returns The free rectangles remaining.
 */
function splitFreeRectangle(free: PackingRectangle, used: PackingRectangle): PackingRectangle[] {
  if (!doRectanglesIntersect(free, used)) {
    return [ free ];
  }
  const freeRight = free.x + free.width;
  const freeBottom = free.y + free.height;
  const usedRight = used.x + used.width;
  const usedBottom = used.y + used.height;
  return [
    createRectangle(free.x, free.y, used.x - free.x, free.height),
    createRectangle(usedRight, free.y, freeRight - usedRight, free.height),
    createRectangle(free.x, free.y, free.width, used.y - free.y),
    createRectangle(free.x, usedBottom, free.width, freeBottom - usedBottom),
  ].filter(hasArea);
}

/**
 * Removes the free rectangles that are fully contained in another free rectangle.
 * @param rectangles - The free rectangles.
 * @returns The maximal free rectangles.
 */
function pruneFreeRectangles(rectangles: PackingRectangle[]): PackingRectangle[] {
  return rectangles.filter((rectangle, index) => !rectangles.some((other, otherIndex) => (
    otherIndex !== index &&
    isRectangleContained(rectangle, other) &&
    (!isRectangleContained(other, rectangle) || otherIndex < index)
  )));
}

/**
 * Finds the bottom-left position for the item: the free rectangle where the item's bottom edge is the highest, then the leftmost.
 * @param freeRectangles - The free rectangles.
 * @param width - The width of the item.
 * @param height - The height of the item.
 * @returns The position for the item, or null if it fits nowhere.
 */
function findBottomLeftPosition(freeRectangles: PackingRectangle[], width: number, height: number): WithNull<PackingRectangle> {
  return freeRectangles.
    filter(free => width <= free.width && height <= free.height).
    map(free => createRectangle(free.x, free.y, width, height)).
    reduce<WithNull<PackingRectangle>>((best, candidate) => {
      if (!best) {
        return candidate;
      }
      const bestBottom = best.y + best.height;
      const candidateBottom = candidate.y + candidate.height;
      return candidateBottom < bestBottom || (candidateBottom === bestBottom && candidate.x < best.x) ? candidate : best;
    }, null);
}

/**
 * Places the item into the bin and updates the free rectangles.
 * @param state - The current packing state.
 * @param item - The item to place, already inflated by the spacing.
 * @returns The updated packing state.
 */
function placeItem(state: MaxRectsState, item: PackingItem): MaxRectsState {
  const position = findBottomLeftPosition(state.freeRectangles, item.width, item.height);
  if (!position) {
    return state;
  }
  const freeRectangles = pruneFreeRectangles(state.freeRectangles.flatMap(free => splitFreeRectangle(free, position)));
  const placements = [ ...state.placements, { id: item.id, x: position.x, y: position.y } ];
  return { freeRectangles, placements };
}

/**
 * Orders items so that the hardest to place come first: longest side, then area, then id for a stable result.
 */
function compareItemsBySize(first: PackingItem, second: PackingItem): number {
  const sideDifference = Math.max(second.width, second.height) - Math.max(first.width, first.height);
  if (sideDifference !== 0) {
    return sideDifference;
  }
  const areaDifference = second.width * second.height - first.width * first.height;
  if (areaDifference !== 0) {
    return areaDifference;
  }
  return first.id < second.id ? -1 : first.id > second.id ? 1 : 0;
}

/**
 * Inflates the item by the spacing, so that spacing is kept between neighboring sprites only.
 */
function inflateItem(item: PackingItem, spacing: number): PackingItem {
  return { ...item, width: item.width + spacing, height: item.height + spacing };
}

/**
 * Measures the layout from the placements: the bounding box of all placed items.
 */
function measureLayout(placements: PackingPlacement[], items: PackingItem[]): PackingLayout {
  const sizes = new Map(items.map(item => [ item.id, item ]));
  const width = placements.reduce((maximum, placement) => Math.max(maximum, placement.x + (sizes.get(placement.id)?.width || 0)), 0);
  const height = placements.reduce((maximum, placement) => Math.max(maximum, placement.y + (sizes.get(placement.id)?.height || 0)), 0);
  return { placements, width, height };
}

/**
 * Packs the items into a bin of the given width using MaxRects with the bottom-left heuristic.
 * @param items - The items to pack, sorted.
 * @param width - The width of the bin.
 * @param spacing - The spacing between items.
 * @returns The packed layout.
 */
function packIntoWidth(items: PackingItem[], width: number, spacing: number): PackingLayout {
  const inflatedItems = items.map(item => inflateItem(item, spacing));
  const binHeight = inflatedItems.reduce((total, item) => total + item.height, 0);
  const initialState: MaxRectsState = { freeRectangles: [ createRectangle(0, 0, width + spacing, binHeight) ], placements: [] };
  const { placements } = inflatedItems.reduce(placeItem, initialState);
  return measureLayout(placements, items);
}

/**
 * Resolves the candidate atlas widths around the square root of the total area, never narrower than the widest item.
 * @param items - The items to pack.
 * @param spacing - The spacing between items.
 * @param maxWidth - The maximum atlas width.
 * @returns The unique candidate widths.
 */
export function resolveCandidateWidths(items: PackingItem[], spacing: number, maxWidth: number): number[] {
  const widestItem = items.reduce((maximum, item) => Math.max(maximum, item.width), 0);
  const totalArea = items.reduce((total, item) => total + (item.width + spacing) * (item.height + spacing), 0);
  const idealWidth = Math.sqrt(totalArea);
  const upperBound = Math.max(widestItem, maxWidth);
  const widths = CANDIDATE_WIDTH_FACTORS.
    map(factor => Math.ceil(idealWidth * factor)).
    map(width => Math.min(Math.max(width, widestItem), upperBound));
  return [ ...new Set([ widestItem, ...widths ]) ].sort((first, second) => first - second);
}

/**
 * Compares layouts: the shorter longer side wins (the smallest bounding square), then the smaller area.
 */
function isLayoutBetter(candidate: PackingLayout, best: PackingLayout): boolean {
  const candidateLongerSide = Math.max(candidate.width, candidate.height);
  const bestLongerSide = Math.max(best.width, best.height);
  if (candidateLongerSide !== bestLongerSide) {
    return candidateLongerSide < bestLongerSide;
  }
  return candidate.width * candidate.height < best.width * best.height;
}

/**
 * Packs the items as tightly as possible, regardless of their order.
 * @param items - The items to pack.
 * @param options - The spacing between items and the maximum layout width.
 * @returns The tightest layout found. Its size excludes any atlas margin.
 */
export function packItemsBySize(items: PackingItem[], options: PackingOptions): PackingLayout {
  if (items.length === 0) {
    return { placements: [], width: 0, height: 0 };
  }
  const { spacing, maxWidth } = options;
  const sortedItems = [ ...items ].sort(compareItemsBySize);
  const layouts = resolveCandidateWidths(sortedItems, spacing, maxWidth).map(width => packIntoWidth(sortedItems, width, spacing));
  return layouts.reduce((best, layout) => isLayoutBetter(layout, best) ? layout : best);
}

/**
 * Packs the items in rows, keeping their order (left to right, top to bottom).
 * @param items - The items to pack, in the order to keep.
 * @param options - The spacing between items and the row width.
 * @returns The packed layout. Its size excludes any atlas margin.
 */
export function packItemsInRows(items: PackingItem[], options: PackingOptions): PackingLayout {
  const { spacing, maxWidth } = options;
  const widestItem = items.reduce((maximum, item) => Math.max(maximum, item.width), 0);
  const rowWidth = Math.max(maxWidth, widestItem);
  const initialState: RowState = { x: 0, y: 0, rowHeight: 0, placements: [] };
  const { placements } = items.reduce((state, item) => {
    const startsNewRow = state.x > 0 && state.x + item.width > rowWidth;
    const x = startsNewRow ? 0 : state.x;
    const y = startsNewRow ? state.y + state.rowHeight + spacing : state.y;
    const rowHeight = startsNewRow ? item.height : Math.max(state.rowHeight, item.height);
    return {
      x: x + item.width + spacing,
      y,
      rowHeight,
      placements: [ ...state.placements, { id: item.id, x, y } ],
    };
  }, initialState);
  return measureLayout(placements, items);
}

/**
 * Packs the items as tightly as possible while placing them in the given order: each item goes to the highest, then leftmost,
 * free spot, so the order still reads left to right and top to bottom, but smaller items fill the gaps next to larger ones.
 * @param items - The items to pack, in the order to place them.
 * @param options - The spacing between items and the maximum layout width.
 * @returns The tightest ordered layout found.
 */
export function packItemsInOrder(items: PackingItem[], options: PackingOptions): PackingLayout {
  const { spacing, maxWidth } = options;
  const emptyLayout: PackingLayout = { placements: [], width: 0, height: 0 };
  const widths = items.length ? resolveCandidateWidths(items, spacing, maxWidth) : [];
  const layouts = widths.map(width => packIntoWidth(items, width, spacing));
  const [ firstLayout = emptyLayout ] = layouts;
  return layouts.reduce((best, layout) => isLayoutBetter(layout, best) ? layout : best, firstLayout);
}
