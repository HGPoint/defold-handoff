import { postprocessGameCollectionData } from "utilities/gameCollectionProcessing";
import { vector4 } from "utilities/math";
import { describe, expect, it } from "vitest";

function createGameObject(id: string, layerId: string, components: GameObjectData[] = []): GameObjectData {
  return {
    id,
    type: "TYPE_EMPTY",
    position: vector4(0),
    rotation: vector4(0),
    scale: vector4(1),
    exportable_layer_id: layerId,
    components,
  } as unknown as GameObjectData;
}

function createGameCollection(gameObjects: GameObjectData[]): GameCollectionData {
  return { name: "collection", collection: {}, gameObjects, filePath: "" } as unknown as GameCollectionData;
}

describe("postprocessGameCollectionData", () => {
  it("makes root game object ids unique", async () => {
    const gameObjects = [ createGameObject("button", "1:1"), createGameObject("button", "1:2") ];
    const gameCollection = createGameCollection(gameObjects);
    const result = await postprocessGameCollectionData(gameCollection);
    const ids = result.gameObjects.map(gameObject => gameObject.id);
    expect(ids).toEqual([ "button", "button_1" ]);
  });

  it("makes ids unique between a root game object and a nested one", async () => {
    const nested = createGameObject("icon", "1:3");
    const gameObjects = [ createGameObject("icon", "1:1"), createGameObject("panel", "1:2", [ nested ]) ];
    const gameCollection = createGameCollection(gameObjects);
    const result = await postprocessGameCollectionData(gameCollection);
    const ids = result.gameObjects.map(gameObject => gameObject.id);
    expect(ids).toEqual([ "icon", "panel", "icon_1" ]);
  });

  it("lists only direct children, by their exported ids", async () => {
    const grandchild = createGameObject("icon", "1:3");
    const child = createGameObject("panel", "1:2", [ grandchild ]);
    const root = { ...createGameObject("panel", "1:1", [ child ]), children: [ "layer name", "excluded" ] };
    const gameCollection = createGameCollection([ root ]);
    const result = await postprocessGameCollectionData(gameCollection);
    const children = result.gameObjects.map(gameObject => [ gameObject.id, gameObject.children ]);
    expect(children).toEqual([ [ "panel", [ "panel_1" ] ], [ "panel_1", [ "icon" ] ], [ "icon", [] ] ]);
  });
});
