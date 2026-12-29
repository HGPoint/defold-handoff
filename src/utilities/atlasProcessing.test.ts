import { combineAtlases } from "utilities/atlasProcessing";
import { describe, expect, it } from "vitest";

function createAtlasData(id: string, name: string = id): AtlasData {
  const atlas = { name, id, atlas: {}, images: [ { name: `${id}_sprite` } ] };
  return atlas as unknown as AtlasData;
}

function listSpriteNames(atlas: AtlasData): string[] {
  return atlas.images.map(image => image.name);
}

describe("combineAtlases", () => {
  it("should keep every atlas when exported layers share one", () => {
    const atlases = [ createAtlasData("shared"), createAtlasData("menu"), createAtlasData("shared"), createAtlasData("shop") ];
    const combinedAtlases = combineAtlases(atlases);
    const names = combinedAtlases.map(atlas => atlas.name);
    expect(names).toEqual([ "shared", "menu", "shop" ]);
  });

  it("should combine the atlases of a jumbo section once, after a repeated atlas", () => {
    const atlases = [ createAtlasData("shared"), createAtlasData("shared"), createAtlasData("icons", "ui"), createAtlasData("buttons", "ui"), createAtlasData("icons", "ui") ];
    const combinedAtlases = combineAtlases(atlases);
    const names = combinedAtlases.map(atlas => atlas.name);
    const spriteNames = combinedAtlases.map(listSpriteNames);
    expect(names).toEqual([ "shared", "ui" ]);
    expect(spriteNames).toEqual([ [ "shared_sprite" ], [ "icons_sprite", "buttons_sprite" ] ]);
  });
});
