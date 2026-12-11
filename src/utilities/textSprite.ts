/**
 * Text layers exported as sprites: images of the text in the shared text atlas instead of live text.
 * @packageDocumentation
 */

import { getPluginData } from "utilities/figma";

/**
 * The name of the generated atlas holding the images of text layers exported as sprites.
 */
export const TEXT_SPRITES_ATLAS_NAME = "text_layers";

/**
 * Determines whether the text layer is exported as a sprite: when the export asks for all text as sprites,
 * or when the layer's own "Export as Sprite" setting is on.
 * @param layer - The text layer.
 * @param pluginDataKey - Which settings to read: the GUI node's or the game object's.
 * @param allTextAsSprites - Whether the export turns all text into sprites.
 * @returns True if the text is exported as a sprite, otherwise false.
 */
export function isTextExportedAsSprite(layer: TextNode, pluginDataKey: "defoldGUINode" | "defoldGameObject", allTextAsSprites: boolean = false): boolean {
  const pluginData = getPluginData(layer, pluginDataKey);
  return allTextAsSprites || !!pluginData?.text_as_sprite;
}
