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
 * Determines whether two pixels differ by no more than the tolerance in any channel.
 * @param image - The image.
 * @param firstOffset - The offset of the first pixel.
 * @param secondOffset - The offset of the second pixel.
 * @param tolerance - The largest allowed difference per channel (0–255).
 * @returns True if the pixels are similar, otherwise false.
 */
function arePixelsSimilar(image: PixelImage, firstOffset: number, secondOffset: number, tolerance: number): boolean {
  let similar = true;
  let channel = 0;
  while (similar && channel < CHANNEL_COUNT) {
    const difference = Math.abs(image.data[firstOffset + channel] - image.data[secondOffset + channel]);
    similar = difference <= tolerance;
    channel += 1;
  }
  return similar;
}

/**
 * Determines whether two neighbouring columns look the same.
 * @param image - The image.
 * @param x - The first column; it is compared with the next one.
 * @param tolerance - The largest allowed difference per channel.
 * @returns True if the columns are similar, otherwise false.
 */
function isColumnSimilarToNext(image: PixelImage, x: number, tolerance: number): boolean {
  let similar = true;
  let y = 0;
  while (similar && y < image.height) {
    const offset = resolvePixelOffset(image, x, y);
    const nextOffset = resolvePixelOffset(image, x + 1, y);
    similar = arePixelsSimilar(image, offset, nextOffset, tolerance);
    y += 1;
  }
  return similar;
}

/**
 * Determines whether two neighbouring rows look the same.
 * @param image - The image.
 * @param y - The first row; it is compared with the next one.
 * @param tolerance - The largest allowed difference per channel.
 * @returns True if the rows are similar, otherwise false.
 */
function isRowSimilarToNext(image: PixelImage, y: number, tolerance: number): boolean {
  let similar = true;
  let x = 0;
  while (similar && x < image.width) {
    const offset = resolvePixelOffset(image, x, y);
    const nextOffset = resolvePixelOffset(image, x, y + 1);
    similar = arePixelsSimilar(image, offset, nextOffset, tolerance);
    x += 1;
  }
  return similar;
}

/**
 * Finds the longest run of lines (columns or rows) that all look the same.
 * @param lineCount - The number of lines.
 * @param isSimilarToNext - Tells whether a line looks like the next one.
 * @returns The first and last line of the longest run.
 */
export function findLongestUniformRun(lineCount: number, isSimilarToNext: (index: number) => boolean): { start: number, end: number } {
  let best = { start: 0, end: 0 };
  let runStart = 0;
  for (let index = 0; index < lineCount - 1; index++) {
    if (!isSimilarToNext(index)) {
      runStart = index + 1;
    } else if (index + 1 - runStart > best.end - best.start) {
      best = { start: runStart, end: index + 1 };
    }
  }
  return best;
}

/**
 * Detects the Slice 9 borders: everything outside the longest run of identical columns and rows.
 * @param image - The rendered image.
 * @param tolerance - The largest allowed difference per channel (0–255) for lines to count as identical.
 * @param scale - The scale the image was rendered at; the borders are returned in layer units.
 * @returns The borders (x: left, y: top, z: right, w: bottom) in layer units.
 */
export function detectSlice9Borders(image: PixelImage, tolerance: number, scale: number): Vector4 {
  const columns = findLongestUniformRun(image.width, x => isColumnSimilarToNext(image, x, tolerance));
  const rows = findLongestUniformRun(image.height, y => isRowSimilarToNext(image, y, tolerance));
  const left = Math.ceil(columns.start / scale);
  const right = Math.ceil((image.width - 1 - columns.end) / scale);
  const top = Math.ceil(rows.start / scale);
  const bottom = Math.ceil((image.height - 1 - rows.end) / scale);
  return { x: left, y: top, z: right, w: bottom };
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
 * Resolves the size of the trimmed image.
 * @param borders - The borders in layer units.
 * @param middleSize - The middle size in layer units.
 * @returns The trimmed size (x: width, y: height) in layer units.
 */
export function resolveTrimmedSize(borders: Vector4, middleSize: number): Vector4 {
  const width = borders.x + middleSize + borders.z;
  const height = borders.y + middleSize + borders.w;
  return { x: width, y: height, z: 0, w: 0 };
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
 * @param middleSize - The kept middle in layer units.
 * @param scale - The scale the image was rendered at.
 * @returns The trimmed image, at the same scale.
 */
export function trimSlice9Image(image: PixelImage, borders: Vector4, middleSize: number, scale: number): PixelImage {
  const left = Math.round(borders.x * scale);
  const top = Math.round(borders.y * scale);
  const right = Math.round(borders.z * scale);
  const bottom = Math.round(borders.w * scale);
  const middle = Math.round(middleSize * scale);
  const columns = mapTrimmedLines(image.width, left, right, middle);
  const rows = mapTrimmedLines(image.height, top, bottom, middle);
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
