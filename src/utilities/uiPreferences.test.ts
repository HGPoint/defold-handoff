import { PINNED_TOOLS_LIMIT } from "config/constants";
import { areUIPreferencesChanged, collectUIPreferences, parseUIPreferences } from "utilities/uiPreferences";
import { describe, expect, it } from "vitest";

const PIN: PinnedToolData = { id: "exportGUI", label: "Export GUI", kind: "action" };
const EMPTY_PREFERENCES: UIPreferencesData = { collapsedSections: {}, pinnedTools: {} };

describe("uiPreferences", () => {
  it("should give empty preferences for missing or malformed data", () => {
    expect(parseUIPreferences(undefined)).toEqual(EMPTY_PREFERENCES);
    expect(parseUIPreferences("broken")).toEqual(EMPTY_PREFERENCES);
    expect(parseUIPreferences({ collapsedSections: [], pinnedTools: 1 })).toEqual(EMPTY_PREFERENCES);
  });

  it("should drop unknown keys, broken pins and pins over the limit", () => {
    const manyPins = Array.from({ length: PINNED_TOOLS_LIMIT + 2 }, () => PIN);
    const preferences = parseUIPreferences({
      collapsedSections: { slice9TrimCollapsed: false, mode: "designer", bundleExportCollapsed: "yes" },
      pinnedTools: { developer: [ PIN, { id: 1 }, null ], designer: manyPins, unknown: [ PIN ] },
    });
    expect(preferences.collapsedSections).toEqual({ slice9TrimCollapsed: false });
    expect(preferences.pinnedTools.developer).toEqual([ PIN ]);
    expect(preferences.pinnedTools.designer).toHaveLength(PINNED_TOOLS_LIMIT);
    expect(Object.keys(preferences.pinnedTools)).toEqual([ "developer", "designer" ]);
  });

  it("should collect only collapse flags that differ from the defaults", () => {
    const defaults = { slice9TrimCollapsed: true, bundleExportCollapsed: false };
    const state = { collapsed: true, slice9TrimCollapsed: false, bundleExportCollapsed: false, spriteToolsCollapsed: false };
    const preferences = collectUIPreferences(state, defaults, { developer: [ PIN ] });
    expect(preferences).toEqual({ collapsedSections: { slice9TrimCollapsed: false }, pinnedTools: { developer: [ PIN ] } });
  });

  it("should keep a valid panel height only", () => {
    expect(parseUIPreferences({ panelHeight: 820 }).panelHeight).toBe(820);
    expect(parseUIPreferences({ panelHeight: 20 }).panelHeight).toBeUndefined();
    expect(parseUIPreferences({ panelHeight: "820" }).panelHeight).toBeUndefined();
  });

  it("should detect changes, including after a round trip", () => {
    const preferences: UIPreferencesData = { collapsedSections: {}, pinnedTools: { developer: [ PIN ] } };
    expect(areUIPreferencesChanged(preferences, EMPTY_PREFERENCES)).toBe(true);
    expect(areUIPreferencesChanged(parseUIPreferences(preferences), preferences)).toBe(false);
  });
});
