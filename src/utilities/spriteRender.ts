/**
 * Renders sprite images. Atlas sprites are exported exactly as they appear on the atlas page; text sprites, which have no stored image, are rendered in the text's own space.
 * A Figma export draws a layer with its rotation and flips, while the Defold node carries those as rotation and scale, so a flipped text rendered as seen would be flipped twice.
 * @packageDocumentation
 */

import { markTemporaryLayer } from "utilities/exportCopies";
import { isFigmaText } from "utilities/figma";
import { createIdentityTransform, isIdentityLinearTransform } from "utilities/transform";

/**
 * Checks whether a sprite layer is a rotated or flipped text.
 * @param layer - Sprite layer.
 * @returns Whether it must be rendered without its transform.
 */
function isTransformedTextSprite(layer: SceneNode): layer is TextNode {
  return isFigmaText(layer) && !isIdentityLinearTransform(layer.absoluteTransform);
}

/**
 * Creates a temporary, untransformed copy of a text on the current page.
 * @param layer - Rotated or flipped text.
 * @returns Copy.
 */
function createUntransformedTextCopy(layer: TextNode): TextNode {
  const copy = layer.clone();
  figma.currentPage.appendChild(copy);
  markTemporaryLayer(copy);
  copy.relativeTransform = createIdentityTransform();
  copy.visible = true;
  return copy;
}

/**
 * Renders a rotated or flipped text in its own space.
 * @param layer - Text.
 * @param settings - Export settings.
 * @returns Image bytes.
 */
async function renderUntransformedTextSprite(layer: TextNode, settings: ExportSettings): Promise<Uint8Array> {
  const copy = createUntransformedTextCopy(layer);
  try {
    const bytes = await copy.exportAsync(settings);
    return bytes;
  } finally {
    copy.remove();
  }
}

/**
 * Renders a sprite image.
 * @param layer - Sprite layer: atlas sprite component, text sprite or slice.
 * @param settings - Export settings.
 * @returns Image bytes.
 */
export async function renderSpriteImage(layer: SceneNode, settings: ExportSettings): Promise<Uint8Array> {
  const bytes = isTransformedTextSprite(layer) ? await renderUntransformedTextSprite(layer, settings) : await layer.exportAsync(settings);
  return bytes;
}
