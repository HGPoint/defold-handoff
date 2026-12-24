import { fixSprite } from "utilities/atlas";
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
