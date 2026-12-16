/**
 * Pure helpers for sprite settings and names.
 * @packageDocumentation
 */

import { parseSpriteName } from "utilities/spriteName";

/**
 * Variant prefix of sprite component names.
 */
const SPRITE_VARIANT_PREFIX = "Sprite=";

/**
 * Characters not allowed in sprite names.
 */
const SPRITE_NAME_FORBIDDEN_CHARACTERS = /[,=]/g;

/**
 * Smallest sprite size.
 */
const MINIMUM_SPRITE_SIZE = 1;

/**
 * Removes the characters Figma does not allow in variant values and trims the name.
 * @param name - Requested sprite name.
 * @returns Sanitized sprite name.
 */
export function sanitizeSpriteName(name: string): string {
  const withoutForbiddenCharacters = name.replace(SPRITE_NAME_FORBIDDEN_CHARACTERS, "");
  return withoutForbiddenCharacters.trim();
}

/**
 * Replaces the sprite name in a component name, keeping other variant properties.
 * @param componentName - Current sprite component name.
 * @param spriteName - New sprite name.
 * @returns New sprite component name.
 */
export function replaceSpriteName(componentName: string, spriteName: string): string {
  const pairs = componentName.split(",");
  const trimmedPairs = pairs.map(pair => pair.trim());
  const spritePairIndex = trimmedPairs.findIndex(pair => pair.startsWith(SPRITE_VARIANT_PREFIX));
  let newComponentName = `${SPRITE_VARIANT_PREFIX}${spriteName}`;
  if (spritePairIndex !== -1) {
    const newPairs = trimmedPairs.map((pair, index) => index === spritePairIndex ? newComponentName : pair);
    newComponentName = newPairs.join(", ");
  }
  return newComponentName;
}

/**
 * Builds a renamed component name.
 * @param componentName - Current sprite component name.
 * @param requestedName - Requested sprite name.
 * @param siblingSpriteNames - Names of the other sprites in the same atlas.
 * @returns New name, or null if empty, unchanged or taken.
 */
export function resolveSpriteRename(componentName: string, requestedName: string, siblingSpriteNames: string[]): WithNull<string> {
  const spriteName = sanitizeSpriteName(requestedName);
  const currentSpriteName = parseSpriteName(componentName);
  const isAvailable = !!spriteName && spriteName !== currentSpriteName && !siblingSpriteNames.includes(spriteName);
  return isAvailable ? replaceSpriteName(componentName, spriteName) : null;
}

/**
 * Resolves the new sprite size for a resize request.
 * @param currentSize - Current size of the sprite.
 * @param requestedSize - Requested size (x is the width, y is the height).
 * @returns New whole-pixel size, or null when the size is too small or unchanged.
 */
export function resolveSpriteResize(currentSize: { width: number, height: number }, requestedSize: Vector4): WithNull<{ width: number, height: number }> {
  const width = Math.round(requestedSize.x);
  const height = Math.round(requestedSize.y);
  const currentWidth = Math.round(currentSize.width);
  const currentHeight = Math.round(currentSize.height);
  const isValid = width >= MINIMUM_SPRITE_SIZE && height >= MINIMUM_SPRITE_SIZE;
  const isChanged = width !== currentWidth || height !== currentHeight;
  return isValid && isChanged ? { width, height } : null;
}

/**
 * Scales the unchanged dimension to keep proportions.
 * @param previousSize - Size before the change.
 * @param nextSize - Size after the change.
 * @returns Proportional size.
 */
export function resolveProportionalSize(previousSize: Vector4, nextSize: Vector4): Vector4 {
  const widthChanged = previousSize.x !== nextSize.x;
  const heightChanged = previousSize.y !== nextSize.y;
  let proportionalSize = nextSize;
  if (widthChanged && !heightChanged && previousSize.x > 0) {
    const height = Math.round(nextSize.x * previousSize.y / previousSize.x);
    proportionalSize = { ...nextSize, y: height };
  } else if (heightChanged && !widthChanged && previousSize.y > 0) {
    const width = Math.round(nextSize.y * previousSize.x / previousSize.y);
    proportionalSize = { ...nextSize, x: width };
  }
  return proportionalSize;
}

/**
 * Gets a sprite's export name: its alias, or its name.
 * @param spriteName - Sprite name.
 * @param settings - Sprite settings, if any.
 * @returns Export name.
 */
export function resolveSpriteExportName(spriteName: string, settings?: WithNull<Partial<SpriteSettingsData>>): string {
  const alias = settings?.alias ? sanitizeSpriteName(settings.alias) : "";
  return alias || spriteName;
}

/**
 * Completes stored sprite settings with the defaults.
 * @param settings - Stored sprite settings, if any.
 * @param defaults - Default sprite settings.
 * @returns Complete sprite settings.
 */
export function completeSpriteSettings(settings: WithNull<Partial<SpriteSettingsData>>, defaults: SpriteSettingsData): SpriteSettingsData {
  return { ...defaults, ...settings };
}

/**
 * Picks the stored settings from the plugin sprite data.
 * @param data - Plugin sprite data.
 * @returns Sprite settings.
 */
export function pickSpriteSettings(data: SpriteSettingsData): SpriteSettingsData {
  const { alias, exclude, theme } = data;
  return { alias, exclude, theme };
}

/**
 * Checks whether the sprite settings equal the defaults (nothing needs to be stored).
 * @param settings - Sprite settings.
 * @param defaults - Default sprite settings.
 * @returns Whether the settings equal the defaults.
 */
export function areSpriteSettingsDefault(settings: SpriteSettingsData, defaults: SpriteSettingsData): boolean {
  return settings.alias === defaults.alias && settings.exclude === defaults.exclude && settings.theme === defaults.theme;
}
