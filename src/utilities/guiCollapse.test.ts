import config from "config/config.json";
import { calculateCollapsedTextPosition, canCollapseWithParent, collapseGUINodes } from "utilities/guiCollapse";
import { vector4 } from "utilities/math";
import { describe, expect, it } from "vitest";

function createNode(overrides: Partial<GUINodeData> = {}): GUINodeData {
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    id: "node",
    type: "TYPE_BOX",
    enabled: true,
    visible: true,
    alpha: 1,
    position: vector4(0, 0, 0, 0),
    rotation: vector4(0),
    scale: vector4(1, 1, 1, 0),
    size: vector4(100, 40, 0, 0),
    pivot: "PIVOT_CENTER",
    clipping_mode: "CLIPPING_MODE_NONE",
    slice9: vector4(0),
    ...overrides,
  } as GUINodeData;
}

function createContainer(overrides: Partial<GUINodeData> = {}): GUINodeData {
  return createNode({ id: "title", visible: false, texture: "", position: vector4(200, 300, 0, 0), ...overrides });
}

function createText(overrides: Partial<GUINodeData> = {}): GUINodeData {
  return createNode({ id: "title_text", type: "TYPE_TEXT", text: "Hello", font: "main", color: vector4(1, 0, 0, 0), ...overrides });
}

describe("text collapse", () => {
  it("should merge a covering text into its invisible container", () => {
    const text = createText();
    const container = createContainer({ children: [ text ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.id).toBe("title");
    expect(merged.type).toBe("TYPE_TEXT");
    expect(merged.text).toBe("Hello");
    expect(merged.font).toBe("main");
    expect(merged.visible).toBe(true);
    expect(merged.children).toHaveLength(0);
    expect(merged.position).toEqual(vector4(200, 300, 0, 0));
  });

  it("should move the merged node to the text pivot", () => {
    const text = createText({ pivot: "PIVOT_W", position: vector4(-50, 0, 0, 0) });
    const container = createContainer({ children: [ text ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.pivot).toBe("PIVOT_W");
    expect(merged.position).toEqual(vector4(150, 300, 0, 0));
  });

  it("should apply the container scale to the text pivot offset", () => {
    const container = createContainer({ scale: vector4(2, 2, 1, 0) });
    const text = createText({ pivot: "PIVOT_W", position: vector4(-50, 0, 0, 0) });
    expect(calculateCollapsedTextPosition(container, text)).toEqual(vector4(100, 300, 0, 0));
  });

  it("should keep the siblings as children of the merged node", () => {
    const text = createText();
    const icon = createNode({ id: "icon", size: vector4(10, 10, 0, 0), texture: "ui/icon" });
    const container = createContainer({ children: [ text, icon ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.type).toBe("TYPE_TEXT");
    expect(merged.children?.map(child => child.id)).toEqual([ "icon" ]);
  });

  it("should not merge a text that is not the first child", () => {
    const background = createNode({ id: "background", size: vector4(10, 10, 0, 0), texture: "ui/bg" });
    const text = createText();
    const container = createContainer({ children: [ background, text ] });
    expect(canCollapseWithParent(container, text, 1)).toBe(false);
  });

  it("should not merge into a visible, textured, clipping or faded container", () => {
    const text = createText();
    expect(canCollapseWithParent(createContainer({ visible: true }), text, 0)).toBe(false);
    expect(canCollapseWithParent(createContainer({ texture: "ui/bg" }), text, 0)).toBe(false);
    expect(canCollapseWithParent(createContainer({ clipping_mode: "CLIPPING_MODE_STENCIL" }), text, 0)).toBe(false);
    expect(canCollapseWithParent(createContainer({ alpha: 0.5 }), text, 0)).toBe(false);
  });

  it("should respect Don't Collapse and size or alignment differences", () => {
    const container = createContainer();
    expect(canCollapseWithParent(container, createText({ fixed: true }), 0)).toBe(false);
    expect(canCollapseWithParent(container, createText({ size: vector4(90, 40, 0, 0) }), 0)).toBe(false);
    expect(canCollapseWithParent(container, createText({ position: vector4(5, 0, 0, 0) }), 0)).toBe(false);
  });

  it("should not merge a text into a text", () => {
    const outer = createText({ id: "outer", visible: false });
    expect(canCollapseWithParent(outer, createText(), 0)).toBe(false);
  });
});

describe("sprite collapse", () => {
  it("should still merge a covering sprite into a textureless box", () => {
    const sprite = createNode({ id: "sprite", texture: "ui/button", texture_size: vector4(100, 40, 0, 0) });
    const container = createContainer({ children: [ sprite ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.id).toBe("title");
    expect(merged.type).toBe("TYPE_BOX");
    expect(merged.texture).toBe("ui/button");
    expect(merged.visible).toBe(true);
  });
});
