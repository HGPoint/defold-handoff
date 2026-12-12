/**
 * Packs atlas sprites into a compact layout.
 * @packageDocumentation
 */


type PlacementScorer = (free: PackingRectangle, width: number, height: number, placed: PackingRectangle[]) => number[];
type ItemComparer = (first: PackingItem, second: PackingItem) => number;

type BinPacking = {
  freeRectangles: PackingRectangle[],
  placed: PackingRectangle[],
  placements: PackingPlacement[],
}

const CANDIDATE_WIDTH_FACTORS = [ 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2, 2.5, 3 ];

const COMPACT_WIDTH_STEPS = 24;
const COMPACT_MAX_WIDTH_FACTOR = 2.5;
const COMPACT_MAX_ASPECT_RATIO = 2;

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

/**
 * Scores a spot by where the item's bottom edge ends up, then how far left it is (lower is better).
 */
function scoreBottomLeft(free: PackingRectangle, width: number, height: number): number[] {
  return [ free.y + height, free.x ];
}

/**
 * Scores a spot by the smaller leftover side, then the larger one (lower is better).
 */
function scoreBestShortSideFit(free: PackingRectangle, width: number, height: number): number[] {
  const leftoverWidth = free.width - width;
  const leftoverHeight = free.height - height;
  return [ Math.min(leftoverWidth, leftoverHeight), Math.max(leftoverWidth, leftoverHeight) ];
}

/**
 * Scores a spot by the larger leftover side, then the smaller one (lower is better).
 */
function scoreBestLongSideFit(free: PackingRectangle, width: number, height: number): number[] {
  const leftoverWidth = free.width - width;
  const leftoverHeight = free.height - height;
  return [ Math.max(leftoverWidth, leftoverHeight), Math.min(leftoverWidth, leftoverHeight) ];
}

/**
 * Scores a spot by the free area left over, then the smaller leftover side (lower is better).
 */
function scoreBestAreaFit(free: PackingRectangle, width: number, height: number): number[] {
  const leftoverArea = free.width * free.height - width * height;
  const leftoverWidth = free.width - width;
  const leftoverHeight = free.height - height;
  return [ leftoverArea, Math.min(leftoverWidth, leftoverHeight) ];
}

/**
 * Measures the length along which two ranges overlap.
 */
function measureOverlap(firstStart: number, firstEnd: number, secondStart: number, secondEnd: number): number {
  const overlap = Math.min(firstEnd, secondEnd) - Math.max(firstStart, secondStart);
  return Math.max(0, overlap);
}

/**
 * Measures how long the edges of the candidate touch the bin's top and left edges and the items already placed.
 */
function measureContactLength(candidate: PackingRectangle, placed: PackingRectangle[]): number {
  const binEdgesContact = (candidate.x === 0 ? candidate.height : 0) + (candidate.y === 0 ? candidate.width : 0);
  return placed.reduce((total, other) => {
    const touchesSide = other.x + other.width === candidate.x || candidate.x + candidate.width === other.x;
    const touchesTopOrBottom = other.y + other.height === candidate.y || candidate.y + candidate.height === other.y;
    const sideContact = touchesSide ? measureOverlap(candidate.y, candidate.y + candidate.height, other.y, other.y + other.height) : 0;
    const topOrBottomContact = touchesTopOrBottom ? measureOverlap(candidate.x, candidate.x + candidate.width, other.x, other.x + other.width) : 0;
    return total + sideContact + topOrBottomContact;
  }, binEdgesContact);
}

/**
 * Scores a spot by how much of the item's outline touches the bin edges and placed items, then by its bottom edge (lower is better).
 */
function scoreContactPoint(free: PackingRectangle, width: number, height: number, placed: PackingRectangle[]): number[] {
  const candidate = createRectangle(free.x, free.y, width, height);
  const contactLength = measureContactLength(candidate, placed);
  return [ -contactLength, free.y + height ];
}

const PLACEMENT_SCORERS: readonly PlacementScorer[] = [
  scoreBottomLeft,
  scoreBestShortSideFit,
  scoreBestLongSideFit,
  scoreBestAreaFit,
  scoreContactPoint,
];

function compareItemsByArea(first: PackingItem, second: PackingItem): number {
  return second.width * second.height - first.width * first.height || compareItemsBySize(first, second);
}

