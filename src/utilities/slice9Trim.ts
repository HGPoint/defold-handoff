/**
 * Pure image helpers for trimming a layer to the smallest image still usable with Slice 9:
 * the corners and edges are kept, and the stretchable middle row and column are cut down to a few pixels.
 * Images are plain RGBA pixel arrays, so everything here runs without a canvas.
 * @packageDocumentation
 */

const CHANNEL_COUNT = 4;
const MINIMUM_MIDDLE_SIZE = 1;

/**
 * Reads the RGBA channels of one pixel.
 * @param image - The image.
 * @param x - The column.
 * @param y - The row.
 * @returns The offset of the pixel's first channel.
 */
function resolvePixelOffset(image: PixelImage, x: number, y: number): number {
  return (y * image.width + x) * CHANNEL_COUNT;
}

/**
 * Determines whether two pixels are identical in every channel.
 * @param image - The image.
 * @param firstOffset - The offset of the first pixel.
 * @param secondOffset - The offset of the second pixel.
 * @returns True if the pixels are identical, otherwise false.
 */
function arePixelsEqual(image: PixelImage, firstOffset: number, secondOffset: number): boolean {
  let equal = true;
  let channel = 0;
  while (equal && channel < CHANNEL_COUNT) {
    equal = image.data[firstOffset + channel] === image.data[secondOffset + channel];
    channel += 1;
  }
  return equal;
}

/**
 * Determines whether a column repeats in the next one, pixel for pixel.
 * @param image - The image.
 * @param x - The first column; it is compared with the next one.
 * @returns True if the columns are identical, otherwise false.
 */
function isColumnRepeatedNext(image: PixelImage, x: number): boolean {
  let repeated = true;
  let y = 0;
  while (repeated && y < image.height) {
    const offset = resolvePixelOffset(image, x, y);
    const nextOffset = resolvePixelOffset(image, x + 1, y);
    repeated = arePixelsEqual(image, offset, nextOffset);
    y += 1;
  }
  return repeated;
}

/**
 * Determines whether a row repeats in the next one, pixel for pixel.
 * @param image - The image.
 * @param y - The first row; it is compared with the next one.
 * @returns True if the rows are identical, otherwise false.
 */
function isRowRepeatedNext(image: PixelImage, y: number): boolean {
  let repeated = true;
  let x = 0;
  while (repeated && x < image.width) {
    const offset = resolvePixelOffset(image, x, y);
    const nextOffset = resolvePixelOffset(image, x, y + 1);
    repeated = arePixelsEqual(image, offset, nextOffset);
    x += 1;
  }
  return repeated;
}

/**
 * Collects every run of lines (columns or rows) that repeat exactly: each line in a run is identical to the next one.
 * @param lineCount - The number of lines.
 * @param isRepeatedNext - Tells whether a line is identical to the next one.
 * @returns The runs, each from its first to its last line, in order.
 */
export function collectUniformRuns(lineCount: number, isRepeatedNext: (index: number) => boolean): UniformLineRun[] {
  const runs: UniformLineRun[] = [];
  let runStart = 0;
  for (let index = 0; index < lineCount - 1; index++) {
    if (!isRepeatedNext(index)) {
      if (index > runStart) {
        runs.push({ start: runStart, end: index });
      }
      runStart = index + 1;
    }
  }
  if (lineCount - 1 > runStart) {
    runs.push({ start: runStart, end: lineCount - 1 });
  }
  return runs;
}

/**
 * Determines whether the run lies inside the image: it touches neither the first nor the last line.
 * @param run - The run.
 * @param lineCount - The number of lines.
 * @returns True if the run is inside the image, otherwise false.
 */
function isInteriorRun(run: UniformLineRun, lineCount: number): boolean {
  return run.start > 0 && run.end < lineCount - 1;
}

/**
 * Picks the longer of two runs, keeping the earlier one on a tie.
 * @param best - The longest run so far.
 * @param run - The run to compare.
 * @returns The longer run.
 */
function pickLongerRun(best: WithNull<UniformLineRun>, run: UniformLineRun): UniformLineRun {
  const isLonger = !best || run.end - run.start > best.end - best.start;
  return isLonger || !best ? run : best;
}

/**
 * Finds the longest run of exactly repeating lines that does not touch the image edge: a run reaching the edge is no Slice 9 middle.
 * @param lineCount - The number of lines.
 * @param isRepeatedNext - Tells whether a line is identical to the next one.
 * @returns The first and last line of the longest interior run, or null when there is none.
 */
