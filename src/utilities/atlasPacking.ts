/**
 * Packs sprites into compact atlas layouts.
 * @packageDocumentation
 */


/**
 * Scores a spot for an item; lower is better.
 */
type PlacementScorer = (free: PackingRectangle, width: number, height: number, placed: PackingRectangle[]) => number[];

/**
 * Orders items for packing.
 */
type ItemComparer = (first: PackingItem, second: PackingItem) => number;

/**
 * State of a fixed-size bin packing.
 */
type BinPacking = {
  freeRectangles: PackingRectangle[],
  placed: PackingRectangle[],
  placements: PackingPlacement[],
}

/**
 * Widths to try, relative to the ideal square side.
 */
const CANDIDATE_WIDTH_FACTORS = [ 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2, 2.5, 3 ];

/**
 * Number of widths tried by compact packing.
 */
const COMPACT_WIDTH_STEPS = 24;

/**
 * Widest compact layout, relative to the ideal square side.
 */
const COMPACT_MAX_WIDTH_FACTOR = 2.5;

/**
 * Aspect ratio above which compact layouts are penalized.
 */
const COMPACT_MAX_ASPECT_RATIO = 2;

/**
 * Creates a rectangle.
 * @param x - X position.
 * @param y - Y position.
 * @param width - Width.
 * @param height - Height.
 * @returns Rectangle.
 */
function createRectangle(x: number, y: number, width: number, height: number): PackingRectangle {
  return { x, y, width, height };
}

/**
 * Checks whether two rectangles overlap.
 * @param first - First rectangle.
 * @param second - Second rectangle.
 * @returns Whether they overlap.
 */
function doRectanglesIntersect(first: PackingRectangle, second: PackingRectangle): boolean {
  return (
    first.x < second.x + second.width &&
    second.x < first.x + first.width &&
    first.y < second.y + second.height &&
    second.y < first.y + first.height
  );
}

/**
 * Checks whether a rectangle lies inside another.
 * @param inner - Inner rectangle.
 * @param outer - Outer rectangle.
 * @returns Whether it is contained.
 */
function isRectangleContained(inner: PackingRectangle, outer: PackingRectangle): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

/**
 * Checks whether a rectangle has a positive area.
 * @param rectangle - Rectangle.
 * @returns Whether it has area.
 */
function hasArea(rectangle: PackingRectangle): boolean {
  return rectangle.width > 0 && rectangle.height > 0;
}

/**
 * Splits a free rectangle around a used one.
 * @param free - Free rectangle.
 * @param used - Used rectangle.
 * @returns Remaining free rectangles.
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
 * Removes free rectangles contained in others.
 * @param rectangles - Free rectangles.
 * @returns Maximal free rectangles.
 */
function pruneFreeRectangles(rectangles: PackingRectangle[]): PackingRectangle[] {
  return rectangles.filter((rectangle, index) => !rectangles.some((other, otherIndex) => (
    otherIndex !== index &&
    isRectangleContained(rectangle, other) &&
    (!isRectangleContained(other, rectangle) || otherIndex < index)
  )));
}

/**
 * Finds the bottom-left spot for an item.
 * @param freeRectangles - Free rectangles.
 * @param width - Item width.
 * @param height - Item height.
 * @returns Spot, or null.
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
 * Places an item and updates the free rectangles.
 * @param state - Packing state.
 * @param item - Item, inflated by spacing.
 * @returns Updated packing state.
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
 * Orders items hardest-first: longest side, then area, then id.
 * @param first - First item.
 * @param second - Second item.
 * @returns Sort order.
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
 * Grows an item by the spacing.
 * @param item - Item.
 * @param spacing - Spacing.
 * @returns Inflated item.
 */
function inflateItem(item: PackingItem, spacing: number): PackingItem {
  return { ...item, width: item.width + spacing, height: item.height + spacing };
}

/**
 * Measures the bounds of placed items.
 * @param placements - Placements.
 * @param items - Items at their own size.
 * @returns Layout.
 */
function measureLayout(placements: PackingPlacement[], items: PackingItem[]): PackingLayout {
  const sizes = new Map(items.map(item => [ item.id, item ]));
  const width = placements.reduce((maximum, placement) => Math.max(maximum, placement.x + (sizes.get(placement.id)?.width || 0)), 0);
  const height = placements.reduce((maximum, placement) => Math.max(maximum, placement.y + (sizes.get(placement.id)?.height || 0)), 0);
  return { placements, width, height };
}

/**
 * Packs items into a bin of a fixed width.
 * @param items - Items to pack, sorted.
 * @param width - Width of the bin.
 * @param spacing - Spacing between items.
 * @returns Packed layout.
 */
