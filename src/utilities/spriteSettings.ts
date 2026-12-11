/**
 * Pure helpers for atlas sprite settings: renaming, resizing and export names.
 * @packageDocumentation
 */

import { parseSpriteName } from "utilities/spriteName";

const SPRITE_VARIANT_PREFIX = "Sprite=";
const SPRITE_NAME_FORBIDDEN_CHARACTERS = /[,=]/g;
const MINIMUM_SPRITE_SIZE = 1;

/**
 * Removes the characters Figma does not allow in variant values and trims the name.
 * @param name - The requested sprite name.
 * @returns The sanitized sprite name.
 */
export function sanitizeSpriteName(name: string): string {
  const withoutForbiddenCharacters = name.replace(SPRITE_NAME_FORBIDDEN_CHARACTERS, "");
  return withoutForbiddenCharacters.trim();
}

/**
 * Replaces the sprite name in the sprite component name, keeping any other variant properties.
 * @param componentName - The current sprite component name.
 * @param spriteName - The new sprite name.
 * @returns The new sprite component name.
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
 * Resolves the new sprite component name for a rename request.
 * @param componentName - The current sprite component name.
 * @param requestedName - The requested sprite name.
 * @param siblingSpriteNames - The names of the other sprites in the same atlas.
 * @returns The new component name, or null when the name is empty, unchanged or already taken in the atlas.
 */
export function resolveSpriteRename(componentName: string, requestedName: string, siblingSpriteNames: string[]): WithNull<string> {
  const spriteName = sanitizeSpriteName(requestedName);
  const currentSpriteName = parseSpriteName(componentName);
  const isAvailable = !!spriteName && spriteName !== currentSpriteName && !siblingSpriteNames.includes(spriteName);
  return isAvailable ? replaceSpriteName(componentName, spriteName) : null;
}

/**
 * Resolves the new sprite size for a resize request.
 * @param currentSize - The current size of the sprite.
 * @param requestedSize - The requested size (x is the width, y is the height).
 * @returns The new whole-pixel size, or null when the size is too small or unchanged.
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
 * Keeps the proportions of a size when only one of its dimensions was changed.
 * @param previousSize - The size before the change.
 * @param nextSize - The size after the change.
 * @returns The size with the unchanged dimension scaled to keep the previous proportions.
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
 * Resolves the name a sprite is exported and referenced by: its alias when set, otherwise its sprite name.
 * @param spriteName - The sprite name.
 * @param settings - The sprite settings, if any.
 * @returns The export name.
 */
export function resolveSpriteExportName(spriteName: string, settings?: WithNull<Partial<SpriteSettingsData>>): string {
  const alias = settings?.alias ? sanitizeSpriteName(settings.alias) : "";
  return alias || spriteName;
}

/**
 * Completes stored sprite settings with the defaults.
 * @param settings - The stored sprite settings, if any.
 * @param defaults - The default sprite settings.
 * @returns The complete sprite settings.
 */
export function completeSpriteSettings(settings: WithNull<Partial<SpriteSettingsData>>, defaults: SpriteSettingsData): SpriteSettingsData {
  return { ...defaults, ...settings };
}

/**
 * Picks the stored settings from the plugin sprite data.
 * @param data - The plugin sprite data.
 * @returns The sprite settings.
 */
export function pickSpriteSettings(data: SpriteSettingsData): SpriteSettingsData {
  const { alias, exclude, theme } = data;
  return { alias, exclude, theme };
}

/**
 * Determines whether the sprite settings equal the defaults (nothing needs to be stored).
 * @param settings - The sprite settings.
 * @param defaults - The default sprite settings.
 * @returns True if the settings equal the defaults, otherwise false.
 */
export function areSpriteSettingsDefault(settings: SpriteSettingsData, defaults: SpriteSettingsData): boolean {
  return settings.alias === defaults.alias && settings.exclude === defaults.exclude && settings.theme === defaults.theme;
}
