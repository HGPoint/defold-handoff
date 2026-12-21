import config from "config/config.json";
import { serializeGameCollectionData } from "utilities/gameCollectionSerialization";
import { serializeGUIData } from "utilities/guiSerialization";
import { vector4 } from "utilities/math";
import { describe, expect, it } from "vitest";

async function serializeGUIText(text: string, textCase?: TextCase) {
  const node = {
    ...config.guiNodeDefaultValues,
    type: "TYPE_TEXT",
    id: "title",
    text,
    text_case: textCase,
  } as GUINodeData;
  const guiData: GUIData = {
    name: "test",
    gui: { ...config.guiDefaultValues, background_color: vector4(0) },
    nodes: [ node ],
    size: vector4(100, 100, 0, 0),
    filePath: "",
    asTemplate: false,
    targetScaleRatio: 1,
  };
  const { data } = await serializeGUIData(guiData);
  return data;
}

async function serializeLabelText(text: string) {
  const label = { id: "label", type: "TYPE_LABEL", text, position: vector4(0) } as GameObjectData;
  const gameObject = { id: "game_object", type: "TYPE_EMPTY", position: vector4(0), components: [ label ], children: [] } as unknown as GameObjectData;
  const gameCollectionData = { name: "level", collection: { name: "level" }, gameObjects: [ gameObject ], filePath: "" } as GameCollectionData;
  const { data } = await serializeGameCollectionData(gameCollectionData);
  return data;
}

describe("GUI text serialization", () => {
  it("escapes quotes and backslashes", async () => {
    const data = await serializeGUIText('Press "Start" \\ go');
    expect(data).toContain('text: "Press \\"Start\\" \\\\ go"');
  });

  it("applies the text case without breaking line breaks", async () => {
    const data = await serializeGUIText("first line\nsecond line", "UPPER");
    expect(data).toContain('text: "FIRST LINE\\n"\n  "SECOND LINE"');
  });

  it("keeps line breaks in title case", async () => {
    const data = await serializeGUIText("first line\nsecond line", "TITLE");
    expect(data).toContain('text: "First Line\\n"\n  "Second Line"');
  });
});

describe("label text serialization", () => {
  it("escapes quotes inside the embedded component", async () => {
    const data = await serializeLabelText('Say "hi"');
    expect(data).toContain('"  text: \\\\\\"Say \\\\\\\\\\\\\\"hi\\\\\\\\\\\\\\"\\\\\\"\\\\n"');
  });

  it("keeps multiline labels as before", async () => {
    const data = await serializeLabelText("Line one\nLine two");
    expect(data).toContain('"  text: \\\\\\"Line one\\\\\\\\n\\\\\\"\\\\n"\n  "  \\\\\\"Line two\\\\\\"\\\\n"');
  });
});