function packIntoWidth(items: PackingItem[], width: number, spacing: number): PackingLayout {
  const inflatedItems = items.map(item => inflateItem(item, spacing));
  const binHeight = inflatedItems.reduce((total, item) => total + item.height, 0);
  const initialState: MaxRectsState = { freeRectangles: [ createRectangle(0, 0, width + spacing, binHeight) ], placements: [] };
  const { placements } = inflatedItems.reduce(placeItem, initialState);
  return measureLayout(placements, items);
}

/**
 * Gets widths to try around the ideal square side.
 * @param items - Items to pack.
 * @param spacing - Spacing between items.
 * @param maxWidth - Maximum atlas width.
 * @returns Candidate widths.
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
 * Checks whether a layout is smaller than the best so far.
 * @param candidate - Candidate layout.
 * @param best - Best layout.
 * @returns Whether the candidate is better.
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
 * Packs items as tightly as possible, ignoring order.
 * @param items - Items to pack.
 * @param options - Spacing and maximum width.
 * @returns Tightest layout.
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
 * Packs items in rows, keeping their order.
 * @param items - Items to pack, in the order to keep.
 * @param options - Spacing and row width.
 * @returns Packed layout.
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
 * Packs items tightly while keeping their reading order.
 * @param items - Items to pack, in the order to place them.
 * @param options - Spacing and maximum width.
 * @returns Layout.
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
 * Scores a spot by bottom edge, then left edge.
 * @param free - Free rectangle.
 * @param width - Item width.
 * @param height - Item height.
 * @returns Score.
 */
function scoreBottomLeft(free: PackingRectangle, width: number, height: number): number[] {
  return [ free.y + height, free.x ];
}

/**
 * Scores a spot by its smaller leftover side.
 * @param free - Free rectangle.
 * @param width - Item width.
 * @param height - Item height.
 * @returns Score.
 */
function scoreBestShortSideFit(free: PackingRectangle, width: number, height: number): number[] {
  const leftoverWidth = free.width - width;
  const leftoverHeight = free.height - height;
  return [ Math.min(leftoverWidth, leftoverHeight), Math.max(leftoverWidth, leftoverHeight) ];
}

/**
 * Scores a spot by its larger leftover side.
 * @param free - Free rectangle.
 * @param width - Item width.
 * @param height - Item height.
 * @returns Score.
 */
function scoreBestLongSideFit(free: PackingRectangle, width: number, height: number): number[] {
  const leftoverWidth = free.width - width;
  const leftoverHeight = free.height - height;
  return [ Math.max(leftoverWidth, leftoverHeight), Math.min(leftoverWidth, leftoverHeight) ];
}

/**
 * Scores a spot by its leftover area.
 * @param free - Free rectangle.
 * @param width - Item width.
 * @param height - Item height.
 * @returns Score.
 */
function scoreBestAreaFit(free: PackingRectangle, width: number, height: number): number[] {
  const leftoverArea = free.width * free.height - width * height;
  const leftoverWidth = free.width - width;
  const leftoverHeight = free.height - height;
  return [ leftoverArea, Math.min(leftoverWidth, leftoverHeight) ];
}

/**
 * Measures how much two ranges overlap.
 * @param firstStart - First range start.
 * @param firstEnd - First range end.
 * @param secondStart - Second range start.
 * @param secondEnd - Second range end.
 * @returns Overlap length.
 */
function measureOverlap(firstStart: number, firstEnd: number, secondStart: number, secondEnd: number): number {
  const overlap = Math.min(firstEnd, secondEnd) - Math.max(firstStart, secondStart);
  return Math.max(0, overlap);
}

/**
 * Measures how much of a spot's outline touches bin edges and placed items.
 * @param candidate - Candidate spot.
 * @param placed - Placed items.
 * @returns Contact length.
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
 * Scores a spot by contact length, then bottom edge.
 * @param free - Free rectangle.
 * @param width - Item width.
 * @param height - Item height.
 * @param placed - Placed items.
 * @returns Score.
 */
function scoreContactPoint(free: PackingRectangle, width: number, height: number, placed: PackingRectangle[]): number[] {
  const candidate = createRectangle(free.x, free.y, width, height);
  const contactLength = measureContactLength(candidate, placed);
  return [ -contactLength, free.y + height ];
}

/**
 * Placement rules tried by compact packing.
 */
const PLACEMENT_SCORERS: readonly PlacementScorer[] = [
  scoreBottomLeft,
  scoreBestShortSideFit,
  scoreBestLongSideFit,
  scoreBestAreaFit,
  scoreContactPoint,
];

