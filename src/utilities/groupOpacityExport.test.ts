import { exportGameCollectionData } from "utilities/gameCollectionExport";
import { exportGUIData } from "utilities/guiExport";
import { postprocessGUIData } from "utilities/guiProcessing";
import { calculateSpriteOpacity } from "utilities/opacity";
import { describe, expect, it, vi } from "vitest";

type FakeLayerOptions = Record<string, unknown> & { x?: number, y?: number, data?: Record<string, unknown>, children?: SceneNode[] };

const WHITE_FILL = { type: "SOLID", visible: true, opacity: 1, color: { r: 1, g: 1, b: 1 } };
const OUTLINE = { type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 } };

vi.stubGlobal("figma", { mixed: Symbol("mixed"), root: { getPluginData: () => "", setPluginData: () => undefined } });

function createLayer(type: string, name: string, options: FakeLayerOptions = {}): SceneNode {
  const { x = 0, y = 0, data = {}, children = [], ...overrides } = options;
  const storedData: Record<string, string> = {
    defoldGUINode: JSON.stringify({ inferred: true, ...data }),
    defoldGameObject: JSON.stringify({ inferred: true, position: { x: 0, y: 0, z: 0, w: 0 }, ...data }),
  };
  const transform = [ [ 1, 0, x ], [ 0, 1, y ] ];
  const layer = {
    id: name, name, type, x, y, width: 100, height: 100, visible: true, opacity: 1, children, parent: null,
    fills: [ WHITE_FILL ], strokes: [], effects: [],
    absoluteTransform: transform, relativeTransform: transform,
    absoluteBoundingBox: { x, y, width: 100, height: 100 }, absoluteRenderBounds: { x, y, width: 100, height: 100 },
    getPluginData: (key: string) => storedData[key] ?? "",
    setPluginData: (key: string, value: string) => { storedData[key] = value; },
    ...overrides,
  } as unknown as SceneNode;
  children.forEach(child => { Object.assign(child, { parent: layer }); });
  return layer;
}

function createText(name: string, options: FakeLayerOptions = {}): SceneNode {
  return createLayer("TEXT", name, {
    characters: name, fontSize: 38, fontName: { family: "Arial", style: "Regular" }, textAutoResize: "NONE",
    textAlignVertical: "CENTER", textAlignHorizontal: "CENTER", textCase: "ORIGINAL",
    lineHeight: { unit: "AUTO" }, letterSpacing: { unit: "PIXELS", value: 0 }, strokeWeight: 1, strokes: [ OUTLINE ],
    ...options,
  });
}

function collectNodes(nodes: GUINodeData[]): GUINodeData[] {
  return nodes.flatMap(node => [ node, ...collectNodes(node.children ?? []) ]);
}

async function exportNodes(layer: SceneNode, parameters: Partial<GUINodeExportParameters> = {}) {
  const gui = await exportGUIData({ layer: layer as ExportableLayer, parameters: parameters as GUINodeExportParameters });
  const nodes = collectNodes(gui.nodes);
  return Object.fromEntries(nodes.map(node => [ node.id, node ]));
}

async function exportFileNodes(layer: SceneNode) {
  const gui = await exportGUIData({ layer: layer as ExportableLayer, parameters: {} as GUINodeExportParameters });
  const { nodes } = await postprocessGUIData(gui);
  return nodes;
}

function createPanel(fillOpacity: number, options: FakeLayerOptions = {}): SceneNode {
  const fill = { type: "SOLID", visible: true, opacity: fillOpacity, color: { r: 0, g: 0, b: 0 } };
  const children = [ createText("label", { x: 10, y: 10, width: 20 }), createText("price", { x: 60, y: 10, width: 20 }) ];
  return createLayer("FRAME", "panel", { fills: [ fill ], children, ...options });
}

describe("semi-transparent fills in a GUI export", () => {
  it("should move the fill to a background node behind the children", async () => {
    const [ panel, background, label ] = await exportFileNodes(createPanel(0.5, { opacity: 0.8, data: { pivot: "PIVOT_NW" } }));
    expect(panel).toMatchObject({ id: "panel", alpha: 0.8, visible: false });
    expect(background).toMatchObject({ id: "panel_background", parent: "panel", alpha: 0.5, visible: true, size: panel.size, position: { x: 50, y: -50 } });
    expect(background.color).toEqual(panel.color);
    expect(label).toMatchObject({ id: "label", parent: "panel", alpha: 1 });
  });

  it("should not add nodes for opaque fills or panels without children", async () => {
    const opaque = await exportFileNodes(createPanel(1));
    const empty = await exportFileNodes(createPanel(0.5, { children: [] }));
    expect(opaque.map(node => node.id)).toEqual([ "panel", "label", "price" ]);
    expect(empty).toHaveLength(1);
    expect(empty[0]).toMatchObject({ alpha: 0.5, visible: true });
  });

  it("should keep existing ids and pick a free one for the background", async () => {
    const taken = createText("panel_background", { x: 10, width: 20 });
    const nodes = await exportFileNodes(createPanel(0.5, { children: [ taken ] }));
    expect(nodes.map(node => node.id)).toEqual([ "panel", "panel_background_1", "panel_background" ]);
  });

  it("should keep a clipping panel visible, so it still clips", async () => {
    const [ panel, background ] = await exportFileNodes(createPanel(0.5, { clipsContent: true, data: { clipping_mode: "CLIPPING_MODE_STENCIL" } }));
    expect(panel).toMatchObject({ visible: true, clipping_visible: false, alpha: 1 });
    expect(background).toMatchObject({ id: "panel_background", alpha: 0.5 });
  });

  it("should leave a template's fill to the template file", async () => {
    const card = createPanel(0.5, { name: "card", opacity: 0.8, data: { template: true, template_name: "card" } });
    const nodes = await exportFileNodes(createLayer("FRAME", "root", { width: 300, children: [ card ] }));
    expect(nodes[1]).toMatchObject({ id: "card", type: "TYPE_TEMPLATE", alpha: 0.8 });
    expect(nodes).toHaveLength(2);
  });

  it.each([ 1, 0.5 ])("should keep a panel's fill (%s) when a full-size transparent frame inside is merged", async (fillOpacity) => {
    const children = [ createText("label", { x: 10, width: 20 }), createText("price", { x: 60, width: 20 }) ];
    const content = createLayer("FRAME", "content", { fills: [], children });
    const nodes = await exportFileNodes(createPanel(fillOpacity, { children: [ content ] }));
    const drawnBox = nodes.find(node => node.type === "TYPE_BOX" && node.visible);
    expect(nodes.some(node => node.id === "content")).toBe(false);
    expect(drawnBox).toMatchObject({ color: { x: 0, y: 0, z: 0 }, alpha: fillOpacity });
  });
});

