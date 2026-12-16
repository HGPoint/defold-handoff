/**
 * Text layers exported as sprite images in the shared text atlas.
 * @packageDocumentation
 */

import { getPluginData } from "utilities/figma";

/**
 * The name of the generated atlas holding the images of text layers exported as sprites.
 */
export const TEXT_SPRITES_ATLAS_NAME = "text_layers";

/**
 * Checks whether a text layer exports as a sprite.
 * @param layer - Text layer.
 * @param pluginDataKey - Settings to read: GUI node or game object.
 * @param allTextAsSprites - Whether the export turns all text into sprites.
 * @returns Whether the text is exported as a sprite.
 */
export function isTextExportedAsSprite(layer: TextNode, pluginDataKey: "defoldGUINode" | "defoldGameObject", allTextAsSprites: boolean = false): boolean {
  const pluginData = getPluginData(layer, pluginDataKey);
  return allTextAsSprites || !!pluginData?.text_as_sprite;
}
