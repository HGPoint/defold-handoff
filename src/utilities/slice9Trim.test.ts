import { collectUniformRuns, detectSlice9Borders, findLongestInteriorRun, fitSlice9Trim, mapTrimmedLines, resolveSlice9CutZones, resolveSlice9Middle, resolveTrimmedSize, trimSlice9Image } from "utilities/slice9Trim";
import { describe, expect, it } from "vitest";

const BORDER = [ 200, 0, 0, 255 ];
const FILL = [ 0, 0, 255, 255 ];

/**
 * Creates a framed image: a border of the given thickness around a flat fill.
 */
function createFramedImage(width: number, height: number, thickness: number): PixelImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isBorder = x < thickness || y < thickness || x >= width - thickness || y >= height - thickness;
      data.set(isBorder ? BORDER : FILL, (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

function readPixel(image: PixelImage, x: number, y: number): number[] {
  const offset = (y * image.width + x) * 4;
  return [ ...image.data.subarray(offset, offset + 4) ];
}

describe("findLongestInteriorRun", () => {
  it("should find the longest run of repeating lines", () => {
    const repeated = [ false, true, true, true, false, true ];
    expect(findLongestInteriorRun(7, index => repeated[index])).toEqual({ start: 1, end: 4 });
  });

  it("should collect every run, including those at the edges", () => {
    const repeated = [ true, true, false, true, false, true ];
    expect(collectUniformRuns(7, index => repeated[index])).toEqual([ { start: 0, end: 2 }, { start: 3, end: 4 }, { start: 5, end: 6 } ]);
  });

  it("should skip runs touching the edge even when they are longer", () => {
    const repeated = [ true, true, true, false, true, false ];
    expect(findLongestInteriorRun(7, index => repeated[index])).toEqual({ start: 4, end: 5 });
  });

  it("should find nothing when every run touches the edge", () => {
    const repeated = [ true, true, true, true, true, true ];
    expect(findLongestInteriorRun(7, index => repeated[index])).toBeNull();
  });
});

describe("detectSlice9Borders", () => {
  it("should detect the frame around a flat middle", () => {
    const image = createFramedImage(40, 20, 6);
    expect(detectSlice9Borders(image, 1)).toEqual({ x: 6, y: 6, z: 6, w: 6 });
  });

  it("should return borders in layer units for a 2x render", () => {
    const image = createFramedImage(80, 40, 12);
    expect(detectSlice9Borders(image, 2)).toEqual({ x: 6, y: 6, z: 6, w: 6 });
  });

  it("should leave nothing to cut on a flat image", () => {
    const image = createFramedImage(40, 20, 0);
    const borders = detectSlice9Borders(image, 1);
    const size = { x: 40, y: 20, z: 0, w: 0 };
    const fitted = fitSlice9Trim(borders, size, 2);
    const middle = resolveSlice9Middle(fitted.borders, size, fitted.middleSize, { horizontal: true, vertical: true });
    expect(resolveSlice9CutZones(fitted.borders, size, middle)).toEqual({ columns: null, rows: null });
  });

  it("should not treat nearly identical lines as repeating", () => {
    const image = createFramedImage(40, 20, 6);
    image.data.set([ 0, 0, 254, 255 ], (10 * 40 + 20) * 4);
    const borders = detectSlice9Borders(image, 1);
    expect(borders.x + borders.z).toBeGreaterThan(12);
  });
});

describe("fitSlice9Trim", () => {
  it("should keep room for the middle", () => {
    const fitted = fitSlice9Trim({ x: 10, y: 4, z: 10, w: 4 }, { x: 20, y: 10, z: 0, w: 0 }, 2);
    expect(fitted.borders.x + fitted.middleSize + fitted.borders.z).toBeLessThanOrEqual(20);
    expect(fitted.borders.y + fitted.middleSize + fitted.borders.w).toBeLessThanOrEqual(10);
  });

  it("should round and clamp", () => {
    expect(fitSlice9Trim({ x: -2, y: 3.4, z: 2.6, w: 0 }, { x: 50, y: 50, z: 0, w: 0 }, 0)).toEqual({ borders: { x: 0, y: 3, z: 3, w: 0 }, middleSize: 1 });
  });
});

describe("trimming", () => {
  it("should map lines to start border, middle and end border", () => {
    expect(mapTrimmedLines(10, 2, 3, 2)).toEqual([ 0, 1, 2, 3, 7, 8, 9 ]);
  });

  it("should resolve the trimmed size", () => {
    expect(resolveTrimmedSize({ x: 6, y: 4, z: 6, w: 4 }, { x: 2, y: 2, z: 0, w: 0 })).toEqual({ x: 14, y: 10, z: 0, w: 0 });
  });

  it("should keep the frame and shrink the middle", () => {
    const image = createFramedImage(80, 40, 12);
    const trimmed = trimSlice9Image(image, { x: 6, y: 6, z: 6, w: 6 }, { x: 2, y: 2, z: 0, w: 0 }, 2);
    expect(trimmed.width).toBe(28);
    expect(trimmed.height).toBe(28);
    expect(readPixel(trimmed, 0, 0)).toEqual(BORDER);
    expect(readPixel(trimmed, 13, 13)).toEqual(FILL);
    expect(readPixel(trimmed, 27, 27)).toEqual(BORDER);
    expect(readPixel(trimmed, 12, 0)).toEqual(BORDER);
  });
});

describe("resolveSlice9CutZones", () => {
  it("should cut the lines between the kept middle and the end border", () => {
    const zones = resolveSlice9CutZones({ x: 10, y: 4, z: 6, w: 8 }, { x: 50, y: 30, z: 0, w: 0 }, { x: 2, y: 2, z: 0, w: 0 });
    expect(zones).toEqual({ columns: { start: 12, end: 44 }, rows: { start: 6, end: 22 } });
  });

  it("should cut nothing along an axis that is already as small as the trim", () => {
    const zones = resolveSlice9CutZones({ x: 10, y: 4, z: 10, w: 4 }, { x: 22, y: 40, z: 0, w: 0 }, { x: 2, y: 2, z: 0, w: 0 });
    expect(zones).toEqual({ columns: null, rows: { start: 6, end: 36 } });
  });
});

describe("resolveSlice9Middle", () => {
  it("should keep the fitted middle on cut axes", () => {
    const middle = resolveSlice9Middle({ x: 10, y: 4, z: 6, w: 8 }, { x: 50, y: 30, z: 0, w: 0 }, 2, { horizontal: true, vertical: true });
    expect(middle).toEqual({ x: 2, y: 2, z: 0, w: 0 });
  });

  it("should keep everything between the borders on an axis that is not cut", () => {
    const middle = resolveSlice9Middle({ x: 10, y: 4, z: 6, w: 8 }, { x: 50, y: 30, z: 0, w: 0 }, 2, { horizontal: false, vertical: true });
    expect(middle).toEqual({ x: 34, y: 2, z: 0, w: 0 });
  });

  it("should leave the image whole when only the uncut axis is trimmed", () => {
    const image = createFramedImage(80, 40, 12);
    const middle = resolveSlice9Middle({ x: 6, y: 6, z: 6, w: 6 }, { x: 40, y: 20, z: 0, w: 0 }, 2, { horizontal: false, vertical: true });
    const trimmed = trimSlice9Image(image, { x: 6, y: 6, z: 6, w: 6 }, middle, 2);
    expect(trimmed.width).toBe(80);
    expect(trimmed.height).toBe(28);
  });
});
