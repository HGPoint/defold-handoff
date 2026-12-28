import { PINNED_TOOLS_LIMIT } from "config/constants";
import { isPinLimitReached, registerPageTool, resolveModePins, resolvePinnedTools, toggleModeToolPin, toggleToolPin, unregisterPageTool } from "utilities/tools";
import { describe, expect, it } from "vitest";

const EXPORT_PIN: PinnedToolData = { id: "exportGUI", label: "Export GUI", kind: "action" };
const TRIM_PIN: PinnedToolData = { id: "slice9TrimSection", label: "Slice 9 Trim", kind: "section" };
const FULL_ACTIONS: PluginRequestAction[] = [ "copyGUI", "fixGUI", "createAtlas", "fitAtlases", "copyAtlases" ];
const FULL_PINS = FULL_ACTIONS.map((id): PinnedToolData => ({ id, label: id, kind: "action" }));

function createPageTool(pin: PinnedToolData, ownerId: string, isDisabled = false): PageToolData {
  return { ...pin, ownerId, isDisabled, onRun: () => undefined };
}

describe("tools", () => {
  it("should pin a tool last and unpin it", () => {
    const pins = toggleToolPin([ EXPORT_PIN ], TRIM_PIN);
    expect(pins).toEqual([ EXPORT_PIN, TRIM_PIN ]);
    expect(toggleToolPin(pins, EXPORT_PIN)).toEqual([ TRIM_PIN ]);
  });

  it("should not pin over the limit, but still unpin", () => {
    expect(FULL_PINS).toHaveLength(PINNED_TOOLS_LIMIT);
    expect(isPinLimitReached(FULL_PINS)).toBe(true);
    expect(toggleToolPin(FULL_PINS, EXPORT_PIN)).toBe(FULL_PINS);
    expect(toggleToolPin(FULL_PINS, FULL_PINS[0])).toHaveLength(PINNED_TOOLS_LIMIT - 1);
  });

  it("should keep pins of other modes", () => {
    const pinnedTools = toggleModeToolPin({ designer: [ TRIM_PIN ] }, "developer", EXPORT_PIN);
    expect(pinnedTools).toEqual({ designer: [ TRIM_PIN ], developer: [ EXPORT_PIN ] });
    expect(resolveModePins(pinnedTools, "game-designer")).toEqual([]);
  });

  it("should keep a tool that another page registered before the old page was destroyed", () => {
    const oldTool = createPageTool(EXPORT_PIN, "old");
    const newTool = createPageTool(EXPORT_PIN, "new");
    const oldTools = registerPageTool({}, oldTool);
    const tools = registerPageTool(oldTools, newTool);
    expect(unregisterPageTool(tools, "exportGUI", "old")).toEqual({ exportGUI: newTool });
    expect(unregisterPageTool(tools, "exportGUI", "new")).toEqual({});
  });

  it("should use the page's label, and mark missing and disabled tools unavailable", () => {
    const pageTool = createPageTool({ ...EXPORT_PIN, label: "Export GUIs" }, "page");
    const disabledTool = createPageTool(EXPORT_PIN, "page", true);
    expect(resolvePinnedTools([ EXPORT_PIN, TRIM_PIN ], { exportGUI: pageTool })).toEqual([
      { ...EXPORT_PIN, label: "Export GUIs", isAvailable: true },
      { ...TRIM_PIN, isAvailable: false },
    ]);
    expect(resolvePinnedTools([ EXPORT_PIN ], { exportGUI: disabledTool })[0].isAvailable).toBe(false);
  });
});
