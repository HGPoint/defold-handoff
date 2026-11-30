import { flattenSlotLayers } from "utilities/figma";
import { describe, expect, it } from "vitest";

function createLayer(name: string, type: string, children: SceneNode[] = []): SceneNode {
  return { name, type, children } as unknown as SceneNode;
}

describe("slots", () => {
  it("should keep regular layers", () => {
    const frame = createLayer("frame", "FRAME");
    const text = createLayer("text", "TEXT");
    expect(flattenSlotLayers([ frame, text ])).toEqual([ frame, text ]);
  });

  it("should replace slots with their content", () => {
    const first = createLayer("first", "FRAME");
    const second = createLayer("second", "TEXT");
    const slot = createLayer("slot", "SLOT", [ first, second ]);
    const sibling = createLayer("sibling", "FRAME");
    expect(flattenSlotLayers([ slot, sibling ])).toEqual([ first, second, sibling ]);
  });

  it("should resolve nested slots", () => {
    const content = createLayer("content", "FRAME");
    const innerSlot = createLayer("inner", "SLOT", [ content ]);
    const outerSlot = createLayer("outer", "SLOT", [ innerSlot ]);
    expect(flattenSlotLayers([ outerSlot ])).toEqual([ content ]);
  });

  it("should drop empty slots", () => {
    expect(flattenSlotLayers([ createLayer("empty", "SLOT") ])).toEqual([]);
  });
});
