import { vector4 } from "utilities/math";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { calculateTextScale, capitalizeText, encodeText, escapeDefoldString, resolveTextForm } from "utilities/text";
import { describe, expect, it } from "vitest";

describe("text", () => {
  it("should calculate the correct text scale based on the font size", () => {
    PROJECT_CONFIG.fontSize = 16;
    const fontSize = 32;
    const expectedScale = vector4(2, 2, 2, 1);
    const result = calculateTextScale(fontSize);
    expect(result).toEqual(expectedScale);
  });

  it("should return a scale of 1 when font size is equal to the default font size", () => {
    PROJECT_CONFIG.fontSize = 16;
    const fontSize = 16;
    const expectedScale = vector4(1, 1, 1, 1);
    const result = calculateTextScale(fontSize);
    expect(result).toEqual(expectedScale);
  });

  it("should return a smaller scale when font size is less than the default font size", () => {
    PROJECT_CONFIG.fontSize = 16;
    const fontSize = 8;
    const expectedScale = vector4(0.5, 0.5, 0.5, 1);
    const result = calculateTextScale(fontSize);
    expect(result).toEqual(expectedScale);
  });
});

describe("escapeDefoldString", () => {
  it("escapes quotes and backslashes", () => {
    expect(escapeDefoldString('Press "Start"')).toBe('Press \\"Start\\"');
    expect(escapeDefoldString("C:\\path")).toBe("C:\\\\path");
  });

  it("keeps other text as is", () => {
    expect(escapeDefoldString("Привет, it's 5%")).toBe("Привет, it's 5%");
  });
});

describe("encodeText", () => {
  it("keeps single-line text", () => {
    expect(encodeText("Play")).toBe("Play");
  });

  it("joins lines with an escaped line break between adjacent literals", () => {
    expect(encodeText("Line one\nLine two")).toBe("Line one\\n\"\n\"Line two");
  });

  it("escapes every line", () => {
    expect(encodeText('Say "hi"\nto \\o/')).toBe('Say \\"hi\\"\\n"\n"to \\\\o/');
  });
});

describe("capitalizeText", () => {
  it("capitalizes every word and keeps spaces and line breaks", () => {
    expect(capitalizeText("first  line\nsecond line")).toBe("First  Line\nSecond Line");
  });
});

describe("resolveTextForm", () => {
  it("changes the case of the text only, before it is encoded", () => {
    const upperText = resolveTextForm("one\ntwo", "UPPER");
    expect(encodeText(upperText)).toBe("ONE\\n\"\n\"TWO");
  });
});

