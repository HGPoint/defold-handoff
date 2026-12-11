import { convertLayerNameToSpriteName, createGraphicKey, formatAtlasExtractionMessage, groupByKey, hasNonPlainVisuals, hashBytes, resolveGeneratedAtlasName, resolveMovedInstanceName, resolvePulledAtlasName, resolveUniqueNames } from "utilities/atlasExtractionPlan";
import { describe, expect, it } from "vitest";

const SOLID: Paint = { type: "SOLID", color: { r: 1, g: 0, b: 0 } };
const IMAGE: Paint = { type: "IMAGE", scaleMode: "FILL", imageHash: "hash" };
const SHADOW: Effect = { type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 2 }, radius: 4, visible: true, blendMode: "NORMAL" };

function visuals(overrides: Partial<Parameters<typeof hasNonPlainVisuals>[0]> = {}) {
  return { fills: [ SOLID ], strokes: [], strokeWeight: 0, effects: [], ...overrides };
}

describe("hashBytes", () => {
  it("should be stable and sensitive to content", () => {
    const first = hashBytes(new Uint8Array([ 1, 2, 3 ]));
    expect(first).toBe(hashBytes(new Uint8Array([ 1, 2, 3 ])));
    expect(first).not.toBe(hashBytes(new Uint8Array([ 3, 2, 1 ])));
    expect(first).toHaveLength(8);
  });
});

describe("groupByKey", () => {
  it("should group identical graphics in first-seen order", () => {
    const items = [ "a1", "b1", "a2", "c1", "b2" ];
    expect(groupByKey(items, item => item[0])).toEqual([ [ "a1", "a2" ], [ "b1", "b2" ], [ "c1" ] ]);
  });

  it("should tell graphics of different sizes apart", () => {
    expect(createGraphicKey(10, 20, "ff")).not.toBe(createGraphicKey(20, 10, "ff"));
  });
});

describe("sprite names", () => {
  it("should turn layer names into sprite names", () => {
    expect(convertLayerNameToSpriteName("Close Icon")).toBe("Close_Icon");
    expect(convertLayerNameToSpriteName("a=b, c")).toBe("ab_c");
    expect(convertLayerNameToSpriteName(" , ")).toBe("sprite");
  });

  it("should make repeated and taken names unique", () => {
    expect(resolveUniqueNames([ "icon", "icon", "bg" ], [ "bg" ])).toEqual([ "icon", "icon_1", "bg_1" ]);
  });

  it("should name the atlas after a single GUI component", () => {
    expect(resolvePulledAtlasName([ "Main Menu" ])).toBe("Main_Menu");
    expect(resolvePulledAtlasName([ "a", "b" ])).toBe("atlas");
  });
});

describe("hasNonPlainVisuals", () => {
  it("should keep plain solid layers as boxes", () => {
    expect(hasNonPlainVisuals(visuals())).toBe(false);
    expect(hasNonPlainVisuals(visuals({ fills: [] }))).toBe(false);
  });

  it("should detect images, gradients, strokes and effects", () => {
    expect(hasNonPlainVisuals(visuals({ fills: [ IMAGE ] }))).toBe(true);
    expect(hasNonPlainVisuals(visuals({ strokes: [ SOLID ], strokeWeight: 1 }))).toBe(true);
    expect(hasNonPlainVisuals(visuals({ effects: [ SHADOW ] }))).toBe(true);
  });

  it("should treat rounded corners on a visible fill as a graphic", () => {
    expect(hasNonPlainVisuals(visuals({ cornerRadius: 8 }))).toBe(true);
    expect(hasNonPlainVisuals(visuals({ cornerRadius: Symbol("mixed") }))).toBe(true);
    expect(hasNonPlainVisuals(visuals({ fills: [], cornerRadius: 8 }))).toBe(false);
    expect(hasNonPlainVisuals(visuals({ cornerRadius: 0 }))).toBe(false);
  });

  it("should ignore hidden paints, zero-weight strokes and hidden effects", () => {
    expect(hasNonPlainVisuals(visuals({ fills: [ { ...IMAGE, visible: false } ] }))).toBe(false);
    expect(hasNonPlainVisuals(visuals({ strokes: [ SOLID ], strokeWeight: 0 }))).toBe(false);
    expect(hasNonPlainVisuals(visuals({ effects: [ { ...SHADOW, visible: false } ] }))).toBe(false);
  });
});

describe("formatAtlasExtractionMessage", () => {
  const counts = { spriteCount: 3, replacedCount: 5, movedSpriteCount: 0, movedInstanceCount: 0, skippedInstanceCount: 0, skippedMaskedCount: 0, failedCount: 0 };

  it("should summarize the pull-out", () => {
    expect(formatAtlasExtractionMessage(counts)).toBe("Atlas pulled out: 3 sprite(s), 5 graphic(s) replaced");
  });

  it("should mention sprites moved from other atlases", () => {
    expect(formatAtlasExtractionMessage({ ...counts, spriteCount: 5, movedSpriteCount: 2, movedInstanceCount: 4 })).toBe("Atlas pulled out: 5 sprite(s), 5 graphic(s) replaced, 2 sprite(s) moved from other atlases (4 instance(s))");
  });

  it("should mention skipped layers", () => {
    expect(formatAtlasExtractionMessage({ ...counts, skippedInstanceCount: 2 })).toBe("Atlas pulled out: 3 sprite(s), 5 graphic(s) replaced. 2 component instance(s) skipped");
  });

  it("should say when nothing was found", () => {
    expect(formatAtlasExtractionMessage({ ...counts, spriteCount: 0, replacedCount: 0 })).toBe("No graphics or sprites to pull out");
  });
});

describe("resolveMovedInstanceName", () => {
  it("should follow the sprite name when the instance was named after the old sprite", () => {
    expect(resolveMovedInstanceName("icon", "icon", "icon_1", "#")).toBe("icon_1");
    expect(resolveMovedInstanceName("#icon", "icon", "icon_1", "#")).toBe("#icon_1");
  });

  it("should keep names given by hand", () => {
    expect(resolveMovedInstanceName("close_button", "icon", "icon_1", "#")).toBe("close_button");
    expect(resolveMovedInstanceName("icon", "icon", "icon_1", "")).toBe("icon_1");
  });
});

describe("resolveGeneratedAtlasName", () => {
  it("should keep the generated atlas apart from document atlases", () => {
    expect(resolveGeneratedAtlasName([ "Main Menu" ])).toBe("Main_Menu_generated");
    expect(resolveGeneratedAtlasName([ "a", "b" ])).toBe("atlas_generated");
  });
});
