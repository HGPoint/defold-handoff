import { pickAtlasesWithSectionsFromSelectionData } from "utilities/selection";
import { describe, expect, it } from "vitest";

type FakeLayer = {
  id: string,
  type: string,
  children: FakeLayer[],
  getPluginData: (key: string) => string,
};

function createFakeLayer(id: string, type: string, pluginDataKey: string = "", children: FakeLayer[] = []): FakeLayer {
  const getPluginData = (key: string) => key === pluginDataKey ? JSON.stringify({ id }) : "";
  return { id, type, children, getPluginData };
}

function createSelection(atlases: FakeLayer[], sections: FakeLayer[]): SelectionData {
  const selection = { gui: [], gameObjects: [], atlases, sprites: [], sections, layers: [] };
  return selection as unknown as SelectionData;
}

function pickAtlasIds(selection: SelectionData): string[] {
  const atlases = pickAtlasesWithSectionsFromSelectionData(selection);
  return atlases.map(atlas => atlas.id);
}

describe("pickAtlasesWithSectionsFromSelectionData", () => {
  const firstAtlas = createFakeLayer("firstAtlas", "COMPONENT_SET", "defoldAtlas");
  const secondAtlas = createFakeLayer("secondAtlas", "COMPONENT_SET", "defoldAtlas");
  const otherComponentSet = createFakeLayer("otherComponentSet", "COMPONENT_SET");
  const section = createFakeLayer("section", "SECTION", "", [ firstAtlas, otherComponentSet, secondAtlas ]);

  it("should pick the atlases of a selected section", () => {
    const selection = createSelection([], [ section ]);
    const atlasIds = pickAtlasIds(selection);
    expect(atlasIds).toEqual([ "firstAtlas", "secondAtlas" ]);
  });

  it("should pick only the selected atlas when no section is selected", () => {
    const selection = createSelection([ secondAtlas ], []);
    const atlasIds = pickAtlasIds(selection);
    expect(atlasIds).toEqual([ "secondAtlas" ]);
  });

  it("should not repeat an atlas selected together with its section", () => {
    const selection = createSelection([ secondAtlas ], [ section ]);
    const atlasIds = pickAtlasIds(selection);
    expect(atlasIds).toEqual([ "secondAtlas", "firstAtlas" ]);
  });
});
