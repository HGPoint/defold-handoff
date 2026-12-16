import { vector4 } from "utilities/math";
import { parseSlice9CellBorders, resolveSlice9CellPlans } from "utilities/slice9Cells";
import { describe, expect, it } from "vitest";

const LAYER_SIZE = { width: 100, height: 60 };
const PLACEHOLDER_SIZE = { width: 200, height: 90 };
const BORDERS = vector4(10, 8, 12, 6);

function findPlan(name: string) {
  const plans = resolveSlice9CellPlans(BORDERS, LAYER_SIZE, PLACEHOLDER_SIZE);
  return plans.find(plan => plan.name === `slice9Frame-${name}`);
}

describe("resolveSlice9CellPlans", () => {
  it("plans all nine frames when every border is set, in creation order", () => {
    const plans = resolveSlice9CellPlans(BORDERS, LAYER_SIZE, PLACEHOLDER_SIZE);
    const names = plans.map(plan => plan.name);
    expect(names).toEqual([ "leftTop", "centerTop", "rightTop", "leftCenter", "center", "rightCenter", "leftBottom", "centerBottom", "rightBottom" ].map(name => `slice9Frame-${name}`));
  });

  it("places a corner at the start of both axes", () => {
    const plan = findPlan("leftTop");
    expect(plan?.horizontal).toEqual({ enabled: true, size: 10, offset: 0, cloneOffset: 0, constraint: "MIN", finalSize: 10, finalOffset: 0 });
    expect(plan?.vertical).toEqual({ enabled: true, size: 8, offset: 0, cloneOffset: 0, constraint: "MIN", finalSize: 8, finalOffset: 0 });
    expect(plan?.scaleMode).toBe("TILE");
  });

  it("stretches the top edge and crops its image", () => {
    const plan = findPlan("centerTop");
    expect(plan?.horizontal).toEqual({ enabled: true, size: 78, offset: 10, cloneOffset: (78 - 100 - 10 + 12) / 2, constraint: "STRETCH", finalSize: 178, finalOffset: 10 });
    expect(plan?.scaleMode).toBe("CROP");
  });

  it("anchors the right bottom corner to the placeholder's far edges", () => {
    const plan = findPlan("rightBottom");
    expect(plan?.horizontal).toEqual({ enabled: true, size: 12, offset: 88, cloneOffset: 12 - 100, constraint: "MAX", finalSize: 12, finalOffset: 188 });
    expect(plan?.vertical).toEqual({ enabled: true, size: 6, offset: 54, cloneOffset: 6 - 60, constraint: "MAX", finalSize: 6, finalOffset: 84 });
  });

  it("tiles the side edges", () => {
    expect(findPlan("leftCenter")?.scaleMode).toBe("TILE");
    expect(findPlan("rightCenter")?.scaleMode).toBe("TILE");
  });

  it("leaves out frames whose border is zero", () => {
    const plans = resolveSlice9CellPlans(vector4(10, 0, 0, 0), LAYER_SIZE, PLACEHOLDER_SIZE);
    const names = plans.map(plan => plan.name);
    expect(names).toEqual([ "slice9Frame-leftCenter", "slice9Frame-center" ]);
  });
});

describe("parseSlice9CellBorders", () => {
  it("reads the borders back from the fitted frames", () => {
    const plans = resolveSlice9CellPlans(BORDERS, LAYER_SIZE, PLACEHOLDER_SIZE);
    const merged = vector4(0, 0, 0, 0);
    for (const plan of plans) {
      const size = { width: plan.horizontal.finalSize, height: plan.vertical.finalSize };
      const { x, y, z, w } = parseSlice9CellBorders(plan.name, size);
      merged.x = x || merged.x;
      merged.y = y || merged.y;
      merged.z = z || merged.z;
      merged.w = w || merged.w;
    }
    expect(merged).toEqual(BORDERS);
  });

  it("reads nothing from the middle frame or an unknown name", () => {
    const size = { width: 50, height: 40 };
    expect(parseSlice9CellBorders("slice9Frame-center", size)).toEqual(vector4(0, 0, 0, 0));
    expect(parseSlice9CellBorders("slice9Frame-other", size)).toEqual(vector4(0, 0, 0, 0));
  });
});
