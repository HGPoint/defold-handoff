/**
 * Collects the fonts used by exported text.
 * @packageDocumentation
 */

import { hasChildren, isFigmaBox, isFigmaComponentInstance, isFigmaText, isLayerExportable, resolveExportChildren } from "utilities/figma";
import { generateFontPath } from "utilities/path";
import { PROJECT_CONFIG } from "utilities/projectSettings";
import { runVariantPipeline } from "utilities/variantPipeline";

/**
 * Matched project fonts by Figma font family.
 */
const FONT_CACHE: { [key: string]: WithNull<string> } = {};

/**
 * Pipeline that collects fonts from a layer and its variants.
 */
const FONT_VARIANT_PIPELINE: VariantPipeline<ResourceVariantPipelineData, FontData> = {
  process: extractFontData,
};

/**
 * Attempts to find a matching font family in the project configuration.
 * @param fontFamily - Font family to look for.
 * @returns Matching font family, or null.
 */
export function tryFindFont(fontFamily: string): WithNull<string> {
  if (FONT_CACHE[fontFamily]) {
    return FONT_CACHE[fontFamily];
  }
  const fontData = PROJECT_CONFIG.fontFamilies.find((projectFont) => fontFilter(projectFont, fontFamily));
  const font = fontData ? fontData.id : null;
  FONT_CACHE[fontFamily] = font;
  return font;
}

/**
 * Checks whether a font family matches a project font.
 * @param projectFont - Font family from the project configuration to check against.
 * @param fontFamily - Font family to look for.
 * @returns Whether it matches.
 */
function fontFilter(projectFont: ProjectFontData, fontFamily: string) {
  const normalizedProjectFont = projectFont.name.toLowerCase();
  const normalizedFontFamily = fontFamily.toLowerCase();
  return (
    normalizedProjectFont === normalizedFontFamily ||
    normalizedProjectFont.includes(normalizedFontFamily) ||
    normalizedFontFamily.includes(normalizedProjectFont)
  );
}

/**
 * Collects the fonts used by a layer tree.
 * @param data - Layer and variant options.
 * @param fontData - Fonts so far.
 * @returns Fonts.
 */
export async function extractFontData(data: ResourceVariantPipelineData, fontData: FontData = {}) {
  const { layer, skipVariants } = data;
  if (isLayerExportable(layer)) {
    if (isFigmaText(layer)) {
      for (const font of PROJECT_CONFIG.fontFamilies) {
        if (!fontData[font.name]) {
          const path = generateFontPath(font);
          fontData[font.name] = path;
        }
      }
    }
    if (isFigmaBox(layer)) {
      if (hasChildren(layer)) {
        const childrenData = await processChildrenFontData(layer, skipVariants);
        fontData = { ...fontData, ...childrenData };
      }
      if (!skipVariants && isFigmaComponentInstance(layer)) {
        const variantData = await runVariantPipeline(FONT_VARIANT_PIPELINE, { layer, skipVariants: true }, fontData);
        fontData = { ...fontData, ...variantData };
      }
    }
  }
  return fontData;
}

/**
 * Collects the fonts of a layer's children.
 * @param layer - Parent layer.
 * @param skipVariants - Whether to skip variants.
 * @returns Fonts.
 */
async function processChildrenFontData(layer: BoxLayer, skipVariants: boolean) {
  let fontData: FontData = {};
  for (const child of resolveExportChildren(layer)) {
    const data = { layer: child, skipVariants };
    const childData = await extractFontData(data);
    fontData = { ...fontData, ...childData };
  }
  return fontData;
}
