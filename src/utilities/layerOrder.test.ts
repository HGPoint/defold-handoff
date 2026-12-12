import { resolveSortedChildOrder } from "utilities/layerOrder";
import { describe, expect, it } from "vitest";

describe("resolveSortedChildOrder", () => {
  it("should put the first sorted child last, so it is at the top of the layers panel", () => {
    const order = resolveSortedChildOrder([ "b", "c", "a" ], [ "a", "b", "c" ]);
    expect(order).toEqual([ "c", "b", "a" ]);
  });

  it("should keep the slots of children that are not sorted", () => {
    const order = resolveSortedChildOrder([ "background", "b", "label", "a" ], [ "a", "b" ]);
    expect(order).toEqual([ "background", "b", "label", "a" ]);
    const reversedOrder = resolveSortedChildOrder([ "background", "a", "label", "b" ], [ "a", "b" ]);
    expect(reversedOrder).toEqual([ "background", "b", "label", "a" ]);
  });

  it("should leave the children as they are when nothing is sorted", () => {
    const order = resolveSortedChildOrder([ "a", "b" ], []);
    expect(order).toEqual([ "a", "b" ]);
  });
});
