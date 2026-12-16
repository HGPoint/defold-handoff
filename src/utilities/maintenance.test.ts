import { toFigmaNodeId } from "utilities/figma";
import { buildMaintenanceReport, findLeftovers, formatPluginDataValue, formatSettingName, hasBothNodeData, isUnusedAtlas, resolvePluginDataLabel } from "utilities/maintenance";
import { describe, expect, it } from "vitest";

function createRecord(overrides: Partial<MaintenanceNodeRecord> = {}): MaintenanceNodeRecord {
  return {
    id: toFigmaNodeId("1:1"),
    name: "layer",
    pageName: "Page 1",
    keys: [],
    isComponentSet: false,
    isAtlasSpriteComponent: false,
    isInSlice9Placeholder: false,
    isSection: false,
    atlasInstanceCount: 0,
    ...overrides,
  };
}

describe("labels and values", () => {
  it("should name known data, override copies and unknown data", () => {
    expect(resolvePluginDataLabel("defoldGUINode")).toBe("GUI node settings");
    expect(resolvePluginDataLabel("defoldGUINodeOverride-1:2")).toBe("Instance override copy");
    expect(resolvePluginDataLabel("defoldLegacy")).toBe("defoldLegacy");
  });

  it("should pretty-print JSON values and keep other values", () => {
    expect(formatPluginDataValue("{\"a\":1}")).toBe("{\n  \"a\": 1\n}");
    expect(formatPluginDataValue("true")).toBe("true");
    expect(formatPluginDataValue("not json")).toBe("not json");
  });

  it("should format setting names", () => {
    expect(formatSettingName("size_mode")).toBe("size mode");
  });
});

describe("findLeftovers", () => {
  it("should keep data that is in use", () => {
    expect(findLeftovers(createRecord({ keys: [ "defoldGUINode" ] }))).toEqual([]);
    expect(findLeftovers(createRecord({ keys: [ "defoldSprite" ], isAtlasSpriteComponent: true }))).toEqual([]);
    expect(findLeftovers(createRecord({ keys: [ "defoldAtlas" ], isComponentSet: true }))).toEqual([]);
  });

  it("should find misplaced and unknown data", () => {
    const record = createRecord({ keys: [ "defoldSprite", "defoldSlice9", "defoldAtlas", "defoldSection", "defoldOld" ] });
    const leftovers = findLeftovers(record);
    expect(leftovers.map(leftover => leftover.key)).toEqual([ "defoldSprite", "defoldSlice9", "defoldAtlas", "defoldSection", "defoldOld" ]);
  });
});

describe("issues", () => {
  it("should find layers with both GUI node and game object settings", () => {
    expect(hasBothNodeData({ keys: [ "defoldGUINode", "defoldGameObject" ] })).toBe(true);
    expect(hasBothNodeData({ keys: [ "defoldGUINode" ] })).toBe(false);
  });

  it("should find atlases without instances", () => {
    expect(isUnusedAtlas(createRecord({ keys: [ "defoldAtlas" ], isComponentSet: true, atlasInstanceCount: 0 }))).toBe(true);
    expect(isUnusedAtlas(createRecord({ keys: [ "defoldAtlas" ], isComponentSet: true, atlasInstanceCount: 3 }))).toBe(false);
  });

  it("should build the report", () => {
    const records = [
      createRecord({ id: toFigmaNodeId("1"), keys: [ "defoldGUINode", "defoldGameObject" ] }),
      createRecord({ id: toFigmaNodeId("2"), keys: [ "defoldAtlas" ], isComponentSet: true }),
      createRecord({ id: toFigmaNodeId("3"), keys: [ "defoldSprite" ] }),
    ];
    const report = buildMaintenanceReport("UI", records, 2, []);
    expect(report.pageName).toBe("UI");
    expect(report.scannedCount).toBe(3);
    expect(report.bothNodeData.map(item => item.id)).toEqual([ "1" ]);
    expect(report.unusedAtlases.map(item => item.id)).toEqual([ "2" ]);
    expect(report.leftovers.map(item => item.id)).toEqual([ "3" ]);
    expect(report.orphanOverrideCount).toBe(2);
  });
});
