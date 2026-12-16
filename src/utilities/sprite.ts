/**
 * Collects the sprites used by exported layers.
 * @packageDocumentation
 */

import { findMainFigmaComponent, hasChildren, isFigmaBox, isFigmaComponentInstance, isLayerExportable, isLayerSprite, isVisible, resolveExportChildren } from "utilities/figma";
import { isUsedSlice9Layer } from "utilities/slice9";
import { runVariantPipeline } from "utilities/variantPipeline";

/**
 * Pipeline that collects used sprites from a layer and its variants.
 */
const USED_SPRITE_VARIANT_PIPELINE: VariantPipeline<ResourceVariantPipelineData, SpriteResourceData> = {
  process: extractSpriteData,
};

/**
 * Collects the sprites used by layers.
 * @param layers - Layers.
 * @param skipVariants - Whether to skip variants.
 * @returns Sprite ids.
 */
export async function extractUsedSpriteData(layers: Exclude<ExportableLayer, SliceLayer>[], skipVariants: boolean) {
  const result = [];
  for (const layer of layers) {
    const spriteData = await extractSpriteData({ layer, skipVariants });
    result.push(...spriteData);
  }
  return result;
}

/**
 * Collects the sprites used by a layer tree.
 * @param data - Layer and variant options.
 * @param spriteData - Sprites so far.
 * @returns Sprite ids.
 */
export async function extractSpriteData(data: ResourceVariantPipelineData, spriteData: SpriteResourceData = []) {
  const { layer, skipVariants } = data;
  if (isLayerExportable(layer)) {
    if ((isVisible(layer) || isUsedSlice9Layer(layer)) && await isLayerSprite(layer) && isFigmaComponentInstance(layer)) {
      const originalSprite = await findMainFigmaComponent(layer);
      if (originalSprite) {
        spriteData.push(originalSprite.id);
      }
    } else if (isFigmaBox(layer)) {
      if (hasChildren(layer)) {
        for (const child of resolveExportChildren(layer)) {
          await extractSpriteData({ layer: child, skipVariants }, spriteData);
        }
      }
      if (!skipVariants && isFigmaComponentInstance(layer)) {
        await runVariantPipeline(USED_SPRITE_VARIANT_PIPELINE, { layer, skipVariants: true }, spriteData);
      }
    }
  }
  return spriteData;
}

/**
 * Checks whether a sprite is larger than one pixel.
 * @param size - Sprite size.
 * @returns Whether it is meaningful.
 */
export function checkMeaningfulSpriteSize({ width, height }: { width: number, height: number }) {
  return width > 1 || height > 1;
}
