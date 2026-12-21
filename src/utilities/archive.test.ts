import JSZip from "jszip";
import { archiveBundle } from "utilities/archive";
import { describe, expect, it } from "vitest";

async function listArchivedFiles(bundle: BundleData) {
  const blob = await archiveBundle(bundle, {});
  const buffer = await blob.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const paths = Object.keys(zip.files);
  return paths.filter(path => !zip.files[path].dir);
}

function createGUIFiles(name: string, count: number, filePath?: string): SerializedGUIData[] {
  const indices = Array.from({ length: count }, (_value, index) => index);
  return indices.map(index => ({ name, data: `gui ${index}`, filePath }));
}

function createGameCollectionFiles(name: string, count: number): SerializedGameCollectionData[] {
  const indices = Array.from({ length: count }, (_value, index) => index);
  return indices.map(index => ({ name, data: `collection ${index}`, filePath: "" }));
}

describe("archiveBundle", () => {
  it("numbers GUI files with the same name", async () => {
    const gui = createGUIFiles("screen", 3);
    const paths = await listArchivedFiles({ gui });
    expect(paths).toEqual([ "screen.gui", "screen_1.gui", "screen_2.gui" ]);
  });

  it("numbers GUI files with the same name in their own folder", async () => {
    const gui = createGUIFiles("screen", 2, "main/gui");
    const paths = await listArchivedFiles({ gui });
    expect(paths).toEqual([ "main/gui/screen.gui", "main/gui/screen_1.gui" ]);
  });

  it("numbers game collections with the same name", async () => {
    const gameObjects = createGameCollectionFiles("level", 3);
    const paths = await listArchivedFiles({ gameObjects });
    expect(paths).toEqual([ "level.collection", "level_1.collection", "level_2.collection" ]);
  });

  it("writes a template once", async () => {
    const template = { name: "button", data: "template", template: true, templateName: "button", templatePath: "/templates" };
    const gui = [ template, { ...template } ];
    const paths = await listArchivedFiles({ gui });
    expect(paths).toEqual([ "templates/button.gui" ]);
  });
});