function compareItemsByHeight(first: PackingItem, second: PackingItem): number {
  return second.height - first.height || compareItemsBySize(first, second);
}

function compareItemsByWidth(first: PackingItem, second: PackingItem): number {
  return second.width - first.width || compareItemsBySize(first, second);
}

function compareItemsByPerimeter(first: PackingItem, second: PackingItem): number {
  return second.width + second.height - first.width - first.height || compareItemsBySize(first, second);
}

const ITEM_COMPARERS: readonly ItemComparer[] = [
  compareItemsBySize,
  compareItemsByArea,
  compareItemsByHeight,
  compareItemsByWidth,
  compareItemsByPerimeter,
];

/**
 * Compares two placement scores item by item.
 * @returns True if the first score is lower, otherwise false.
 */
function isScoreLower(first: number[], second: number[]): boolean {
  const differingIndex = first.findIndex((value, index) => value !== second[index]);
  return differingIndex >= 0 && first[differingIndex] < second[differingIndex];
}

/**
 * Finds the spot for the item with the lowest score among the free rectangles it fits in.
 * @returns The spot, or null if the item fits nowhere.
 */
function findBestPosition(packing: BinPacking, item: PackingItem, scorer: PlacementScorer): WithNull<PackingRectangle> {
  let bestPosition: WithNull<PackingRectangle> = null;
  let bestScore: number[] = [];
  packing.freeRectangles.forEach(free => {
    const fits = item.width <= free.width && item.height <= free.height;
    if (fits) {
      const score = scorer(free, item.width, item.height, packing.placed);
      if (!bestPosition || isScoreLower(score, bestScore)) {
        bestPosition = createRectangle(free.x, free.y, item.width, item.height);
        bestScore = score;
      }
    }
  });
  return bestPosition;
}

/**
 * Places the item at the given spot and updates the free rectangles.
 */
function occupyPosition(packing: BinPacking, item: PackingItem, position: PackingRectangle): BinPacking {
  const splitRectangles = packing.freeRectangles.flatMap(free => splitFreeRectangle(free, position));
  const freeRectangles = pruneFreeRectangles(splitRectangles);
  const placed = [ ...packing.placed, position ];
  const placements = [ ...packing.placements, { id: item.id, x: position.x, y: position.y } ];
  return { freeRectangles, placed, placements };
}

/**
 * Packs the items, in their order, into a bin of fixed size.
 * @param items - The items to pack, already inflated by the spacing.
 * @param width - The width of the bin.
 * @param height - The height of the bin.
 * @param scorer - The rule that picks a spot for each item.
 * @returns The placements, or null if not every item fits.
 */
function packIntoBin(items: PackingItem[], width: number, height: number, scorer: PlacementScorer): WithNull<PackingPlacement[]> {
  let packing: WithNull<BinPacking> = { freeRectangles: [ createRectangle(0, 0, width, height) ], placed: [], placements: [] };
  for (const item of items) {
    const position: WithNull<PackingRectangle> = packing ? findBestPosition(packing, item, scorer) : null;
    packing = packing && position ? occupyPosition(packing, item, position) : null;
  }
  return packing ? packing.placements : null;
}

/**
 * Tries every item order and placement rule until the items fit into the bin.
 * @param orderings - The items in each order to try, already inflated by the spacing.
 * @returns The placements of the first combination that fits, or null if none does.
 */
function tryPackIntoBin(orderings: PackingItem[][], width: number, height: number): WithNull<PackingPlacement[]> {
  let placements: WithNull<PackingPlacement[]> = null;
  for (const items of orderings) {
    for (const scorer of PLACEMENT_SCORERS) {
      placements = placements ?? packIntoBin(items, width, height, scorer);
    }
  }
  return placements;
}

/**
 * Finds the lowest bin of the given width that holds every item, by binary search over its height.
 * @param orderings - The items in each order to try, already inflated by the spacing.
 * @param width - The width of the bin.
 * @param minimumHeight - A height known to be too low or just enough.
 * @param maximumHeight - A height known to be enough (every item stacked).
 * @returns The placements in the lowest bin found.
 */
