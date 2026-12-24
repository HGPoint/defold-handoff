/**
 * Atlas sprite settings, renaming, resizing and fixing.
 * @packageDocumentation
 */

import config from "config/config.json";
import { fitAtlas, fixSprites } from "utilities/atlas";
import { getPluginData, isFigmaComponent, isFigmaRemoved, isLayerAtlas, removePluginData, setPluginData } from "utilities/figma";
import { vector4 } from "utilities/math";
import { parseSpriteName } from "utilities/spriteName";
import { areSpriteSettingsDefault, completeSpriteSettings, pickSpriteSettings, resolveSpriteRename, resolveSpriteResize } from "utilities/spriteSettings";

/**
 * Default sprite settings.
 */
const SPRITE_DEFAULT_SETTINGS: SpriteSettingsData = config.spriteDefaultSpecialValues;

/**
 * Checks whether a layer is a sprite component in an atlas.
 * @param layer - Layer to check.
 * @returns Whether the layer is an atlas sprite component.
 */
export function isAtlasSpriteComponent(layer: BaseNode): layer is ComponentNode {
  const { parent } = layer;
  return isFigmaComponent(layer) && !!parent && isLayerAtlas(parent);
}

/**
 * Reads sprite settings, filling in defaults.
 * @param sprite - Sprite component.
 * @returns Sprite settings.
 */
export function getSpriteSettings(sprite: ComponentNode): SpriteSettingsData {
  const storedSettings = getPluginData(sprite, "defoldSprite");
  return completeSpriteSettings(storedSettings, SPRITE_DEFAULT_SETTINGS);
}

/**
 * Checks whether a layer is an atlas sprite excluded from export.
 * @param layer - Layer to check.
 * @returns Whether the sprite is excluded from export.
 */
export function isSpriteExcluded(layer: SceneNode): boolean {
  let excluded = false;
  if (isAtlasSpriteComponent(layer)) {
    const settings = getSpriteSettings(layer);
    excluded = settings.exclude;
  }
  return excluded;
}

/**
 * Builds the sprite data shown in the UI.
 * @param sprite - Sprite component.
 * @returns Sprite data.
 */
export function convertSpriteToPluginSpriteData(sprite: ComponentNode): PluginSpriteData {
  const settings = getSpriteSettings(sprite);
  const { id, name: componentName, parent, width, height } = sprite;
  const name = parseSpriteName(componentName);
  const atlas = parent ? parent.name : "";
  const size = vector4(Math.round(width), Math.round(height), 0, 0);
  return { id, name, atlas, size, ...settings };
}

/**
 * Collects the names of the other sprites in the atlas.
 * @param sprite - Sprite component.
 * @returns Sprite names.
 */
function collectSiblingSpriteNames(sprite: ComponentNode): string[] {
  const { parent } = sprite;
  const siblings = parent && isLayerAtlas(parent) ? parent.children.filter(child => child.id !== sprite.id) : [];
  return siblings.map(sibling => parseSpriteName(sibling.name));
}

/**
 * Renames a sprite if the name is valid and free.
 * @param sprite - Sprite component.
 * @param requestedName - Requested sprite name.
 */
function tryRenameSprite(sprite: ComponentNode, requestedName: string) {
  const siblingSpriteNames = collectSiblingSpriteNames(sprite);
  const componentName = resolveSpriteRename(sprite.name, requestedName, siblingSpriteNames);
  if (componentName) {
    sprite.name = componentName;
  }
}

/**
 * Resizes a sprite and its content.
 * @param sprite - Sprite component.
 * @param size - New size in whole pixels.
 */
function resizeSpriteContent(sprite: ComponentNode, size: { width: number, height: number }) {
  const { width, height } = size;
  const widthFactor = width / sprite.width;
  const heightFactor = height / sprite.height;
  const isProportional = Math.abs(widthFactor - heightFactor) < 0.01;
  if (isProportional) {
    sprite.rescale(widthFactor);
    sprite.resizeWithoutConstraints(width, height);
  } else {
    stretchSpriteContent(sprite, width, height);
  }
}

/**
 * Stretches sprite content to a new size.
 * @param sprite - Sprite component.
 * @param width - New width.
 * @param height - New height.
 */
function stretchSpriteContent(sprite: ComponentNode, width: number, height: number) {
  const constrainedChildren = sprite.children.filter(child => "constraints" in child) as (SceneNode & ConstraintMixin)[];
  const originalConstraints = constrainedChildren.map(child => child.constraints);
  constrainedChildren.forEach(child => { child.constraints = { horizontal: "SCALE", vertical: "SCALE" }; });
  sprite.resize(width, height);
  constrainedChildren.forEach((child, index) => { child.constraints = originalConstraints[index]; });
}

/**
 * Resizes a sprite if the size is valid and changed, then fits its atlas.
 * @param sprite - Sprite component.
 * @param requestedSize - Requested size.
 */
function tryResizeSprite(sprite: ComponentNode, requestedSize: Vector4) {
  const size = resolveSpriteResize(sprite, requestedSize);
  if (size) {
    resizeSpriteContent(sprite, size);
    tryFitSpriteAtlas(sprite);
  }
}

/**
 * Fits the sprite's atlas.
 * @param sprite - Sprite component.
 */
function tryFitSpriteAtlas(sprite: ComponentNode) {
  const { parent } = sprite;
  if (parent && isLayerAtlas(parent)) {
    fitAtlas(parent);
  }
}

/**
 * Stores sprite settings, removing them if they are all defaults.
 * @param sprite - Sprite component.
 * @param settings - Sprite settings.
 */
function saveSpriteSettings(sprite: ComponentNode, settings: SpriteSettingsData) {
  if (areSpriteSettingsDefault(settings, SPRITE_DEFAULT_SETTINGS)) {
    removePluginData(sprite, "defoldSprite");
  } else {
    setPluginData(sprite, { defoldSprite: settings });
  }
}

/**
 * Applies UI edits to a sprite: name, size and settings.
 * @param sprite - Sprite component.
 * @param data - Edited sprite data.
 */
export function updateSprite(sprite: ComponentNode, data: PluginSpriteData) {
  const settings = pickSpriteSettings(data);
  tryRenameSprite(sprite, data.name);
  tryResizeSprite(sprite, data.size);
  saveSpriteSettings(sprite, settings);
}

/**
 * Applies settings edited across several sprites; null values are skipped.
 * @param sprite - Sprite component.
 * @param data - Shared settings.
 */
export function updateSpriteSharedSettings(sprite: ComponentNode, data: PluginSpritesData) {
  const currentSettings = getSpriteSettings(sprite);
  const exclude = data.exclude ?? currentSettings.exclude;
  const theme = data.theme ?? currentSettings.theme;
  const settings = { ...currentSettings, exclude, theme };
  saveSpriteSettings(sprite, settings);
}

/**
 * Fixes sprites and fits their atlases.
 * @param sprites - Sprite components.
 * @param reportProgress - Job progress reporter.
 * @returns Number of sprites whose own flip or rotation was moved to their contents.
 */
export async function fixAtlasSprites(sprites: ComponentNode[], reportProgress: JobProgressReporter): Promise<number> {
  const straightenedCount = await fixSprites(sprites, reportProgress);
  const remainingSprites = sprites.filter(sprite => !isFigmaRemoved(sprite));
  remainingSprites.forEach(tryFitSpriteAtlas);
  return straightenedCount;
}
