import { readPsd, writePsd } from "ag-psd";
import type { Layer } from "ag-psd";
import { calculatePSDPadding, padPSDLayerBlocks, planPSDLayerBlocksPadding } from "utilities/psdPadding";
import { describe, expect, it } from "vitest";

const STROKE = { stroke: [ { enabled: true, present: true, showInDialog: true, fillType: "color" as const, position: "outside" as const, size: { units: "Pixels" as const, value: 2 }, color: { r: 50, g: 0, b: 0 }, opacity: 0.3, blendMode: "normal" as const } ] };

function createPixels(width: number, height: number) {
  const data = new Uint8ClampedArray(width * height * 4).fill(200);
  return { width, height, data };
}

function writeTestPSD(children: Layer[]): Uint8Array {
  const buffer = writePsd({ width: 100, height: 60, children });
  return new Uint8Array(buffer);
}

function findBlockLengths(bytes: Uint8Array, blockKey: string): number[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lengths: number[] = [];
  for (let offset = 0; offset + 12 <= bytes.length; offset++) {
    const key = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3], bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    if (key === `8BIM${blockKey}`) {
      lengths.push(view.getUint32(offset + 8));
    }
  }
  return lengths;
}

describe("calculatePSDPadding", () => {
  it("counts the bytes up to the next multiple", () => {
    expect(calculatePSDPadding(402, 4)).toBe(2);
    expect(calculatePSDPadding(404, 4)).toBe(0);
  });
});

describe("padPSDLayerBlocks", () => {
  it("pads text blocks to 4 bytes", () => {
    const text = { text: "Be the first", transform: [ 1, 0, 0, 1, 0, 0 ], style: { font: { name: "ArialMT" }, fontSize: 40 } };
    const written = writeTestPSD([ { name: "label", left: 0, top: 0, imageData: createPixels(10, 10), text } ]);
    const padded = padPSDLayerBlocks(written);
    const psd = readPsd(padded, { skipCompositeImageData: true, skipThumbnail: true });
    expect(findBlockLengths(padded, "TySh").every((length) => length % 4 === 0)).toBe(true);
    expect(psd.children?.[0].text?.text).toBe("Be the first");
  });

  it("pads layer effects blocks to 4 bytes", () => {
    const written = writeTestPSD([ { name: "first", left: 0, top: 0, imageData: createPixels(10, 10), effects: STROKE } ]);
    expect(findBlockLengths(written, "lfx2").some((length) => length % 4 !== 0)).toBe(true);
    const padded = padPSDLayerBlocks(written);
    expect(findBlockLengths(padded, "lfx2").every((length) => length % 4 === 0)).toBe(true);
  });

  it("keeps every layer and effect readable", () => {
    const written = writeTestPSD([
      { name: "first", left: 0, top: 0, imageData: createPixels(10, 10), effects: STROKE },
      { name: "second", left: 20, top: 10, imageData: createPixels(8, 6), effects: STROKE },
      { name: "plain", left: 40, top: 20, imageData: createPixels(5, 5) },
    ]);
    const padded = padPSDLayerBlocks(written);
    const psd = readPsd(padded, { skipCompositeImageData: true, skipThumbnail: true });
    const children = psd.children ?? [];
    expect(children.map((layer) => layer.name)).toEqual([ "first", "second", "plain" ]);
    expect(children.map((layer) => layer.left)).toEqual([ 0, 20, 40 ]);
    expect(children[1].effects?.stroke?.[0].size?.value).toBe(2);
    expect([ children[2].right, children[2].bottom ]).toEqual([ 45, 25 ]);
  });

  it("leaves files without effects untouched", () => {
    const written = writeTestPSD([ { name: "plain", left: 0, top: 0, imageData: createPixels(10, 10) } ]);
    expect(planPSDLayerBlocksPadding(written).insertions).toEqual([]);
    expect(padPSDLayerBlocks(written)).toBe(written);
  });
});
