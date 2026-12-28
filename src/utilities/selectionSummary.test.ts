import { summarizeSelection } from "utilities/selectionSummary";
import { describe, expect, it } from "vitest";

function createSelection(data: object): SelectionUIData {
  const selection = { gui: [], gameObjects: [], atlases: [], sprites: [], sections: [], layers: [], project: {}, context: null, meta: null, ...data };
  return selection as unknown as SelectionUIData;
}

describe("summarizeSelection", () => {
  it("should name a single layer and its kind", () => {
    const selection = createSelection({ gui: [ { id: "button_play" } ], meta: { layerName: "button_play" } });
    expect(summarizeSelection(selection, "developer")).toEqual({ title: "button_play", detail: "GUI Node" });
  });

  it("should use the sprite name instead of the variant name", () => {
    const selection = createSelection({ sprites: [ { name: "coin" } ], meta: { layerName: "Sprite=coin" } });
    expect(summarizeSelection(selection, "designer")).toEqual({ title: "coin", detail: "Sprite" });
  });

  it("should count several layers", () => {
    const selection = createSelection({ gui: [ {}, {}, {} ], meta: { layerName: "first" } });
    expect(summarizeSelection(selection, "developer")).toEqual({ title: "3 GUI Nodes", detail: "" });
  });

  it("should summarize inspected layers in Maintenance Mode", () => {
    const single = createSelection({ gui: [ {} ], meta: { inspection: { name: "panel", selectedCount: 1 } } });
    const several = createSelection({ gui: [ {} ], meta: { inspection: { name: "panel", selectedCount: 2 } } });
    expect(summarizeSelection(single, "maintenance")).toEqual({ title: "panel", detail: "Layer" });
    expect(summarizeSelection(several, "maintenance")?.title).toBe("2 Layers");
  });

  it("should give nothing without a selection", () => {
    const selection = createSelection({});
    expect(summarizeSelection(selection, "developer")).toBeNull();
  });
});
