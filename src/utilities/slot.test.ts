import { flattenPassThroughLayers } from "utilities/figma";
import { describe, expect, it } from "vitest";

function createLayer(name: string, type: string, children: SceneNode[] = []): SceneNode {
  return { name, type, children } as unknown as SceneNode;
}

describe("slots", () => {
  it("should keep regular layers", () => {
    const frame = createLayer("frame", "FRAME");
    const text = createLayer("text", "TEXT");
    expect(flattenPassThroughLayers([ frame, text ])).toEqual([ frame, text ]);
  });

  it("should replace slots with their content", () => {
    const first = createLayer("first", "FRAME");
    const second = createLayer("second", "TEXT");
    const slot = createLayer("slot", "SLOT", [ first, second ]);
    const sibling = createLayer("sibling", "FRAME");
    expect(flattenPassThroughLayers([ slot, sibling ])).toEqual([ first, second, sibling ]);
  });

  it("should resolve nested slots", () => {
    const content = createLayer("content", "FRAME");
    const innerSlot = createLayer("inner", "SLOT", [ content ]);
    const outerSlot = createLayer("outer", "SLOT", [ innerSlot ]);
    expect(flattenPassThroughLayers([ outerSlot ])).toEqual([ content ]);
  });

  it("should drop empty slots", () => {
    expect(flattenPassThroughLayers([ createLayer("empty", "SLOT") ])).toEqual([]);
  });
});

describe("groups", () => {
  it("should replace nested groups with their content, in order", () => {
    const first = createLayer("first", "RECTANGLE");
    const second = createLayer("second", "TEXT");
    const last = createLayer("last", "FRAME");
    const innerGroup = createLayer("inner", "GROUP", [ second ]);
    const group = createLayer("group", "GROUP", [ first, innerGroup ]);
    expect(flattenPassThroughLayers([ group, last ])).toEqual([ first, second, last ]);
  });

  it("should leave out a group's mask", () => {
    const mask = { ...createLayer("mask", "RECTANGLE"), isMask: true } as unknown as SceneNode;
    const content = createLayer("content", "FRAME");
    const group = createLayer("group", "GROUP", [ mask, content ]);
    expect(flattenPassThroughLayers([ group ])).toEqual([ content ]);
  });
});
