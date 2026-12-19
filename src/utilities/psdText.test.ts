import { vector4 } from "utilities/math";
import { calculatePSDTextBoxSlack, convertPSDLeading, convertPSDText, convertPSDTracking, resolvePSDFontName, resolvePSDTextCharacters } from "utilities/psdText";
import { describe, expect, it } from "vitest";

const WHITE_FILL = { type: "SOLID", color: { r: 1, g: 1, b: 1 }, opacity: 0.5, visible: true } as SolidPaint;

function createSegment(overrides: Partial<PSDTextSegmentSource> = {}): PSDTextSegmentSource {
  return {
    start: 0,
    end: 5,
    fontFamily: "Open Sans",
    fontStyle: "Semi Bold",
    fontSize: 20,
    fills: [ WHITE_FILL ],
    letterSpacing: { unit: "PERCENT", value: 0 },
    lineHeight: { unit: "AUTO" },
    textDecoration: "NONE",
    textCase: "ORIGINAL",
    ...overrides,
  };
}

function createTextSource(overrides: Partial<PSDTextSource> = {}): PSDTextSource {
  return {
    characters: "Hello",
    segments: [ createSegment() ],
    horizontalAlignment: "LEFT",
    autoResize: "NONE",
    width: 100,
    height: 30,
    absoluteTransform: [ [ 1, 0, 200 ], [ 0, 1, 300 ] ],
    renderBoundsTopLeft: vector4(202, 305, 0, 0),
    ...overrides,
  };
}

describe("resolvePSDFontName", () => {
  it("joins family and style without spaces", () => {
    expect(resolvePSDFontName("Open Sans", "Semi Bold")).toBe("OpenSans-SemiBold");
  });
});

describe("convertPSDTracking", () => {
  it("converts percent and pixels to thousandths of an em", () => {
    expect(convertPSDTracking({ unit: "PERCENT", value: 5 }, 20)).toBe(50);
    expect(convertPSDTracking({ unit: "PIXELS", value: 2 }, 20)).toBe(100);
  });
});

describe("convertPSDLeading", () => {
  it("keeps automatic leading automatic", () => {
    expect(convertPSDLeading({ unit: "AUTO" }, 20)).toBeUndefined();
  });
  it("converts percent to pixels", () => {
    expect(convertPSDLeading({ unit: "PERCENT", value: 150 }, 20)).toBe(30);
  });
});

describe("resolvePSDTextCharacters", () => {
  it("applies lower and title case per segment", () => {
    const source = createTextSource({
      characters: "ABC def",
      segments: [ createSegment({ start: 0, end: 4, textCase: "LOWER" }), createSegment({ start: 4, end: 7, textCase: "TITLE" }) ],
    });
    expect(resolvePSDTextCharacters(source)).toBe("abc Def");
  });
});

describe("calculatePSDTextBoxSlack", () => {
  it("adds room only to text that grows in Figma", () => {
    expect(calculatePSDTextBoxSlack(createTextSource())).toEqual(vector4(0));
    expect(calculatePSDTextBoxSlack(createTextSource({ autoResize: "HEIGHT" }))).toEqual(vector4(0, 20, 0, 0));
    expect(calculatePSDTextBoxSlack(createTextSource({ autoResize: "WIDTH_AND_HEIGHT" }))).toEqual(vector4(20, 20, 0, 0));
  });
});

describe("convertPSDText", () => {
  it("places the box from the rendered image position", () => {
    const { text, fillOpacity } = convertPSDText(createTextSource(), vector4(50, 60, 0, 0));
    expect(text.transform).toEqual([ 1, 0, 0, 1, 48, 55 ]);
    expect(text.boxBounds).toEqual([ 0, 0, 100, 30 ]);
    expect(text.style).toMatchObject({ font: { name: "OpenSans-SemiBold" }, fontSize: 20, fillColor: { r: 255, g: 255, b: 255 } });
    expect(text.styleRuns).toBeUndefined();
    expect(fillOpacity).toBe(0.5);
  });
  it("widens centered auto-width text on both sides", () => {
    const source = createTextSource({ autoResize: "WIDTH_AND_HEIGHT", horizontalAlignment: "CENTER" });
    const { text } = convertPSDText(source, vector4(50, 60, 0, 0));
    expect(text.transform).toEqual([ 1, 0, 0, 1, 38, 55 ]);
    expect(text.boxBounds).toEqual([ 0, 0, 120, 50 ]);
    expect(text.paragraphStyle?.justification).toBe("center");
  });
  it("shifts rotated text along its own x-axis", () => {
    const source = createTextSource({ autoResize: "WIDTH_AND_HEIGHT", horizontalAlignment: "RIGHT", absoluteTransform: [ [ 0, -1, 200 ], [ 1, 0, 300 ] ] });
    const { text } = convertPSDText(source, vector4(50, 60, 0, 0));
    expect(text.transform).toEqual([ 0, 1, -1, 0, 48, 35 ]);
  });
  it("writes one style run per segment", () => {
    const source = createTextSource({ characters: "Hi yo", segments: [ createSegment({ end: 3 }), createSegment({ start: 3, end: 5, fontSize: 30 }) ] });
    const { text } = convertPSDText(source, vector4(0));
    expect(text.styleRuns?.map((run) => run.length)).toEqual([ 3, 2 ]);
    expect(text.styleRuns?.[1].style.fontSize).toBe(30);
  });
});
