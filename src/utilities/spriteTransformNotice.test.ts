import { collectTransformedSpriteNames, formatStraightenedSpritesMessage, formatTransformedSpritesWarning, resolveTransformedSpritesNoticeOptions } from "utilities/spriteTransformNotice";
import { describe, expect, it } from "vitest";

/**
 * Creates an exported sprite image.
 * @param name - Sprite name.
 * @param transformedOnAtlasPage - Whether it is flipped or rotated on the atlas page.
 * @returns Sprite image.
 */
function createImage(name: string, transformedOnAtlasPage?: boolean): SerializedSpriteData {
  return { name, format: "PNG", directory: "atlas", data: null, transformedOnAtlasPage };
}

describe("transformed sprite warning", () => {
  it("should collect unique names of flipped or rotated sprites across atlases", () => {
    const atlases: SerializedAtlasData[] = [
      { name: "ui", data: "", images: [ createImage("arrow", true), createImage("button"), createImage("arrow", true) ] },
      { name: "hud", data: "", images: [ createImage("star", true), createImage("bar", false) ] },
    ] as SerializedAtlasData[];
    expect(collectTransformedSpriteNames(atlases)).toEqual([ "arrow", "star" ]);
  });

  it("should leave the export message alone without such sprites", () => {
    expect(formatTransformedSpritesWarning("Atlases exported", [])).toBe("Atlases exported");
    expect(resolveTransformedSpritesNoticeOptions([])).toEqual({});
  });

  it("should name the sprites and point to Tidy Up Atlas", () => {
    const text = formatTransformedSpritesWarning("Atlases exported", [ "arrow", "star" ]);
    expect(text).toBe("Atlases exported. Flipped or rotated on the atlas page, unlike their instances: arrow, star. Tidy Up Atlas fixes this");
    expect(resolveTransformedSpritesNoticeOptions([ "arrow" ]).timeout).toBeGreaterThan(0);
  });

  it("should shorten a long list", () => {
    const text = formatTransformedSpritesWarning("Bundle exported", [ "a", "b", "c", "d", "e" ]);
    expect(text).toContain("a, b, c and 2 more");
  });
});

describe("straightened sprites message", () => {
  it("should leave the message alone when nothing was straightened", () => {
    expect(formatStraightenedSpritesMessage("Atlases tidied up", 0)).toBe("Atlases tidied up");
  });

  it("should count straightened sprites", () => {
    expect(formatStraightenedSpritesMessage("Atlases tidied up", 1)).toBe("Atlases tidied up; 1 flipped or rotated sprite straightened to match their instances");
    expect(formatStraightenedSpritesMessage("Sprites tidied up", 2)).toBe("Sprites tidied up; 2 flipped or rotated sprites straightened to match their instances");
  });
});
