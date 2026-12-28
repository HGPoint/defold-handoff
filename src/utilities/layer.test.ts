import { toFigmaNodeId } from "utilities/figma";
import { editUnlocked, findLayerWithId, matchLayerUpdates } from "utilities/layer";
import { describe, expect, it } from "vitest";

type FakeLayer = {
  id: string,
  parent: FakeLayer | FakePage,
  children: FakeLayer[],
  locked: boolean,
  removed: boolean,
};

type FakePage = {
  id: string,
  parent: null,
};

type FakeAtlasLayers = {
  section: FakeLayer,
  atlas: FakeLayer,
  sprite: FakeLayer,
  lockedContent: FakeLayer,
  unlockedContent: FakeLayer,
};

const FAKE_PAGE: FakePage = { id: "page", parent: null };

function createFakeLayer(id: string, parent: FakeLayer | FakePage, locked: boolean): FakeLayer {
  const layer: FakeLayer = { id, parent, children: [], locked, removed: false };
  if ("children" in parent) {
    parent.children.push(layer);
  }
  return layer;
}

function createFakeAtlasLayers(): FakeAtlasLayers {
  const section = createFakeLayer("section", FAKE_PAGE, true);
  const atlas = createFakeLayer("atlas", section, false);
  const sprite = createFakeLayer("sprite", atlas, true);
  const lockedContent = createFakeLayer("lockedContent", sprite, true);
  const unlockedContent = createFakeLayer("unlockedContent", sprite, false);
  return { section, atlas, sprite, lockedContent, unlockedContent };
}

function toFigmaLayer(layer: FakeLayer): ComponentNode {
  return layer as unknown as ComponentNode;
}

function readLocks(layers: FakeAtlasLayers): boolean[] {
  return Object.values(layers).map(layer => layer.locked);
}

function createSelectedLayer(id: string): BaseNode {
  const layer = { id, name: `layer ${id}` };
  return layer as unknown as BaseNode;
}

function createUpdate(id: string): FigmaNodeIdentityData & { skip: boolean } {
  return { figma_node_id: toFigmaNodeId(id), figma_node_type: "FRAME", skip: true };
}

describe("editUnlocked", () => {
  it("should edit with the locks off and restore them after", () => {
    const layers = createFakeAtlasLayers();
    const sprite = toFigmaLayer(layers.sprite);
    const originalLocks = readLocks(layers);
    const locksDuringEdit = editUnlocked(sprite, () => readLocks(layers));
    const locksAfterEdit = readLocks(layers);
    expect(locksDuringEdit).toEqual([ false, false, false, false, false ]);
    expect(locksAfterEdit).toEqual(originalLocks);
  });

  it("should restore the locks when the edit fails", () => {
    const layers = createFakeAtlasLayers();
    const sprite = toFigmaLayer(layers.sprite);
    const originalLocks = readLocks(layers);
    const failingEdit = () => { throw new Error("Edit failed"); };
    expect(() => editUnlocked(sprite, failingEdit)).toThrow("Edit failed");
    const locksAfterEdit = readLocks(layers);
    expect(locksAfterEdit).toEqual(originalLocks);
  });
});

describe("layer updates", () => {
  const first = createSelectedLayer("1:1");
  const second = createSelectedLayer("1:2");
  const other = createSelectedLayer("1:3");

  it("should match edits by id when the order differs", () => {
    const matches = matchLayerUpdates([ second, first ], [ createUpdate("1:1"), createUpdate("1:2") ]);
    expect(matches.map(({ layer }) => layer)).toEqual([ first, second ]);
  });

  it("should drop edits of layers that are not selected anymore", () => {
    const matches = matchLayerUpdates([ other, second ], [ createUpdate("1:1"), createUpdate("1:2") ]);
    expect(matches).toHaveLength(1);
    expect(matches[0].layer).toBe(second);
    expect(matches[0].update.figma_node_id).toBe("1:2");
  });

  it("should not fall back to another layer", () => {
    expect(findLayerWithId([ other ], "1:1")).toBeUndefined();
    expect(findLayerWithId([], "1:1")).toBeUndefined();
  });
});
