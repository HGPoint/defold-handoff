/**
 * Pure helpers for the UI preferences kept between launches.
 * @packageDocumentation
 */

import { MINIMUM_PANEL_HEIGHT, PINNED_TOOLS_LIMIT } from "config/constants";

/**
 * Ending of every collapse flag's key.
 */
const COLLAPSE_KEY_SUFFIX = "Collapsed";

/**
 * UI modes that can have pinned tools.
 */
const PIN_MODES: UIMode[] = [ "developer", "designer", "game-designer", "maintenance" ];

/**
 * Checks whether a value is a plain object.
 * @param value - Value to check.
 * @returns Whether the value is an object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Checks whether a UI state key is a collapse flag.
 * @param key - UI state key.
 * @returns Whether the key is a collapse flag.
 */
function isCollapseKey(key: string): key is UICollapseKey {
  return key.endsWith(COLLAPSE_KEY_SUFFIX);
}

/**
 * Checks whether a stored value is a pinned tool.
 * @param value - Stored value.
 * @returns Whether the value is a pinned tool.
 */
function isPinnedToolData(value: unknown): value is PinnedToolData {
  return isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    (value.kind === "action" || value.kind === "section");
}

/**
 * Reads the stored collapse flags.
 * @param value - Stored value.
 * @returns Collapse flags.
 */
function parseCollapsedSections(value: unknown): CollapsedSectionsData {
  const entries = isRecord(value) ? Object.entries(value) : [];
  const flags = entries.filter(([ key, flag ]) => isCollapseKey(key) && typeof flag === "boolean");
  return Object.fromEntries(flags);
}

/**
 * Reads the stored pins of one UI mode.
 * @param value - Stored value.
 * @returns Pinned tools, within the limit.
 */
function parsePins(value: unknown): PinnedToolData[] {
  const pins = Array.isArray(value) ? value.filter(isPinnedToolData) : [];
  return pins.slice(0, PINNED_TOOLS_LIMIT);
}

/**
 * Reads the stored pins of every UI mode.
 * @param value - Stored value.
 * @returns Pinned tools by mode.
 */
function parsePinnedTools(value: unknown): PinnedToolsData {
  const storedPins = isRecord(value) ? value : {};
  const storedModes = PIN_MODES.filter(mode => mode in storedPins);
  const entries = storedModes.map(mode => [ mode, parsePins(storedPins[mode]) ]);
  return Object.fromEntries(entries);
}

/**
 * Reads the stored panel height.
 * @param value - Stored value.
 * @returns Panel height, or undefined for the default one.
 */
function parsePanelHeight(value: unknown): number | undefined {
  return typeof value === "number" && value >= MINIMUM_PANEL_HEIGHT ? value : undefined;
}

/**
 * Reads stored UI preferences, dropping anything missing or malformed.
 * @param value - Stored value.
 * @returns UI preferences.
 */
export function parseUIPreferences(value: unknown): UIPreferencesData {
  const preferences = isRecord(value) ? value : {};
  const collapsedSections = parseCollapsedSections(preferences.collapsedSections);
  const pinnedTools = parsePinnedTools(preferences.pinnedTools);
  const panelHeight = parsePanelHeight(preferences.panelHeight);
  return { collapsedSections, pinnedTools, panelHeight };
}

/**
 * Collects the collapse flags that differ from the defaults, so later changes of the defaults still apply.
 * @param state - UI state.
 * @param defaults - Default UI state.
 * @returns Changed collapse flags.
 */
function collectCollapsedSections(state: Partial<UIData>, defaults: Partial<UIData>): CollapsedSectionsData {
  const keys = Object.keys(state).filter(isCollapseKey);
  const changedKeys = keys.filter(key => !!state[key] !== !!defaults[key]);
  const entries = changedKeys.map(key => [ key, !!state[key] ]);
  return Object.fromEntries(entries);
}

/**
 * Collects the UI preferences to save.
 * @param state - UI state.
 * @param defaults - Default UI state.
 * @param pinnedTools - Pinned tools by mode.
 * @param panelHeight - Panel height, or undefined for the default one.
 * @returns UI preferences.
 */
export function collectUIPreferences(state: Partial<UIData>, defaults: Partial<UIData>, pinnedTools: PinnedToolsData, panelHeight?: number): UIPreferencesData {
  const collapsedSections = collectCollapsedSections(state, defaults);
  return { collapsedSections, pinnedTools, panelHeight };
}

/**
 * Checks whether UI preferences differ from the saved ones.
 * @param preferences - Current preferences.
 * @param savedPreferences - Saved preferences.
 * @returns Whether the preferences changed.
 */
export function areUIPreferencesChanged(preferences: UIPreferencesData, savedPreferences: UIPreferencesData): boolean {
  return JSON.stringify(preferences) !== JSON.stringify(savedPreferences);
}
