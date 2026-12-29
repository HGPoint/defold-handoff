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

  it("should not merge a faded text, whose alpha would pass to its siblings", () => {
    const container = createContainer();
    expect(canCollapseWithParent(container, createText({ alpha: 0.7 }), 0)).toBe(false);
    expect(canCollapseWithParent(container, createText({ inherit_alpha: false }), 0)).toBe(false);
  });

  it("should keep the container's inherit alpha when merging a text", () => {
    const container = createContainer({ inherit_alpha: false, children: [ createText() ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.type).toBe("TYPE_TEXT");
    expect(merged.inherit_alpha).toBe(false);
  });

  it("should respect Don't Collapse and size or alignment differences", () => {
    const container = createContainer();
    expect(canCollapseWithParent(container, createText({ fixed: true }), 0)).toBe(false);
    expect(canCollapseWithParent(container, createText({ size: vector4(90, 40, 0, 0) }), 0)).toBe(false);
    expect(canCollapseWithParent(container, createText({ position: vector4(10, 0, 0, 0) }), 0)).toBe(false);
  });

  it("should tolerate small size and alignment differences", () => {
    const container = createContainer();
    const text = createText({ size: vector4(101.5, 38.6, 0, 0), position: vector4(1, -0.7, 0, 0) });
    expect(canCollapseWithParent(container, text, 0)).toBe(true);
  });

  it("should compare the displayed size of a scaled text", () => {
    const container = createContainer();
    const scaledText = createText({ size: vector4(200, 80, 0, 0), scale: vector4(0.5, 0.5, 1, 0) });
    const oversizedText = createText({ size: vector4(200, 80, 0, 0) });
    expect(canCollapseWithParent(container, scaledText, 0)).toBe(true);
    expect(canCollapseWithParent(container, oversizedText, 0)).toBe(false);
  });

  it("should take over the scale and size of the text", () => {
    const text = createText({ pivot: "PIVOT_W", position: vector4(-50, 0, 0, 0), size: vector4(200, 80, 0, 0), scale: vector4(0.5, 0.5, 1, 0) });
    const container = createContainer({ children: [ text ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.type).toBe("TYPE_TEXT");
    expect(merged.scale).toEqual(vector4(0.5, 0.5, 1, 0));
    expect(merged.size).toEqual(vector4(200, 80, 0, 0));
    expect(merged.position).toEqual(vector4(150, 300, 0, 0));
  });

  it("should not merge into a scaled container", () => {
    const container = createContainer({ scale: vector4(2, 2, 1, 0), children: [] });
    expect(canCollapseWithParent(container, createText(), 0)).toBe(false);
  });

  it("should not merge a scaled text that has siblings", () => {
    const text = createText({ size: vector4(200, 80, 0, 0), scale: vector4(0.5, 0.5, 1, 0) });
    const icon = createNode({ id: "icon", size: vector4(10, 10, 0, 0), texture: "ui/icon" });
    const container = createContainer({ children: [ text, icon ] });
    expect(canCollapseWithParent(container, text, 0)).toBe(false);
  });

  it("should keep the siblings in place when the pivot moves to the text", () => {
    const text = createText({ pivot: "PIVOT_W", position: vector4(-50, 0, 0, 0) });
    const icon = createNode({ id: "icon", size: vector4(10, 10, 0, 0), texture: "ui/icon", position: vector4(30, 5, 0, 0) });
    const container = createContainer({ children: [ text, icon ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.children?.[0].position).toEqual(vector4(80, 5, 0, 0));
  });

  it("should keep the positions of the text's own children", () => {
    const badge = createNode({ id: "badge", size: vector4(10, 10, 0, 0), texture: "ui/badge", position: vector4(20, 10, 0, 0) });
    const text = createText({ pivot: "PIVOT_W", position: vector4(-50, 0, 0, 0), children: [ badge ] });
    const container = createContainer({ children: [ text ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.children?.[0].id).toBe("badge");
    expect(merged.children?.[0].position).toEqual(vector4(20, 10, 0, 0));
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

  it("should not merge a sprite whose alpha would be lost", () => {
    const container = createContainer();
    const faded = createNode({ id: "sprite", texture: "ui/button", alpha: 0.5 });
    expect(canCollapseWithParent(container, faded, 0)).toBe(false);
    const fadedLikeParent = createNode({ id: "sprite", texture: "ui/button", alpha: 0.5 });
    expect(canCollapseWithParent(createContainer({ alpha: 0.5 }), fadedLikeParent, 0)).toBe(false);
    const notInheriting = createNode({ id: "sprite", texture: "ui/button", inherit_alpha: false });
    expect(canCollapseWithParent(container, notInheriting, 0)).toBe(false);
  });

  it("should merge an opaque sprite into a faded box, keeping the box's alpha", () => {
    const sprite = createNode({ id: "sprite", texture: "ui/button" });
    const container = createContainer({ alpha: 0.5, children: [ sprite ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.texture).toBe("ui/button");
    expect(merged.alpha).toBe(0.5);
  });

  it("should merge a covering colored box into an invisible container", () => {
    const colored = createNode({ id: "background", color: vector4(0.2, 0.4, 0.6, 1) });
    const container = createContainer({ children: [ colored ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.id).toBe("title");
    expect(merged.texture).toBeFalsy();
    expect(merged.visible).toBe(true);
    expect(merged.color).toEqual(vector4(0.2, 0.4, 0.6, 1));
    expect(merged.alpha).toBe(1);
    expect(merged.children ?? []).toHaveLength(0);
  });

  it("should move the colored box's children into the merged node", () => {
    const icon = createNode({ id: "icon", texture: "ui/icon", size: vector4(20, 20, 0, 0), position: vector4(10, 5, 0, 0) });
    const colored = createNode({ id: "background", children: [ icon ] });
    const container = createContainer({ children: [ colored ] });
    const [ merged ] = collapseGUINodes([ container ]);
    expect(merged.children?.map(child => child.id)).toEqual([ "icon" ]);
    expect(merged.children?.[0].parent).toBe("title");
  });

  it("should not merge a colored box into a visible, clipping or faded container", () => {
    const colored = createNode({ id: "background" });
    expect(canCollapseWithParent(createContainer({ visible: true }), colored, 0)).toBe(false);
    expect(canCollapseWithParent(createContainer({ clipping_mode: "CLIPPING_MODE_STENCIL" }), colored, 0)).toBe(false);
    expect(canCollapseWithParent(createContainer({ alpha: 0.5 }), colored, 0)).toBe(false);
  });

  it("should not merge a colored box that is not the first child or does not cover the container", () => {
    const colored = createNode({ id: "background" });
    const container = createContainer();
    expect(canCollapseWithParent(container, colored, 1)).toBe(false);
    const smaller = createNode({ id: "background", size: vector4(90, 40, 0, 0) });
    expect(canCollapseWithParent(container, smaller, 0)).toBe(false);
    const rotated = createNode({ id: "background", rotation: vector4(0, 0, 15, 0) });
    expect(canCollapseWithParent(container, rotated, 0)).toBe(false);
  });

  it("should not merge a faded colored box, whose alpha would pass to its siblings", () => {
    const container = createContainer();
    const faded = createNode({ id: "background", alpha: 0.7 });
    expect(canCollapseWithParent(container, faded, 0)).toBe(false);
    const notInheriting = createNode({ id: "background", inherit_alpha: false });
    expect(canCollapseWithParent(container, notInheriting, 0)).toBe(false);
  });

  it("should not merge a colored box marked to stay separate", () => {
    const colored = createNode({ id: "background", fixed: true });
    expect(canCollapseWithParent(createContainer(), colored, 0)).toBe(false);
  });

  it("should not merge a disabled sprite or a disabled invisible box, which would show up in the parent", () => {
    const container = createContainer();
    const sprite = createNode({ id: "sprite", texture: "ui/button", enabled: false });
    expect(canCollapseWithParent(container, sprite, 0)).toBe(false);
    const wrapper = createNode({ id: "wrapper", visible: false, texture: "", enabled: false });
    expect(canCollapseWithParent(container, wrapper, 0)).toBe(false);
  });

  it("should not merge a sprite that only roughly covers the box", () => {
    const sprite = createNode({ id: "sprite", texture: "ui/button", size: vector4(101, 40, 0, 0) });
    const container = createContainer({ children: [ sprite ] });
    expect(canCollapseWithParent(container, sprite, 0)).toBe(false);
  });
});