export function findLongestInteriorRun(lineCount: number, isRepeatedNext: (index: number) => boolean): WithNull<UniformLineRun> {
  const runs = collectUniformRuns(lineCount, isRepeatedNext);
  const interiorRuns = runs.filter(run => isInteriorRun(run, lineCount));
  return interiorRuns.reduce<WithNull<UniformLineRun>>(pickLongerRun, null);
}

/**
 * Resolves the borders along one axis from its run: everything outside the run, or, without a run, a split in the middle so that nothing is cut.
 * @param run - The longest interior run, or null.
 * @param lineCount - The number of lines (pixels) along the axis.
 * @param scale - The scale the image was rendered at.
 * @returns The start and end border in layer units.
 */
function resolveAxisBorders(run: WithNull<UniformLineRun>, lineCount: number, scale: number): { start: number, end: number } {
  const length = Math.ceil(lineCount / scale);
  const half = Math.floor(length / 2);
  const start = run ? Math.ceil(run.start / scale) : half;
  const end = run ? Math.ceil((lineCount - 1 - run.end) / scale) : length - half;
  return { start, end };
}

/**
 * Detects the Slice 9 borders: everything outside the longest run of exactly repeating columns and rows that lies inside the image.
 * An axis without such a run gets borders that leave nothing to cut.
 * @param image - The rendered image.
 * @param scale - The scale the image was rendered at; the borders are returned in layer units.
 * @returns The borders (x: left, y: top, z: right, w: bottom) in layer units.
 */
export function detectSlice9Borders(image: PixelImage, scale: number): Vector4 {
  const columnRun = findLongestInteriorRun(image.width, x => isColumnRepeatedNext(image, x));
  const rowRun = findLongestInteriorRun(image.height, y => isRowRepeatedNext(image, y));
  const horizontal = resolveAxisBorders(columnRun, image.width, scale);
  const vertical = resolveAxisBorders(rowRun, image.height, scale);
  return { x: horizontal.start, y: vertical.start, z: horizontal.end, w: vertical.end };
}

/**
 * Fits the borders and the middle size into the layer: whole units, not negative, and leaving room for the middle.
 * @param borders - The requested borders in layer units.
 * @param size - The layer size (x: width, y: height) in layer units.
 * @param middleSize - The requested middle size in layer units.
 * @returns The fitted borders and middle size.
 */
export function fitSlice9Trim(borders: Vector4, size: Vector4, middleSize: number): { borders: Vector4, middleSize: number } {
  const middle = Math.max(MINIMUM_MIDDLE_SIZE, Math.round(middleSize));
  const width = Math.floor(size.x);
  const height = Math.floor(size.y);
  const left = Math.max(0, Math.round(borders.x));
  const top = Math.max(0, Math.round(borders.y));
  const right = Math.max(0, Math.min(Math.round(borders.z), width - left - middle));
  const bottom = Math.max(0, Math.min(Math.round(borders.w), height - top - middle));
  const fittedLeft = Math.min(left, Math.max(0, width - middle));
  const fittedTop = Math.min(top, Math.max(0, height - middle));
  return { borders: { x: fittedLeft, y: fittedTop, z: right, w: bottom }, middleSize: middle };
}

/**
 * Resolves the kept middle along one axis: the fitted middle when the axis is cut, otherwise everything between the borders.
 * @param length - The layer length along the axis, in layer units.
 * @param startBorder - The start border in layer units.
 * @param endBorder - The end border in layer units.
 * @param middleSize - The fitted middle size in layer units.
 * @param isCut - Whether the axis is cut.
 * @returns The kept middle in layer units.
 */
function resolveAxisMiddle(length: number, startBorder: number, endBorder: number, middleSize: number, isCut: boolean): number {
  const fullMiddle = Math.max(middleSize, length - startBorder - endBorder);
  return isCut ? middleSize : fullMiddle;
}

/**
 * Resolves the kept middle along both axes, leaving an axis whole when it is not cut.
 * @param borders - The fitted borders in layer units.
 * @param size - The layer size (x: width, y: height) in layer units.
 * @param middleSize - The fitted middle size in layer units.
 * @param cutAxes - Which axes are cut: horizontally removes middle columns, vertically removes middle rows.
 * @returns The kept middle (x: width of the middle columns, y: height of the middle rows) in layer units.
 */
