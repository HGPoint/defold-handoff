import { detectSlice9Borders, findLongestUniformRun, fitSlice9Trim, mapTrimmedLines, resolveTrimmedSize, trimSlice9Image } from "utilities/slice9Trim";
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

describe("findLongestUniformRun", () => {
  it("should find the longest run of similar lines", () => {
    const similar = [ false, true, true, true, false, true ];
    expect(findLongestUniformRun(7, index => similar[index])).toEqual({ start: 1, end: 4 });
  });
});

describe("detectSlice9Borders", () => {
  it("should detect the frame around a flat middle", () => {
    const image = createFramedImage(40, 20, 6);
    expect(detectSlice9Borders(image, 0, 1)).toEqual({ x: 6, y: 6, z: 6, w: 6 });
  });

  it("should return borders in layer units for a 2x render", () => {
    const image = createFramedImage(80, 40, 12);
    expect(detectSlice9Borders(image, 0, 2)).toEqual({ x: 6, y: 6, z: 6, w: 6 });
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
    expect(resolveTrimmedSize({ x: 6, y: 4, z: 6, w: 4 }, 2)).toEqual({ x: 14, y: 10, z: 0, w: 0 });
  });

  it("should keep the frame and shrink the middle", () => {
    const image = createFramedImage(80, 40, 12);
    const trimmed = trimSlice9Image(image, { x: 6, y: 6, z: 6, w: 6 }, 2, 2);
    expect(trimmed.width).toBe(28);
    expect(trimmed.height).toBe(28);
    expect(readPixel(trimmed, 0, 0)).toEqual(BORDER);
    expect(readPixel(trimmed, 13, 13)).toEqual(FILL);
    expect(readPixel(trimmed, 27, 27)).toEqual(BORDER);
    expect(readPixel(trimmed, 12, 0)).toEqual(BORDER);
  });
});
