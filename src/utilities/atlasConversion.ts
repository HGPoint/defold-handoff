/**
 * Converts atlas and sprite layers into Defold properties.
 * @packageDocumentation
 */

import { injectAtlasDefaults, injectSpriteDefaults } from "utilities/defaults";
import { getPluginData, isFigmaComponent, isFigmaText } from "utilities/figma";
import { resolveSpriteExportName } from "utilities/spriteSettings";

/**
 * Builds Defold atlas properties.
 * @returns Atlas properties.
 */
export function convertAtlasData(): AtlasDefoldData {
  const defaults = injectAtlasDefaults();
  return {
    ...defaults,
  };
}

/**
 * Builds Defold atlas image properties.
 * @returns Image properties.
 */
export function convertSpriteData(): SpriteDefoldData {
  const defaults = injectSpriteDefaults();
  return {
    ...defaults,
  };
}

/**
 * Gets the name a sprite is exported under.
 * @param layer - Sprite layer.
 * @returns Sprite export name.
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

/**
 * Gets a sprite component's export name, including its alias and theme.
 * @param layer - Sprite component.
 * @returns Export name.
 */
function convertComponentSpriteName(layer: ComponentNode) {
  const spriteName = convertRegularSpriteName(layer);
  const settings = getPluginData(layer, "defoldSprite");
  return resolveSpriteExportName(spriteName, settings);
}

/**
 * Gets a text sprite name from the layer name and text.
 * @param layer - Text layer.
 * @returns Sprite name.
 */
function convertTextSpriteName(layer: TextNode) {
  const suffix = layer.characters
    .replace(/[<>:"/\\|?*]/g, "")
    .substring(0, 25)
    .trim()
    .replace(/\s+/g, "-");
  return `${layer.name}_${suffix}`;
}

/**
 * Gets a sprite name from its variant name.
 * @param layer - Sprite layer.
 * @returns Sprite name.
 */
function convertRegularSpriteName(layer: SceneNode) {
  return layer.name.replace("Sprite=", "");
}
