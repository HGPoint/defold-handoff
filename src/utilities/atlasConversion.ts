/**
 * Handles atlas data conversion from Figma into Defold-like properties.
 * @packageDocumentation
 */

import { injectAtlasDefaults, injectSpriteDefaults } from "utilities/defaults";
import { getPluginData, isFigmaComponent, isFigmaText } from "utilities/figma";
import { resolveSpriteExportName } from "utilities/spriteSettings";

/**
 * Converts the atlas to a Defold-like data.
 * @returns Converted atlas data.
 */
export function convertAtlasData(): AtlasDefoldData {
  const defaults = injectAtlasDefaults();
  return {
    ...defaults,
  };
}

/**
 * Converts the sprite to a Defold-like data.
 * @returns Converted sprite data.
 */
export function convertSpriteData(): SpriteDefoldData {
  const defaults = injectSpriteDefaults();
  return {
    ...defaults,
  };
}

/**
 * Converts the layer name to the name the sprite is exported and referenced by.
 * Sprite components use their alias when it is set.
 * @param layer - The sprite layer.
 * @returns The sprite export name.
 */
export function convertSpriteName(layer: SceneNode): string {
  let spriteName: string;
  if (isFigmaText(layer)) {
    spriteName = convertTextSpriteName(layer);
  } else if (isFigmaComponent(layer)) {
    spriteName = convertComponentSpriteName(layer);
  } else {
    spriteName = convertRegularSpriteName(layer);
  }
  return spriteName;
}

function convertComponentSpriteName(layer: ComponentNode) {
  const spriteName = convertRegularSpriteName(layer);
  const settings = getPluginData(layer, "defoldSprite");
  return resolveSpriteExportName(spriteName, settings);
}

function convertTextSpriteName(layer: TextNode) {
  const suffix = layer.characters
    .replace(/[<>:"/\\|?*]/g, "")
    .substring(0, 25)
    .trim()
    .replace(/\s+/g, "-");
  return `${layer.name}_${suffix}`;
}

function convertRegularSpriteName(layer: SceneNode) {
  return layer.name.replace("Sprite=", "");
}
