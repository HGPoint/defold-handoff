import { checkExport, countExportProblems, describeUnsupportedTextStyle, formatExportCheckNotice, groupExportProblems } from "utilities/exportCheck";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

type FakeLayerOptions = Record<string, unknown> & { data?: Record<string, unknown>, children?: SceneNode[] };

const SOLID = { type: "SOLID", visible: true, opacity: 1, color: { r: 1, g: 0, b: 0 } } as unknown as Paint;
const GRADIENT = { type: "GRADIENT_LINEAR", visible: true, opacity: 1 } as unknown as Paint;
const SHADOW = { type: "DROP_SHADOW", visible: true } as unknown as Effect;
const BLUR = { type: "LAYER_BLUR", visible: true } as unknown as Effect;

const initialFontFamilies = PROJECT_CONFIG.fontFamilies;

beforeEach(() => {
  PROJECT_CONFIG.fontFamilies = [ { id: "main", name: "Known" } ] as typeof initialFontFamilies;
});

afterEach(() => {
  PROJECT_CONFIG.fontFamilies = initialFontFamilies;
});

function createLayer(type: string, name: string, options: FakeLayerOptions = {}): SceneNode {
  const { data, children = [], ...overrides } = options;
  const layer = {
    id: name, name, type, children, visible: true, opacity: 1, blendMode: "PASS_THROUGH", parent: null,
    fills: [], strokes: [], strokeWeight: 1, effects: [], cornerRadius: 0,
    getPluginData: (key: string) => data && [ "defoldGUINode", "defoldGameObject" ].includes(key) ? JSON.stringify(data) : "",
    getMainComponentAsync: async () => null,
    ...overrides,
  } as unknown as SceneNode;
  children.forEach(child => { Object.assign(child, { parent: layer }); });
  return layer;
}

function createText(name: string, options: FakeLayerOptions = {}): SceneNode {
  return createLayer("TEXT", name, { fontName: { family: "Known", style: "Regular" }, fontSize: 20, fills: [ SOLID ], ...options });
}

function createSprite(name: string, isExcluded: boolean, options: FakeLayerOptions = {}): SceneNode {
  const atlas = { id: "atlas", type: "COMPONENT_SET", name: "atlas", getPluginData: () => "{\"extension\":\"\"}" };
  const component = {
    id: `${name}-component`, type: "COMPONENT", name, parent: atlas, opacity: 1,
    getPluginData: (key: string) => key === "defoldSprite" ? JSON.stringify({ exclude: isExcluded }) : "",
  };
  return createLayer("INSTANCE", name, { getMainComponentAsync: async () => component, ...options });
}

async function checkRoot(children: SceneNode[], target: ExportCheckTarget = "gui", options: ExportCheckOptions = {}) {
  const root = createLayer("FRAME", "screen", { children });
  const { groups } = await checkExport([ root ], target, options);
  return Object.fromEntries(groups.map(group => [ group.kind, group.items.map(item => item.name) ]));
}

describe("checkExport", () => {
  it("should find nothing in a plain screen", async () => {
    const box = createLayer("RECTANGLE", "box", { fills: [ SOLID ] });
    const text = createText("title", { effects: [ SHADOW ] });
    expect(await checkRoot([ box, text, createSprite("icon", false) ])).toEqual({});
  });

  it("should list shapes, non-plain boxes and masks, also inside groups", async () => {
    const group = createLayer("GROUP", "group", { children: [
      createLayer("VECTOR", "mask", { isMask: true }),
      createLayer("VECTOR", "arrow"),
      createLayer("FRAME", "card", { fills: [ GRADIENT ] }),
    ] });
    expect(await checkRoot([ group ])).toEqual({ shape: [ "arrow" ], visuals: [ "card" ], mask: [ "mask" ] });
  });

  it("should leave out hidden and excluded layers and replaced content", async () => {
    const hidden = createLayer("GROUP", "hidden", { visible: false, children: [ createLayer("VECTOR", "a") ] });
    const excluded = createLayer("FRAME", "excluded", { data: { exclude: true }, children: [ createLayer("VECTOR", "b") ] });
    const replaced = createLayer("FRAME", "replaced", { data: { replace_template: true }, children: [ createLayer("VECTOR", "c") ] });
    expect(await checkRoot([ hidden, excluded, replaced ])).toEqual({});
  });

  it("should ignore graphics and text that the export turns into sprites", async () => {
    const text = createText("title", { fills: [ GRADIENT ], fontName: { family: "Other", style: "Regular" } });
    const layers = [ createLayer("VECTOR", "arrow"), text ];
    expect(await checkRoot(layers)).toEqual({ shape: [ "arrow" ], text: [ "title" ], font: [ "title" ] });
    expect(await checkRoot(layers, "gui", { graphicsAsSprites: true, textAsSprites: true })).toEqual({});
  });

  it("should list blend modes only when the plugin's Blend Mode does not cover them", async () => {
    const ignored = createLayer("FRAME", "ignored", { blendMode: "MULTIPLY" });
    const covered = createLayer("FRAME", "covered", { blendMode: "MULTIPLY", data: { blend_mode: "BLEND_MODE_MULT" } });
    expect(await checkRoot([ ignored, covered ])).toEqual({ blend: [ "ignored" ] });
  });

  it("should list repeated ids as the export builds them", async () => {
    const first = createLayer("INSTANCE", "play", { children: [ createText("label") ] });
    const second = createLayer("INSTANCE", "quit", { children: [ createText("label") ] });
    expect(await checkRoot([ first, second ])).toEqual({});
    const merged = createLayer("FRAME", "title", { children: [ createText("title") ] });
    const repeated = createText("title");
    expect(await checkRoot([ merged, repeated ])).toEqual({ id: [ "title" ] });
  });

  it("should list sprites that are not in the exported atlas, and faded ones in collections", async () => {
    const group = createLayer("GROUP", "group", { opacity: 0.5, children: [ createSprite("icon", true) ] });
    expect(await checkRoot([ group ])).toEqual({ excludedSprite: [ "icon" ] });
    expect(await checkRoot([ group ], "gameCollection")).toEqual({ opacity: [ "icon" ], excludedSprite: [ "icon" ] });
  });
});

describe("export check report", () => {
  it("should join a problem repeated by instances of one component", () => {
    const problems = [ "I1:1;5:5", "I1:2;5:5", "7:7" ].map(id => ({ id: id as FigmaNodeId, kind: "shape" as const, name: "arrow", detail: "vector" }));
    const [ group ] = groupExportProblems(problems);
    expect(group.items).toEqual([
      { id: "I1:1;5:5", name: "arrow", detail: "vector · in 2 places" },
      { id: "7:7", name: "arrow", detail: "vector" },
    ]);
    expect(countExportProblems({ names: "", groups: [ group ] })).toBe(2);
  });

  it("should describe text styling that Defold lacks", () => {
    const layer = { fontName: Symbol("mixed"), fontSize: 10, fills: [ GRADIENT ], strokes: [], effects: [ SHADOW, SHADOW, BLUR ] };
    const styles = describeUnsupportedTextStyle(layer as unknown as TextNode);
    expect(styles).toEqual([ "mixed fonts, sizes or colors", "gradient or image fill", "several shadows", "blur or inner shadow" ]);
  });

  it("should mention problems in the notice only when there are any", () => {
    expect(formatExportCheckNotice("GUI exported", 0)).toBe("GUI exported");
    expect(formatExportCheckNotice("GUI exported", 1)).toBe("GUI exported. 1 problem found by Check Before Export");
  });
});