describe("groups in a GUI export", () => {
  it("should export a group's content as if the group weren't there", async () => {
    const grouped = createLayer("FRAME", "grouped", { x: 200, y: 50 });
    const directCopy = createLayer("FRAME", "direct", { x: 200, y: 50 });
    const group = createLayer("GROUP", "group", { x: 200, y: 50, children: [ grouped ] });
    const root = createLayer("FRAME", "root", { width: 400, height: 400, children: [ group, directCopy ] });
    const nodes = await exportNodes(root);
    expect(Object.keys(nodes)).toEqual([ "root", "grouped", "direct" ]);
    expect(nodes.grouped.parent).toBe("root");
    expect(nodes.grouped.position).toEqual(nodes.direct.position);
  });

  it.each([ "GROUP", "SLOT" ])("should leave out the content of a hidden %s", async (type) => {
    const group = createLayer(type, "container", { visible: false, children: [ createLayer("FRAME", "grouped") ] });
    const root = createLayer("FRAME", "root", { children: [ group ] });
    const nodes = await exportNodes(root);
    expect(Object.keys(nodes)).toEqual([ "root" ]);
  });
});

describe("opacity in a GUI export", () => {
  it("should give each node its own opacity and let Defold pass it on", async () => {
    const child = createLayer("FRAME", "child", { opacity: 0.8 });
    const root = createLayer("FRAME", "root", { opacity: 0.5, children: [ child ] });
    const nodes = await exportNodes(root);
    expect(nodes.root.alpha).toBe(0.5);
    expect(nodes.child.alpha).toBe(0.8);
  });

  it("should combine fill and layer opacity", async () => {
    const root = createLayer("FRAME", "root", { opacity: 0.5, fills: [ { ...WHITE_FILL, opacity: 0.5 } ] });
    const nodes = await exportNodes(root);
    expect(nodes.root.alpha).toBe(0.25);
  });

  it("should pass the opacity of groups and skipped layers to their content, once", async () => {
    const box = createLayer("RECTANGLE", "box");
    const label = createText("label", { opacity: 0.5 });
    const nested = createLayer("FRAME", "nested", { children: [ label ] });
    const group = createLayer("GROUP", "group", { opacity: 0.5, children: [ box, nested ] });
    const skipped = createLayer("FRAME", "skipped", { opacity: 0.8, data: { skip: true }, children: [ group ] });
    const root = createLayer("FRAME", "root", { children: [ skipped ] });
    const nodes = await exportNodes(root);
    expect(nodes.box.alpha).toBe(0.4);
    expect(nodes.nested.alpha).toBe(0.4);
    expect(nodes.label.alpha).toBe(0.5);
  });

  it("should fade a template once, on the node that places it", async () => {
    const createTemplate = () => createLayer("FRAME", "card", { opacity: 0.5, data: { template: true, template_name: "card" } });
    const root = createLayer("FRAME", "root", { children: [ createTemplate() ] });
    const placed = await exportNodes(root);
    const file = await exportNodes(createTemplate(), { asTemplate: true });
    expect(placed.card.alpha).toBe(0.5);
    expect(file.card.alpha).toBe(1);
  });
});

describe("opacity in a game collection export", () => {
  it("should apply the opacity of every ancestor to a label's text, outline and shadow", async () => {
    const label = createText("label", { opacity: 0.5 });
    const group = createLayer("GROUP", "group", { opacity: 0.5, children: [ label ] });
    const root = createLayer("FRAME", "root", { opacity: 0.8, children: [ group ] });
    const { gameObjects } = await exportGameCollectionData(root as ExportableLayer);
    const [ exportedLabel ] = gameObjects[0].components ?? [];
    expect(exportedLabel.color?.w).toBe(0.2);
    expect(exportedLabel.outline?.w).toBe(0.2);
  });
});

describe("calculateSpriteOpacity", () => {
  it("should leave out the opacity the sprite image already has", () => {
    expect(calculateSpriteOpacity(0.5, 1)).toBe(0.5);
    expect(calculateSpriteOpacity(0.5, 0.5)).toBe(1);
    expect(calculateSpriteOpacity(1, 0.5)).toBe(1);
    expect(calculateSpriteOpacity(0.5, 0)).toBe(0.5);
  });
});
