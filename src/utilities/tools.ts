/**
 * Pure helpers for pinned tools and the tools on the current page.
 * @packageDocumentation
 */

import { PINNED_TOOLS_LIMIT } from "config/constants";

/**
 * Checks whether a tool is pinned.
 * @param pins - Pinned tools.
 * @param id - Tool id.
 * @returns Whether the tool is pinned.
 */
export function isToolPinned(pins: PinnedToolData[], id: ToolId): boolean {
  return pins.some(pin => pin.id === id);
}

/**
 * Checks whether no more tools can be pinned.
 * @param pins - Pinned tools.
 * @returns Whether the limit is reached.
 */
export function isPinLimitReached(pins: PinnedToolData[]): boolean {
  return pins.length >= PINNED_TOOLS_LIMIT;
}

/**
 * Unpins a pinned tool, or pins it last if the limit allows.
 * @param pins - Pinned tools.
 * @param tool - Tool to toggle.
 * @returns Next pinned tools.
 */
export function toggleToolPin(pins: PinnedToolData[], tool: PinnedToolData): PinnedToolData[] {
  if (isToolPinned(pins, tool.id)) {
    return pins.filter(pin => pin.id !== tool.id);
  }
  return isPinLimitReached(pins) ? pins : [ ...pins, tool ];
}

/**
 * Resolves the pinned tools of a UI mode.
 * @param pinnedTools - Pinned tools by mode.
 * @param mode - UI mode.
 * @returns Pinned tools of the mode.
 */
export function resolveModePins(pinnedTools: PinnedToolsData, mode: UIMode): PinnedToolData[] {
  return pinnedTools[mode] ?? [];
}

/**
 * Toggles a tool's pin in a UI mode.
 * @param pinnedTools - Pinned tools by mode.
 * @param mode - UI mode.
 * @param tool - Tool to toggle.
 * @returns Next pinned tools by mode.
 */
export function toggleModeToolPin(pinnedTools: PinnedToolsData, mode: UIMode, tool: PinnedToolData): PinnedToolsData {
  const pins = resolveModePins(pinnedTools, mode);
  const updatedPins = toggleToolPin(pins, tool);
  return { ...pinnedTools, [mode]: updatedPins };
}

/**
 * Adds or updates a tool of the current page.
 * @param tools - Tools on the page.
 * @param tool - Tool to add.
 * @returns Next tools on the page.
 */
export function registerPageTool(tools: PageToolsData, tool: PageToolData): PageToolsData {
  return { ...tools, [tool.id]: tool };
}

/**
 * Removes a tool of the current page, unless another component has registered the same tool since.
 * @param tools - Tools on the page.
 * @param id - Tool id.
 * @param ownerId - Id of the component that registered the tool.
 * @returns Next tools on the page.
 */
export function unregisterPageTool(tools: PageToolsData, id: ToolId, ownerId: string): PageToolsData {
  const isOwnTool = tools[id]?.ownerId === ownerId;
  const { [id]: _removedTool, ...remainingTools } = tools;
  return isOwnTool ? remainingTools : tools;
}

/**
 * Resolves how a pinned tool is shown: with its current label, and unavailable while it is disabled or not on the page.
 * @param pin - Pinned tool.
 * @param tools - Tools on the page.
 * @returns Pinned tool for the pinned bar.
 */
function resolvePinnedTool(pin: PinnedToolData, tools: PageToolsData): PinnedToolUIData {
  const { id, kind } = pin;
  const tool = tools[id];
  const label = tool?.label ?? pin.label;
  const isAvailable = !!tool && !tool.isDisabled;
  return { id, kind, label, isAvailable };
}

/**
 * Resolves how pinned tools are shown.
 * @param pins - Pinned tools.
 * @param tools - Tools on the page.
 * @returns Pinned tools for the pinned bar.
 */
export function resolvePinnedTools(pins: PinnedToolData[], tools: PageToolsData): PinnedToolUIData[] {
  return pins.map(pin => resolvePinnedTool(pin, tools));
}
