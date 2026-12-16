/**
 * Pure image helpers that trim a layer to its smallest usable slice 9 image.
 * @packageDocumentation
 */

/**
 * Channels per RGBA pixel.
 */
const CHANNEL_COUNT = 4;

/**
 * Smallest kept middle size.
 */
const MINIMUM_MIDDLE_SIZE = 1;

/**
 * Reads the RGBA channels of one pixel.
 * @param image - Image.
 * @param x - Column.
 * @param y - Row.
 * @returns Offset of the pixel's first channel.
 */
function resolvePixelOffset(image: PixelImage, x: number, y: number): number {
  return (y * image.width + x) * CHANNEL_COUNT;
}

/**
 * Checks whether two pixels are identical in every channel.
 * @param image - Image.
 * @param firstOffset - Offset of the first pixel.
 * @param secondOffset - Offset of the second pixel.
 * @returns Whether the pixels are identical.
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
 * Checks whether a column repeats in the next one, pixel for pixel.
 * @param image - Image.
 * @param x - First column; it is compared with the next one.
 * @returns Whether the columns are identical.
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
 * Checks whether a row repeats in the next one, pixel for pixel.
 * @param image - Image.
 * @param y - First row; it is compared with the next one.
 * @returns Whether the rows are identical.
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
 * Collects runs of lines that repeat exactly.
 * @param lineCount - Number of lines.
 * @param isRepeatedNext - Tells whether a line equals the next.
 * @returns Runs, each from its first to its last line, in order.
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
 * Checks whether a run touches neither image edge.
 * @param run - Run.
 * @param lineCount - Number of lines.
 * @returns Whether the run is inside the image.
 */
function isInteriorRun(run: UniformLineRun, lineCount: number): boolean {
  return run.start > 0 && run.end < lineCount - 1;
}

/**
 * Picks the longer of two runs, keeping the earlier one on a tie.
 * @param best - Longest run so far.
 * @param run - Run to compare.
 * @returns Longer run.
 */
function pickLongerRun(best: WithNull<UniformLineRun>, run: UniformLineRun): UniformLineRun {
  const isLonger = !best || run.end - run.start > best.end - best.start;
  return isLonger || !best ? run : best;
}

/**
 * Finds the longest run of repeating lines away from the edges.
 * @param lineCount - Number of lines.
 * @param isRepeatedNext - Tells whether a line equals the next.
 * @returns Run, or null.
 */
export function findLongestInteriorRun(lineCount: number, isRepeatedNext: (index: number) => boolean): WithNull<UniformLineRun> {
  const runs = collectUniformRuns(lineCount, isRepeatedNext);
  const interiorRuns = runs.filter(run => isInteriorRun(run, lineCount));
  return interiorRuns.reduce<WithNull<UniformLineRun>>(pickLongerRun, null);
}

/**
 * Gets the borders along an axis from its run, or splits the axis in the middle.
 * @param run - Longest interior run, or null.
 * @param lineCount - Number of lines (pixels) along the axis.
 * @param scale - Scale the image was rendered at.
 * @returns Start and end border in layer units.
 */
function resolveAxisBorders(run: WithNull<UniformLineRun>, lineCount: number, scale: number): { start: number, end: number } {
  const length = Math.ceil(lineCount / scale);
  const half = Math.floor(length / 2);
  const start = run ? Math.ceil(run.start / scale) : half;
  const end = run ? Math.ceil((lineCount - 1 - run.end) / scale) : length - half;
  return { start, end };
}

/**
 * Detects slice 9 borders around the longest repeating interior rows and columns.
 * @param image - Rendered image.
 * @param scale - Render scale; borders are returned in layer units.
 * @returns Borders (x: left, y: top, z: right, w: bottom) in layer units.
 */
export function detectSlice9Borders(image: PixelImage, scale: number): Vector4 {
  const columnRun = findLongestInteriorRun(image.width, x => isColumnRepeatedNext(image, x));
  const rowRun = findLongestInteriorRun(image.height, y => isRowRepeatedNext(image, y));
  const horizontal = resolveAxisBorders(columnRun, image.width, scale);
  const vertical = resolveAxisBorders(rowRun, image.height, scale);
  return { x: horizontal.start, y: vertical.start, z: horizontal.end, w: vertical.end };
}

