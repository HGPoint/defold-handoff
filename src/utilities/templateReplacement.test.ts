import config from "config/config.json";
import { toFigmaNodeId } from "utilities/figma";
import { canSwitchTemplateToReplacement, formatTemplateExportTime, formatTemplatesWrittenMessage, mirrorTemplateReplacement, resolveBundleGUIPackOptions, switchTemplateToReplacement } from "utilities/templateReplacement";
import { describe, expect, it } from "vitest";

function createData(overrides: Partial<PluginGUINodeData> = {}): PluginGUINodeData {
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues,
    id: "button",
    type: "TYPE_BOX",
    figma_node_id: toFigmaNodeId("1:1"),
    figma_node_type: "COMPONENT",
    ...overrides,
  } as PluginGUINodeData;
}

describe("mirrorTemplateReplacement", () => {
  it("should mirror the template name and path into the replacement", () => {
    const data = mirrorTemplateReplacement(createData({ template: true, template_name: "big_button", template_path: "/main/ui" }));
    expect(data.replace_template_name).toBe("big_button");
    expect(data.replace_template_path).toBe("/main/ui");
  });

  it("should mirror an empty template path, so the reference points at the project root like the exported file", () => {
    const data = mirrorTemplateReplacement(createData({ template: true, template_name: "big_button", template_path: "" }));
    expect(data.replace_template_path).toBe("");
  });

  it("should fall back to the node id for the name", () => {
    const data = mirrorTemplateReplacement(createData({ template: true, template_name: "" }));
    expect(data.replace_template_name).toBe("button");
  });

  it("should leave the replacement alone once the node references the template", () => {
    const data = mirrorTemplateReplacement(createData({ template: true, replace_template: true, replace_template_name: "custom" }));
    expect(data.replace_template_name).toBe("custom");
  });

  it("should leave nodes that are not templates alone", () => {
    const original = createData({ replace_template_name: "" });
    expect(mirrorTemplateReplacement(original)).toBe(original);
  });
});

describe("switchTemplateToReplacement", () => {
  it("should turn an exported template into a reference to its file", () => {
    const data = switchTemplateToReplacement(createData({ template: true, template_name: "card", template_path: "/main/ui" }));
    expect(data.template).toBe(false);
    expect(data.replace_template).toBe(true);
    expect(data.replace_template_name).toBe("card");
    expect(data.replace_template_path).toBe("/main/ui");
  });

  it("should only switch exported templates", () => {
    expect(canSwitchTemplateToReplacement(createData())).toBe(false);
    expect(canSwitchTemplateToReplacement(createData({ template: true }))).toBe(true);
    expect(canSwitchTemplateToReplacement(createData({ template: true, replace_template: true }))).toBe(false);
  });
});

describe("formatting", () => {
  it("should format the export time", () => {
    expect(formatTemplateExportTime("2026-12-11T17:05:00")).toBe("11 Dec 2026, 17:05");
    expect(formatTemplateExportTime("not a date")).toBe("");
  });

  it("should describe written templates", () => {
    expect(formatTemplatesWrittenMessage("Bundle exported", 1)).toBe("Bundle exported with 1 template file");
    expect(formatTemplatesWrittenMessage("GUI exported", 3)).toBe("GUI exported with 3 template files");
  });
});

describe("resolveBundleGUIPackOptions", () => {
  it("should map the bundle options to GUI pack options", () => {
    const options = { includeAtlases: true, usedSpritesOnly: false, vectorsAsSprites: false, writeTemplateFiles: false, textAsSprites: true, collapseTemplates: false };
    expect(resolveBundleGUIPackOptions(options)).toEqual({ textAsSprites: true, collapseTemplates: false, collapseEmpty: false, skipTemplateFiles: true });
  });
});
