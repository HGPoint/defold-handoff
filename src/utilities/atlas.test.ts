import { fixSprite, isAtlasExported } from "utilities/atlas";
import { describe, expect, it } from "vitest";

type FakeChild = {
  relativeTransform: TransformMatrix,
  locked: boolean,
  removed: boolean,
};

type FakeSprite = {
  name: string,
  type: string,
  parent: null,
  children: FakeChild[],
  relativeTransform: TransformMatrix,
  width: number,
  height: number,
  layoutMode: string,
  locked: boolean,
  removed: boolean,
  absoluteRenderBounds: null,
  absoluteBoundingBox: null,
  resizeWithoutConstraints: (width: number, height: number) => void,
  getPluginData: () => string,
  setPluginData: () => void,
};

function createFakeSprite(relativeTransform: TransformMatrix): FakeSprite {
  const child: FakeChild = { relativeTransform: [ [ 1, 0, 5 ], [ 0, 1, 2 ] ], locked: true, removed: false };
  const sprite: FakeSprite = {
    name: "Sprite=arrow",
    type: "COMPONENT",
    parent: null,
    children: [ child ],
    relativeTransform,
    width: 40,
    height: 10,
    layoutMode: "HORIZONTAL",
    locked: false,
    removed: false,
    absoluteRenderBounds: null,
    absoluteBoundingBox: null,
    resizeWithoutConstraints: (width, height) => { Object.assign(sprite, { width, height }); },
    getPluginData: () => "",
    setPluginData: () => undefined,
  };
  return sprite;
}

function fixFakeSprite(sprite: FakeSprite): boolean {
  return fixSprite(sprite as unknown as ComponentNode);
}

describe("fixSprite", () => {
  it("should move a flip from the sprite to its children", () => {
    const sprite = createFakeSprite([ [ -1, 0, 140 ], [ 0, 1, 50 ] ]);
    const straightened = fixFakeSprite(sprite);
    const [ child ] = sprite.children;
    expect(straightened).toBe(true);
    expect(sprite.relativeTransform).toEqual([ [ 1, 0, 100 ], [ 0, 1, 50 ] ]);
    expect(child.relativeTransform).toEqual([ [ -1, 0, 35 ], [ 0, 1, 2 ] ]);
    expect(child.locked).toBe(true);
    expect(sprite.layoutMode).toBe("NONE");
  });

  it("should swap the sides of a sprite turned by 90 degrees", () => {
    const sprite = createFakeSprite([ [ 0, -1, 110 ], [ 1, 0, 50 ] ]);
    fixFakeSprite(sprite);
    const { width, height } = sprite;
    expect([ width, height ]).toEqual([ 10, 40 ]);
  });

  it("should leave the children of a straight sprite alone", () => {
    const sprite = createFakeSprite([ [ 1, 0, 100 ], [ 0, 1, 50 ] ]);
    const straightened = fixFakeSprite(sprite);
    const [ child ] = sprite.children;
    expect(straightened).toBe(false);
    expect(child.relativeTransform).toEqual([ [ 1, 0, 5 ], [ 0, 1, 2 ] ]);
    expect(sprite.layoutMode).toBe("HORIZONTAL");
  });
});

function createFakeAtlas(data: Partial<PluginAtlasData>): AtlasLayer {
  const atlas = { id: "1:1", name: "ui", type: "COMPONENT_SET", children: [], getPluginData: () => JSON.stringify(data) };
  return atlas as unknown as AtlasLayer;
}

describe("isAtlasExported", () => {
  it("should leave out an atlas marked Don't Export", () => {
    const atlas = createFakeAtlas({ exclude: true });
    expect(isAtlasExported(atlas)).toBe(false);
  });

  it("should keep atlases without the setting, and those only left out of bundles", () => {
    const olderAtlas = createFakeAtlas({ extension: "", ignore: true });
    expect(isAtlasExported(olderAtlas)).toBe(true);
  });

  it("should always keep generated atlases", () => {
    const generatedAtlas: AtlasLayer = { name: "text_sprites", images: [] };
    expect(isAtlasExported(generatedAtlas)).toBe(true);
  });
});
