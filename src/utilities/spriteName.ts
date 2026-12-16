/**
 * Pure helpers for sprite names.
 * @packageDocumentation
 */

/**
 * Variant property holding the sprite name.
 */
const SPRITE_VARIANT_PROPERTY = "Sprite";

/**
 * Separator between variant properties.
 */
const VARIANT_PAIR_SEPARATOR = ",";

/**
 * Separator between a variant property and its value.
 */
const VARIANT_VALUE_SEPARATOR = "=";

/**
 * Splits a variant property pair (`Key=Value`) into its trimmed key and value.
 * @param pair - Variant property pair.
 * @returns Key and the value; the value is null when the pair has no separator.
 */
function splitVariantPair(pair: string): { key: string, value: WithNull<string> } {
  const separatorIndex = pair.indexOf(VARIANT_VALUE_SEPARATOR);
  if (separatorIndex === -1) {
    return { key: pair.trim(), value: null };
  }
  const key = pair.slice(0, separatorIndex).trim();
  const value = pair.slice(separatorIndex + 1).trim();
  return { key, value };
}

/**
 * Gets a sprite name from a component name.
 * @param componentName - Name of the sprite component.
 * @returns Sprite value, else the first value, else the whole name.
 */
export function parseSpriteName(componentName: string): string {
  const pairs = componentName.split(VARIANT_PAIR_SEPARATOR);
  const variants = pairs.map(splitVariantPair);
  const spriteVariant = variants.find(variant => variant.key === SPRITE_VARIANT_PROPERTY && !!variant.value);
  const [ firstVariant ] = variants;
  let spriteName = componentName.trim();
  if (spriteVariant?.value) {
    spriteName = spriteVariant.value;
  } else if (firstVariant?.value) {
    spriteName = firstVariant.value;
  }
  return spriteName;
}

/**
 * Checks whether a sprite instance still has the name Figma gave it.
 * @param instanceName - Current name of the sprite instance.
 * @param atlasName - Name of the atlas the sprite belongs to.
 * @param componentName - Name of the sprite component.
 * @returns Whether the instance has its default name.
 */
export function hasDefaultSpriteInstanceName(instanceName: string, atlasName: string, componentName: string): boolean {
  return instanceName === atlasName || instanceName === componentName;
}

/**
 * Checks whether the sprite instance name differs from the sprite name.
 * @param instanceName - Current name of the sprite instance.
 * @param spriteName - Sprite name.
 * @returns Whether the instance should be renamed to the sprite name.
 */
export function shouldRenameToSpriteName(instanceName: string, spriteName: string): boolean {
  return !!spriteName && instanceName !== spriteName;
}
