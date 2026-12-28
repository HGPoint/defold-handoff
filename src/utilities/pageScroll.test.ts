import { areSameLayersSelected, resolvePageKind, resolvePageScrollPosition, resolveRestoredScrollTop } from "utilities/pageScroll";
import { describe, expect, it } from "vitest";

function createSelection(data: object): SelectionUIData {
  const selection = { gui: [], gameObjects: [], atlases: [], sprites: [], sections: [], layers: [], project: {}, context: null, meta: null, ...data };
  return selection as unknown as SelectionUIData;
}

describe("pageScroll", () => {
  it("should resolve the page kind in the order the pages are tested", () => {
    const node = { figma_node_id: "1:1" };
    const layer = { id: "1:2" };
    expect(resolvePageKind(createSelection({}), "developer")).toBe("project");
    expect(resolvePageKind(createSelection({ gui: [ node ], layers: [ layer ] }), "developer")).toBe("guiNode");
    expect(resolvePageKind(createSelection({ gui: [ node, node ] }), "developer")).toBe("guiNodes");
    expect(resolvePageKind(createSelection({ gui: [ node ], atlases: [ layer ] }), "developer")).toBe("atlas");
  });

  it("should use one kind for any inspected layer in Maintenance Mode", () => {
    const selection = createSelection({ atlases: [ { id: "1:2" } ], meta: { inspection: { id: "1:2" } } });
    expect(resolvePageKind(selection, "maintenance")).toBe("layer");
  });

  it("should compare selected layers, not their data", () => {
    const selection = createSelection({ atlases: [ { id: "1:1", extension: "a" } ] });
    const updatedSelection = createSelection({ atlases: [ { id: "1:1", extension: "b" } ] });
    const otherSelection = createSelection({ atlases: [ { id: "1:2", extension: "a" } ] });
    expect(areSameLayersSelected(updatedSelection, selection)).toBe(true);
    expect(areSameLayersSelected(otherSelection, selection)).toBe(false);
  });

  it("should anchor to the last section above the visible top", () => {
    const sections = [
      { title: "Properties", top: -500, height: 400 },
      { title: "Export", top: -80, height: 200 },
      { title: "Layout", top: 140, height: 200 },
    ];
    expect(resolvePageScrollPosition(500, sections)).toEqual({ scrollTop: 500, anchor: { title: "Export", offset: 80 } });
    expect(resolvePageScrollPosition(0, sections)).toEqual({ scrollTop: 0, anchor: null });
  });

  it("should restore the same place in a section that moved", () => {
    const position = { scrollTop: 500, anchor: { title: "Export", offset: 80 } };
    expect(resolveRestoredScrollTop(position, 0, [ { title: "Export", top: 700, height: 200 } ])).toBe(780);
    expect(resolveRestoredScrollTop(position, 780, [ { title: "Export", top: -80, height: 200 } ])).toBe(780);
  });

  it("should stay within a section that is shorter on this page", () => {
    const position = { scrollTop: 500, anchor: { title: "Export", offset: 80 } };
    expect(resolveRestoredScrollTop(position, 0, [ { title: "Export", top: 700, height: 30 } ])).toBe(730);
  });

  it("should fall back to the pixel position without the section, and to the top without a position", () => {
    const position = { scrollTop: 500, anchor: { title: "Export", offset: 80 } };
    expect(resolveRestoredScrollTop(position, 100, [])).toBe(500);
    expect(resolveRestoredScrollTop(undefined, 100, [])).toBe(0);
  });
});
