import { calculatePSDShadowAngle, convertPSDEffectColor, convertPSDShadow, isPSDRenderChanged, planPSDLayerStyle } from "utilities/psdLayerStyle";
import { describe, expect, it } from "vitest";

const IDENTITY: PSDLinearTransform = [ 1, 0, 0, 1 ];

function createDropShadow(overrides: Partial<DropShadowEffect> = {}): DropShadowEffect {
  return {
    type: "DROP_SHADOW",
    color: { r: 0, g: 0, b: 0, a: 0.5 },
    offset: { x: 0, y: 4 },
    radius: 8,
    spread: 0,
    visible: true,
    blendMode: "NORMAL",
    showShadowBehindNode: false,
    ...overrides,
  } as DropShadowEffect;
}

function createSource(overrides: Partial<PSDLayerStyleSource> = {}): PSDLayerStyleSource {
  return {
    effects: [],
    strokes: [],
    strokeWeight: 1,
    strokeAlign: "OUTSIDE",
    hasDashes: false,
    isText: false,
    linearTransform: IDENTITY,
    ...overrides,
  };
}

const SOLID_STROKE = { type: "SOLID", color: { r: 1, g: 0, b: 0 }, opacity: 1, visible: true, blendMode: "NORMAL" } as SolidPaint;
const LAYER_BLUR = { type: "LAYER_BLUR", radius: 4, visible: true } as unknown as Effect;

describe("calculatePSDShadowAngle", () => {
  it("lights from above for a shadow below", () => {
    expect(calculatePSDShadowAngle(0, 4)).toBe(90);
  });
  it("matches Photoshop's default 120 degrees for a shadow down-right", () => {
    expect(calculatePSDShadowAngle(2, 2 * Math.sqrt(3))).toBe(120);
  });
});

describe("convertPSDEffectColor", () => {
  it("scales channels to 0-255 and keeps alpha as opacity", () => {
    expect(convertPSDEffectColor({ r: 1, g: 0.5, b: 0, a: 0.25 }, 1)).toEqual({ color: { r: 255, g: 128, b: 0 }, opacity: 0.25 });
  });
});

describe("convertPSDShadow", () => {
  it("converts offset, blur and spread", () => {
    const shadow = convertPSDShadow(createDropShadow({ radius: 6, spread: 2 }), IDENTITY);
    expect(shadow.angle).toBe(90);
    expect(shadow.distance.value).toBe(4);
    expect(shadow.size.value).toBe(8);
    expect(shadow.choke.value).toBe(25);
    expect(shadow.layerConceals).toBe(true);
  });
  it("turns the offset with the layer", () => {
    const rotated: PSDLinearTransform = [ 0, 1, -1, 0 ];
    const shadow = convertPSDShadow(createDropShadow({ offset: { x: 4, y: 0 } }), rotated);
    expect(shadow.angle).toBe(90);
  });
  it("scales sizes with the layer", () => {
    const doubled: PSDLinearTransform = [ 2, 0, 0, 2 ];
    const shadow = convertPSDShadow(createDropShadow(), doubled);
    expect(shadow.distance.value).toBe(8);
    expect(shadow.size.value).toBe(16);
  });
});

describe("planPSDLayerStyle", () => {
  it("converts shadows and keeps other effects in the image", () => {
    const source = createSource({ effects: [ createDropShadow(), LAYER_BLUR ] });
    const plan = planPSDLayerStyle(source, false);
    expect(plan.effects?.dropShadow).toHaveLength(1);
    expect(plan.keptEffects).toEqual([ LAYER_BLUR ]);
    expect(plan.droppedCount).toBe(0);
    expect(isPSDRenderChanged(plan, source)).toBe(true);
  });
  it("keeps box strokes in the image", () => {
    const source = createSource({ strokes: [ SOLID_STROKE ] });
    const plan = planPSDLayerStyle(source, false);
    expect(plan.effects).toBeUndefined();
    expect(plan.keepStrokes).toBe(true);
    expect(isPSDRenderChanged(plan, source)).toBe(false);
  });
  it("converts a solid text stroke", () => {
    const source = createSource({ strokes: [ SOLID_STROKE ], strokeWeight: 2, isText: true });
    const plan = planPSDLayerStyle(source, true);
    expect(plan.effects?.stroke?.[0]).toMatchObject({ position: "outside", size: { value: 2 }, color: { r: 255, g: 0, b: 0 } });
    expect(plan.keepStrokes).toBe(false);
  });
  it("rounds stroke sizes to whole pixels", () => {
    const thin = planPSDLayerStyle(createSource({ strokes: [ SOLID_STROKE ], strokeWeight: 1.6, isText: true }), true);
    const hairline = planPSDLayerStyle(createSource({ strokes: [ SOLID_STROKE ], strokeWeight: 0.3, isText: true }), true);
    expect(thin.effects?.stroke?.[0].size?.value).toBe(2);
    expect(hairline.effects?.stroke?.[0].size?.value).toBe(1);
  });

  it("drops what live text cannot carry", () => {
    const source = createSource({ effects: [ LAYER_BLUR ], strokes: [ SOLID_STROKE ], hasDashes: true, isText: true });
    const plan = planPSDLayerStyle(source, true);
    expect(plan.keptEffects).toEqual([]);
    expect(plan.keepStrokes).toBe(false);
    expect(plan.droppedCount).toBe(2);
  });
  it("ignores hidden effects", () => {
    const source = createSource({ effects: [ createDropShadow({ visible: false }) ] });
    const plan = planPSDLayerStyle(source, false);
    expect(plan.effects).toBeUndefined();
    expect(isPSDRenderChanged(plan, source)).toBe(false);
  });
});
