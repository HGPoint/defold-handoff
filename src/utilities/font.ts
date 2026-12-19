/**
 * Collects the fonts used by exported text.
 * @packageDocumentation
 */

import { isFigmaText } from "utilities/figma";
import { generateFontPath } from "utilities/path";
import { PROJECT_CONFIG } from "utilities/projectSettings";

/**
 * Matched project fonts by Figma font family.
 */
const FONT_CACHE: { [key: string]: WithNull<string> } = {};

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
 * Collects the fonts of one layer: every project font once a text is found.
 * @param layer - Layer.
 * @param fontData - Fonts so far.
 * @returns Fonts.
 */
export function collectLayerFontData(layer: SceneNode, fontData: FontData): FontData {
  if (isFigmaText(layer)) {
    for (const font of PROJECT_CONFIG.fontFamilies) {
      if (!fontData[font.name]) {
        const path = generateFontPath(font);
        fontData[font.name] = path;
      }
    }
  }
  return fontData;
}
