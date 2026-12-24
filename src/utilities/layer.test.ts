import { editUnlocked } from "utilities/layer";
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
