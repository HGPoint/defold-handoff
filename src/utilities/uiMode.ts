/**
 * UI mode checks, shared by the plugin and the UI.
 * @packageDocumentation
 */

/**
 * Checks whether the UI mode is "developer".
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is "developer".
 */
export function isUIModeDeveloper(mode: string): mode is "developer" {
  return mode === "developer";
}

/**
 * Checks whether the UI mode is "designer".
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is "designer".
 */
export function isUIModeDesigner(mode: string): mode is "designer" {
  return mode === "designer";
}

/**
 * Checks whether the UI mode is "game designer".
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is "game designer".
 */
export function isUIModeGameDesigner(mode: string): mode is "game-designer" {
  return mode === "game-designer";
}

/**
 * Checks whether the UI mode is "maintenance".
 * @param mode - UI mode to check.
 * @returns Whether the UI mode is "maintenance".
 */
export function isUIModeMaintenance(mode: string): mode is "maintenance" {
  return mode === "maintenance";
}

/**
 * Retrieves the current UI mode.
 * @returns Current UI mode.
 */
export function getCurrentUIMode(): string {
  return figma.command;
}

/**
 * Checks whether the current UI mode is "developer".
 * @returns Whether the current UI mode is "developer".
 */
export function isCurrentUIModeDeveloper(): boolean {
  const mode = getCurrentUIMode();
  return isUIModeDeveloper(mode);
}

/**
 * Checks whether the current UI mode is "designer".
 * @returns Whether the current UI mode is "designer".
 */
export function isCurrentUIModeDesigner(): boolean {
  const mode = getCurrentUIMode();
  return isUIModeDesigner(mode);
}

/**
 * Checks whether the current UI mode is "game designer".
 * @returns Whether the current UI mode is "game designer".
 */
export function isCurrentUIModeGameDesigner(): boolean {
  const mode = getCurrentUIMode();
  return isUIModeGameDesigner(mode);
}

/**
 * Checks whether the current UI mode is "maintenance".
 * @returns Whether the current UI mode is "maintenance".
 */
export function isCurrentUIModeMaintenance(): boolean {
  const mode = getCurrentUIMode();
  return isUIModeMaintenance(mode);
}
