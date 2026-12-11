/**
 * Pure helpers for naming sprite instances after the sprites of their source atlases.
 * @packageDocumentation
 */

const SPRITE_VARIANT_PROPERTY = "Sprite";
const VARIANT_PAIR_SEPARATOR = ",";
const VARIANT_VALUE_SEPARATOR = "=";

/**
 * Splits a variant property pair (`Key=Value`) into its trimmed key and value.
 * @param pair - The variant property pair.
 * @returns The key and the value; the value is null when the pair has no separator.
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
 * Parses the sprite name from the name of a sprite component (an atlas variant).
 * Sprite components are named `Sprite=<name>`; a component with several variant properties (`Sprite=<name>, Other=<value>`) is supported too.
 * @param componentName - The name of the sprite component.
 * @returns The sprite name: the `Sprite` value, otherwise the value of the first property, otherwise the whole name.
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
 * Determines whether the sprite instance still has the name Figma gave it on creation: the name of the atlas (component set) or of the sprite component.
 * Instances that were renamed by hand are left alone.
 * @param instanceName - The current name of the sprite instance.
 * @param atlasName - The name of the atlas the sprite belongs to.
 * @param componentName - The name of the sprite component.
 * @returns True if the instance has its default name, otherwise false.
 */
export function hasDefaultSpriteInstanceName(instanceName: string, atlasName: string, componentName: string): boolean {
  return instanceName === atlasName || instanceName === componentName;
}

/**
 * Determines whether the sprite instance name differs from the sprite name.
 * @param instanceName - The current name of the sprite instance.
 * @param spriteName - The sprite name.
 * @returns True if the instance should be renamed to the sprite name, otherwise false.
 */
export function shouldRenameToSpriteName(instanceName: string, spriteName: string): boolean {
  return !!spriteName && instanceName !== spriteName;
}
