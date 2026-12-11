/**
 * Handles individual atlas sprites: their settings, renaming, resizing and fixing.
 * @packageDocumentation
 */

import config from "config/config.json";
import { fitAtlas, fixSprite } from "utilities/atlas";
import { getPluginData, isFigmaComponent, isLayerAtlas, removePluginData, setPluginData } from "utilities/figma";
import { vector4 } from "utilities/math";
import { parseSpriteName } from "utilities/spriteName";
import { areSpriteSettingsDefault, completeSpriteSettings, pickSpriteSettings, resolveSpriteRename, resolveSpriteResize } from "utilities/spriteSettings";

const SPRITE_DEFAULT_SETTINGS: SpriteSettingsData = config.spriteDefaultSpecialValues;

/**
 * Determines whether the layer is a sprite component inside an atlas.
 * @param layer - The layer to check.
 * @returns True if the layer is an atlas sprite component, otherwise false.
 */
export function isAtlasSpriteComponent(layer: BaseNode): layer is ComponentNode {
  const { parent } = layer;
  return isFigmaComponent(layer) && !!parent && isLayerAtlas(parent);
}

/**
 * Reads the sprite settings, completed with the defaults.
 * @param sprite - The sprite component.
 * @returns The sprite settings.
 */
export function getSpriteSettings(sprite: ComponentNode): SpriteSettingsData {
  const storedSettings = getPluginData(sprite, "defoldSprite");
  return completeSpriteSettings(storedSettings, SPRITE_DEFAULT_SETTINGS);
}

/**
 * Determines whether the layer is an atlas sprite excluded from export.
 * @param layer - The layer to check.
 * @returns True if the sprite is excluded from export, otherwise false.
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
 * Converts the sprite component to the plugin sprite data shown in the UI.
 * @param sprite - The sprite component.
 * @returns The plugin sprite data.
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
 * Collects the sprite names of the other sprites in the same atlas.
 * @param sprite - The sprite component.
 * @returns The sibling sprite names.
 */
function collectSiblingSpriteNames(sprite: ComponentNode): string[] {
  const { parent } = sprite;
  const siblings = parent && isLayerAtlas(parent) ? parent.children.filter(child => child.id !== sprite.id) : [];
  return siblings.map(sibling => parseSpriteName(sibling.name));
}

/**
 * Renames the sprite when the requested name is valid and free in its atlas.
 * @param sprite - The sprite component.
 * @param requestedName - The requested sprite name.
 */
function tryRenameSprite(sprite: ComponentNode, requestedName: string) {
  const siblingSpriteNames = collectSiblingSpriteNames(sprite);
  const componentName = resolveSpriteRename(sprite.name, requestedName, siblingSpriteNames);
  if (componentName) {
    sprite.name = componentName;
  }
}

/**
 * Resizes the sprite and its content. Proportional resizes rescale the content (strokes and effects included);
 * other resizes stretch the content through scale constraints.
 * @param sprite - The sprite component.
 * @param size - The new whole-pixel size.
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
 * Stretches the sprite content to the new size, restoring the children's constraints afterwards.
 * @param sprite - The sprite component.
 * @param width - The new width.
 * @param height - The new height.
 */
function stretchSpriteContent(sprite: ComponentNode, width: number, height: number) {
  const constrainedChildren = sprite.children.filter(child => "constraints" in child) as (SceneNode & ConstraintMixin)[];
  const originalConstraints = constrainedChildren.map(child => child.constraints);
  constrainedChildren.forEach(child => { child.constraints = { horizontal: "SCALE", vertical: "SCALE" }; });
  sprite.resize(width, height);
  constrainedChildren.forEach((child, index) => { child.constraints = originalConstraints[index]; });
}

/**
 * Resizes the sprite when the requested size is valid and differs, then fits the atlas around it.
 * @param sprite - The sprite component.
 * @param requestedSize - The requested size (x is the width, y is the height).
 */
function tryResizeSprite(sprite: ComponentNode, requestedSize: Vector4) {
  const size = resolveSpriteResize(sprite, requestedSize);
  if (size) {
    resizeSpriteContent(sprite, size);
    tryFitSpriteAtlas(sprite);
  }
}

/**
 * Fits the atlas holding the sprite around its sprites.
 * @param sprite - The sprite component.
 */
function tryFitSpriteAtlas(sprite: ComponentNode) {
  const { parent } = sprite;
  if (parent && isLayerAtlas(parent)) {
    fitAtlas(parent);
  }
}

/**
 * Stores the sprite settings; settings equal to the defaults are removed instead.
 * @param sprite - The sprite component.
 * @param settings - The sprite settings.
 */
function saveSpriteSettings(sprite: ComponentNode, settings: SpriteSettingsData) {
  if (areSpriteSettingsDefault(settings, SPRITE_DEFAULT_SETTINGS)) {
    removePluginData(sprite, "defoldSprite");
  } else {
    setPluginData(sprite, { defoldSprite: settings });
  }
}

/**
 * Applies the plugin sprite data from the UI: renames, resizes and stores the settings.
 * @param sprite - The sprite component.
 * @param data - The plugin sprite data.
 */
export function updateSprite(sprite: ComponentNode, data: PluginSpriteData) {
  const settings = pickSpriteSettings(data);
  tryRenameSprite(sprite, data.name);
  tryResizeSprite(sprite, data.size);
  saveSpriteSettings(sprite, settings);
}

/**
 * Applies the shared settings edited for several sprites; null values are left as they are.
 * @param sprite - The sprite component.
 * @param data - The shared sprite settings.
 */
export function updateSpriteSharedSettings(sprite: ComponentNode, data: PluginSpritesData) {
  const currentSettings = getSpriteSettings(sprite);
  const exclude = data.exclude ?? currentSettings.exclude;
  const theme = data.theme ?? currentSettings.theme;
  const settings = { ...currentSettings, exclude, theme };
  saveSpriteSettings(sprite, settings);
}

/**
 * Fixes the sprites (name, locked content, trimmed to the visible area) and fits their atlases.
 * @param sprites - The sprite components.
 */
export function fixAtlasSprites(sprites: ComponentNode[]) {
  sprites.forEach(fixSprite);
  sprites.forEach(tryFitSpriteAtlas);
}