function findLowestBin(orderings: PackingItem[][], width: number, minimumHeight: number, maximumHeight: number): WithNull<PackingPlacement[]> {
  let lowHeight = minimumHeight;
  let highHeight = maximumHeight;
  let placements: WithNull<PackingPlacement[]> = null;
  while (lowHeight < highHeight) {
    const middleHeight = Math.floor((lowHeight + highHeight) / 2);
    const middlePlacements = tryPackIntoBin(orderings, width, middleHeight);
    if (middlePlacements) {
      placements = middlePlacements;
      highHeight = middleHeight;
    } else {
      lowHeight = middleHeight + 1;
    }
  }
  return placements ?? tryPackIntoBin(orderings, width, highHeight);
}

/**
 * Resolves evenly spread bin widths from the widest item up to a few times the ideal square side, capped by the maximum width.
 * @param items - The items, already inflated by the spacing.
 * @param maxWidth - The maximum layout width, already inflated by the spacing.
 * @returns The unique bin widths.
 */
function resolveCompactWidths(items: PackingItem[], maxWidth: number): number[] {
  const widestItem = items.reduce((maximum, item) => Math.max(maximum, item.width), 0);
  const totalArea = items.reduce((total, item) => total + item.width * item.height, 0);
  const idealWidth = Math.ceil(Math.sqrt(totalArea) * COMPACT_MAX_WIDTH_FACTOR);
  const cappedWidth = Math.min(idealWidth, maxWidth);
  const widestWidth = Math.max(widestItem, cappedWidth);
  const steps = Array.from({ length: COMPACT_WIDTH_STEPS + 1 }, (_, index) => index / COMPACT_WIDTH_STEPS);
  const widths = steps.map(step => Math.round(widestItem + (widestWidth - widestItem) * step));
  return [ ...new Set(widths) ];
}

/**
 * Rates a layout by its area, raised for layouts longer than the allowed aspect ratio (lower is better).
 */
function calculateLayoutCost(layout: PackingLayout): number {
  const longerSide = Math.max(layout.width, layout.height);
  const shorterSide = Math.max(1, Math.min(layout.width, layout.height));
  const aspectRatio = longerSide / shorterSide;
  const aspectPenalty = Math.max(1, aspectRatio / COMPACT_MAX_ASPECT_RATIO);
  return layout.width * layout.height * aspectPenalty;
}

/**
 * Packs the items into a layout of the given width as low as possible.
 * @param orderings - The items in each order to try, already inflated by the spacing.
 * @param items - The items, at their own size.
 * @param width - The width of the bin.
 * @returns The layout, or null if the items do not fit.
 */
function packIntoLowestBin(orderings: PackingItem[][], items: PackingItem[], width: number): WithNull<PackingLayout> {
  const [ inflatedItems ] = orderings;
  const tallestItem = inflatedItems.reduce((maximum, item) => Math.max(maximum, item.height), 0);
  const totalArea = inflatedItems.reduce((total, item) => total + item.width * item.height, 0);
  const stackedHeight = inflatedItems.reduce((total, item) => total + item.height, 0);
  const minimumHeight = Math.max(tallestItem, Math.ceil(totalArea / width));
  const placements = findLowestBin(orderings, width, minimumHeight, stackedHeight);
  return placements ? measureLayout(placements, items) : null;
}

/**
 * Packs the items as compactly as possible, leaving the least empty area between them. Searches harder than `packItemsBySize`:
 * several item orders and placement rules, at many widths, each in the lowest bin that holds them. Meant for a few dozen large
 * items (the atlases of a section), where a quick search leaves large gaps.
 * @param items - The items to pack.
 * @param options - The spacing between items and the maximum layout width.
 * @returns The most compact layout found, no longer than twice its width (or height) unless that leaves less empty area.
 */
export function packItemsCompactly(items: PackingItem[], options: PackingOptions): PackingLayout {
  const { spacing, maxWidth } = options;
  const emptyLayout: PackingLayout = { placements: [], width: 0, height: 0 };
  const inflatedItems = items.map(item => inflateItem(item, spacing));
  const orderings = ITEM_COMPARERS.map(comparer => [ ...inflatedItems ].sort(comparer));
  const widths = items.length ? resolveCompactWidths(inflatedItems, maxWidth + spacing) : [];
  const layouts = widths.
    map(width => packIntoLowestBin(orderings, items, width)).
    filter((layout): layout is PackingLayout => !!layout);
  const [ firstLayout = emptyLayout ] = layouts;
  return layouts.reduce((best, layout) => calculateLayoutCost(layout) < calculateLayoutCost(best) ? layout : best, firstLayout);
}