/**
 * Orders items by area, largest first.
 * @param first - First item.
 * @param second - Second item.
 * @returns Sort order.
 */
function compareItemsByArea(first: PackingItem, second: PackingItem): number {
  return second.width * second.height - first.width * first.height || compareItemsBySize(first, second);
}

/**
 * Orders items by height, tallest first.
 * @param first - First item.
 * @param second - Second item.
 * @returns Sort order.
 */
function compareItemsByHeight(first: PackingItem, second: PackingItem): number {
  return second.height - first.height || compareItemsBySize(first, second);
}

/**
 * Orders items by width, widest first.
 * @param first - First item.
 * @param second - Second item.
 * @returns Sort order.
 */
function compareItemsByWidth(first: PackingItem, second: PackingItem): number {
  return second.width - first.width || compareItemsBySize(first, second);
}

/**
 * Orders items by perimeter, largest first.
 * @param first - First item.
 * @param second - Second item.
 * @returns Sort order.
 */
function compareItemsByPerimeter(first: PackingItem, second: PackingItem): number {
  return second.width + second.height - first.width - first.height || compareItemsBySize(first, second);
}

/**
 * Item orders tried by compact packing.
 */
const ITEM_COMPARERS: readonly ItemComparer[] = [
  compareItemsBySize,
  compareItemsByArea,
  compareItemsByHeight,
  compareItemsByWidth,
  compareItemsByPerimeter,
];

/**
 * Compares two scores element by element.
 * @param first - First score.
 * @param second - Second score.
 * @returns Whether the first score is lower.
 */
function isScoreLower(first: number[], second: number[]): boolean {
  const differingIndex = first.findIndex((value, index) => value !== second[index]);
  return differingIndex >= 0 && first[differingIndex] < second[differingIndex];
}

/**
 * Finds the lowest-scoring spot for an item.
 * @param packing - Bin state.
 * @param item - Item.
 * @param scorer - Placement rule.
 * @returns Spot, or null if the item fits nowhere.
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
 * Places an item at a spot.
 * @param packing - Bin state.
 * @param item - Item.
 * @param position - Spot.
 * @returns Updated bin state.
 */
function occupyPosition(packing: BinPacking, item: PackingItem, position: PackingRectangle): BinPacking {
  const splitRectangles = packing.freeRectangles.flatMap(free => splitFreeRectangle(free, position));
  const freeRectangles = pruneFreeRectangles(splitRectangles);
  const placed = [ ...packing.placed, position ];
  const placements = [ ...packing.placements, { id: item.id, x: position.x, y: position.y } ];
  return { freeRectangles, placed, placements };
}

/**
 * Packs items in order into a fixed-size bin.
 * @param items - Items, inflated by spacing.
 * @param width - Bin width.
 * @param height - Bin height.
 * @param scorer - Placement rule.
 * @returns Placements, or null if not every item fits.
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
 * Tries every order and rule until the items fit a bin.
 * @param orderings - Item orders, inflated by spacing.
 * @param width - Bin width.
 * @param height - Bin height.
 * @returns Placements of the first combination that fits, or null if none does.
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
 * Binary-searches the lowest bin height that fits every item.
 * @param orderings - Item orders, inflated by spacing.
 * @param width - Bin width.
 * @param minimumHeight - Height known to be too low or just enough.
 * @param maximumHeight - Height known to be enough.
 * @returns Placements, or null.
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
 * Gets evenly spread widths to try for compact packing.
 * @param items - Items, inflated by spacing.
 * @param maxWidth - Maximum width, inflated by spacing.
 * @returns Widths.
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
 * Rates a layout by area, penalizing elongated ones.
 * @param layout - Layout.
 * @returns Cost.
 */
function calculateLayoutCost(layout: PackingLayout): number {
  const longerSide = Math.max(layout.width, layout.height);
  const shorterSide = Math.max(1, Math.min(layout.width, layout.height));
  const aspectRatio = longerSide / shorterSide;
  const aspectPenalty = Math.max(1, aspectRatio / COMPACT_MAX_ASPECT_RATIO);
  return layout.width * layout.height * aspectPenalty;
}

/**
 * Packs items into the lowest layout of a width.
 * @param orderings - Item orders, inflated by spacing.
 * @param items - Items at their own size.
 * @param width - Bin width.
 * @returns Layout, or null.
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
 * Packs items with the least empty area.
 * @param items - Items to pack.
 * @param options - Spacing and maximum width.
 * @returns Most compact layout.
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