/**
 * Fits borders and the middle size into the layer in whole units.
 * @param borders - Requested borders in layer units.
 * @param size - Layer size (x: width, y: height) in layer units.
 * @param middleSize - Requested middle size in layer units.
 * @returns Fitted borders and middle size.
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
 * Gets the kept middle along an axis.
 * @param length - Layer length along the axis, in layer units.
 * @param startBorder - Start border in layer units.
 * @param endBorder - End border in layer units.
 * @param middleSize - Fitted middle size in layer units.
 * @param isCut - Whether the axis is cut.
 * @returns Kept middle in layer units.
 */
function resolveAxisMiddle(length: number, startBorder: number, endBorder: number, middleSize: number, isCut: boolean): number {
  const fullMiddle = Math.max(middleSize, length - startBorder - endBorder);
  return isCut ? middleSize : fullMiddle;
}

/**
 * Gets the kept middle along both axes.
 * @param borders - Fitted borders in layer units.
 * @param size - Layer size.
 * @param middleSize - Fitted middle size in layer units.
 * @param cutAxes - Axes to cut.
 * @returns Middle width and height in layer units.
 */
export function resolveSlice9Middle(borders: Vector4, size: Vector4, middleSize: number, cutAxes: Slice9CutAxes): Vector4 {
  const width = resolveAxisMiddle(size.x, borders.x, borders.z, middleSize, cutAxes.horizontal);
  const height = resolveAxisMiddle(size.y, borders.y, borders.w, middleSize, cutAxes.vertical);
  return { x: width, y: height, z: 0, w: 0 };
}

/**
 * Resolves the size of the trimmed image.
 * @param borders - Borders in layer units.
 * @param middle - Kept middle (x: width, y: height) in layer units.
 * @returns Trimmed size (x: width, y: height) in layer units.
 */
export function resolveTrimmedSize(borders: Vector4, middle: Vector4): Vector4 {
  const width = borders.x + middle.x + borders.z;
  const height = borders.y + middle.y + borders.w;
  return { x: width, y: height, z: 0, w: 0 };
}

/**
 * Gets the lines cut out along an axis.
 * @param length - Layer length along the axis, in layer units.
 * @param startBorder - Start border in layer units.
 * @param endBorder - End border in layer units.
 * @param middleSize - Kept middle in layer units.
 * @returns Cut range in layer units, or null when nothing is cut along the axis.
 */
function resolveCutRange(length: number, startBorder: number, endBorder: number, middleSize: number): WithNull<Slice9CutRange> {
  const start = startBorder + middleSize;
  const end = length - endBorder;
  return end > start ? { start, end } : null;
}

/**
 * Gets the columns and rows a trim cuts out.
 * @param borders - Fitted borders in layer units.
 * @param size - Layer size (x: width, y: height) in layer units.
 * @param middle - Kept middle (x: width, y: height) in layer units.
 * @returns Cut columns and rows in layer units.
 */
export function resolveSlice9CutZones(borders: Vector4, size: Vector4, middle: Vector4): Slice9CutZones {
  const columns = resolveCutRange(size.x, borders.x, borders.z, middle.x);
  const rows = resolveCutRange(size.y, borders.y, borders.w, middle.y);
  return { columns, rows };
}

/**
 * Maps each trimmed line to its source line.
 * @param sourceLength - Number of source lines.
 * @param startBorder - Start border in pixels.
 * @param endBorder - End border in pixels.
 * @param middleSize - Kept middle in pixels.
 * @returns Source line of each trimmed line.
 */
export function mapTrimmedLines(sourceLength: number, startBorder: number, endBorder: number, middleSize: number): number[] {
  const startLines = Array.from({ length: startBorder }, (_value, index) => index);
  const middleLines = Array.from({ length: middleSize }, (_value, index) => Math.min(startBorder + index, sourceLength - endBorder - 1));
  const endLines = Array.from({ length: endBorder }, (_value, index) => sourceLength - endBorder + index);
  return [ ...startLines, ...middleLines, ...endLines ];
}

/**
 * Cuts the image down to its borders plus a small middle.
 * @param image - Rendered image.
 * @param borders - Borders in layer units.
 * @param middle - Kept middle (x: width, y: height) in layer units.
 * @param scale - Scale the image was rendered at.
 * @returns Trimmed image, at the same scale.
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