export function resolveSlice9Middle(borders: Vector4, size: Vector4, middleSize: number, cutAxes: Slice9CutAxes): Vector4 {
  const width = resolveAxisMiddle(size.x, borders.x, borders.z, middleSize, cutAxes.horizontal);
  const height = resolveAxisMiddle(size.y, borders.y, borders.w, middleSize, cutAxes.vertical);
  return { x: width, y: height, z: 0, w: 0 };
}

/**
 * Resolves the size of the trimmed image.
 * @param borders - The borders in layer units.
 * @param middle - The kept middle (x: width, y: height) in layer units.
 * @returns The trimmed size (x: width, y: height) in layer units.
 */
export function resolveTrimmedSize(borders: Vector4, middle: Vector4): Vector4 {
  const width = borders.x + middle.x + borders.z;
  const height = borders.y + middle.y + borders.w;
  return { x: width, y: height, z: 0, w: 0 };
}

/**
 * Resolves the lines cut out along one axis: everything between the end of the kept middle and the end border.
 * @param length - The layer length along the axis, in layer units.
 * @param startBorder - The start border in layer units.
 * @param endBorder - The end border in layer units.
 * @param middleSize - The kept middle in layer units.
 * @returns The cut range in layer units, or null when nothing is cut along the axis.
 */
function resolveCutRange(length: number, startBorder: number, endBorder: number, middleSize: number): WithNull<Slice9CutRange> {
  const start = startBorder + middleSize;
  const end = length - endBorder;
  return end > start ? { start, end } : null;
}

/**
 * Resolves the zones of the layer that trimming cuts out: a band of middle columns and a band of middle rows.
 * @param borders - The fitted borders in layer units.
 * @param size - The layer size (x: width, y: height) in layer units.
 * @param middle - The kept middle (x: width, y: height) in layer units.
 * @returns The cut columns and rows in layer units.
 */
export function resolveSlice9CutZones(borders: Vector4, size: Vector4, middle: Vector4): Slice9CutZones {
  const columns = resolveCutRange(size.x, borders.x, borders.z, middle.x);
  const rows = resolveCutRange(size.y, borders.y, borders.w, middle.y);
  return { columns, rows };
}

/**
 * Maps each line of the trimmed image to the source line it is copied from: the start border, then the first lines of the middle, then the end border.
 * @param sourceLength - The number of source lines.
 * @param startBorder - The start border in pixels.
 * @param endBorder - The end border in pixels.
 * @param middleSize - The kept middle in pixels.
 * @returns The source line of each trimmed line.
 */
export function mapTrimmedLines(sourceLength: number, startBorder: number, endBorder: number, middleSize: number): number[] {
  const startLines = Array.from({ length: startBorder }, (_value, index) => index);
  const middleLines = Array.from({ length: middleSize }, (_value, index) => Math.min(startBorder + index, sourceLength - endBorder - 1));
  const endLines = Array.from({ length: endBorder }, (_value, index) => sourceLength - endBorder + index);
  return [ ...startLines, ...middleLines, ...endLines ];
}

/**
 * Cuts the image down to its borders plus a small middle.
 * @param image - The rendered image.
 * @param borders - The borders in layer units.
 * @param middle - The kept middle (x: width, y: height) in layer units.
 * @param scale - The scale the image was rendered at.
 * @returns The trimmed image, at the same scale.
 */
export function trimSlice9Image(image: PixelImage, borders: Vector4, middle: Vector4, scale: number): PixelImage {
  const left = Math.round(borders.x * scale);
  const top = Math.round(borders.y * scale);
  const right = Math.round(borders.z * scale);
  const bottom = Math.round(borders.w * scale);
  const middleWidth = Math.round(middle.x * scale);
  const middleHeight = Math.round(middle.y * scale);
  const columns = mapTrimmedLines(image.width, left, right, middleWidth);
  const rows = mapTrimmedLines(image.height, top, bottom, middleHeight);
  const width = columns.length;
  const height = rows.length;
  const data = new Uint8ClampedArray(width * height * CHANNEL_COUNT);
  rows.forEach((sourceY, y) => {
    columns.forEach((sourceX, x) => {
      const sourceOffset = resolvePixelOffset(image, sourceX, sourceY);
      const targetOffset = (y * width + x) * CHANNEL_COUNT;
      data.set(image.data.subarray(sourceOffset, sourceOffset + CHANNEL_COUNT), targetOffset);
    });
  });
  return { width, height, data };
}
