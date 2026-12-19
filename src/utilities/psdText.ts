/**
 * Converts Figma text layers into Photoshop text layers.
 * @packageDocumentation
 */

import { vector4 } from "utilities/math";

/**
 * Photoshop paragraph alignment by Figma horizontal alignment.
 */
const PSD_JUSTIFICATIONS: Record<PSDTextSource["horizontalAlignment"], "left" | "center" | "right" | "justify-left"> = {
  LEFT: "left",
  CENTER: "center",
  RIGHT: "right",
  JUSTIFIED: "justify-left",
};

/**
 * Photoshop font caps by Figma text case: 1 is small caps, 2 is all caps.
 */
const PSD_FONT_CAPS: Partial<Record<TextCase, number>> = {
  UPPER: 2,
  SMALL_CAPS: 1,
  SMALL_CAPS_FORCED: 1,
};

/**
 * Text color used when a segment has no solid fill.
 */
const PSD_FALLBACK_TEXT_COLOR = { r: 0, g: 0, b: 0 };

/**
 * Guesses a font's PostScript name from its family and style, which Figma does not expose. Photoshop substitutes a font it cannot find and keeps the name.
 * @param family - Font family.
 * @param style - Font style.
 * @returns PostScript name, e.g. "Roboto-Bold".
 */
export function resolvePSDFontName(family: string, style: string): string {
  const compactFamily = family.replace(/\s+/g, "");
  const compactStyle = style.replace(/\s+/g, "");
  return `${compactFamily}-${compactStyle}`;
}

/**
 * Finds the first visible solid fill.
 * @param fills - Figma fills.
 * @returns Solid fill, or undefined.
 */
function findPSDTextSolidFill(fills: readonly Paint[]): SolidPaint | undefined {
  const solidFills = fills.filter((paint): paint is SolidPaint => paint.type === "SOLID" && paint.visible !== false);
  return solidFills[0];
}

/**
 * Converts a segment's fill to a Photoshop text color.
 * @param fills - Figma fills.
 * @returns Color, 0–255.
 */
function convertPSDTextColor(fills: readonly Paint[]) {
  const fill = findPSDTextSolidFill(fills);
  if (fill) {
    const red = Math.round(fill.color.r * 255);
    const green = Math.round(fill.color.g * 255);
    const blue = Math.round(fill.color.b * 255);
    return { r: red, g: green, b: blue };
  }
  return PSD_FALLBACK_TEXT_COLOR;
}

/**
 * Gets a segment's fill opacity; Photoshop has one fill opacity per layer.
 * @param fills - Figma fills.
 * @returns Opacity, 0–1.
 */
function resolvePSDTextFillOpacity(fills: readonly Paint[]): number {
  const fill = findPSDTextSolidFill(fills);
  return fill?.opacity ?? 1;
}

/**
 * Converts Figma letter spacing to Photoshop tracking, in thousandths of an em.
 * @param letterSpacing - Figma letter spacing.
 * @param fontSize - Font size.
 * @returns Tracking.
 */
export function convertPSDTracking(letterSpacing: LetterSpacing, fontSize: number): number {
  const tracking = letterSpacing.unit === "PERCENT" ? letterSpacing.value * 10 : letterSpacing.value / fontSize * 1000;
  return Math.round(tracking);
}

/**
 * Converts Figma line height to Photoshop leading.
 * @param lineHeight - Figma line height.
 * @param fontSize - Font size.
 * @returns Leading in pixels, or undefined for automatic leading.
 */
export function convertPSDLeading(lineHeight: LineHeight, fontSize: number): number | undefined {
  if (lineHeight.unit === "PIXELS") {
    return lineHeight.value;
  }
  if (lineHeight.unit === "PERCENT") {
    return fontSize * lineHeight.value / 100;
  }
  return undefined;
}

/**
 * Converts a Figma text segment's style to a Photoshop text style.
 * @param segment - Text segment.
 * @returns Photoshop text style.
 */
export function convertPSDTextStyle(segment: PSDTextSegmentSource): NonNullable<PSDTextData["style"]> {
  const fontName = resolvePSDFontName(segment.fontFamily, segment.fontStyle);
  const fillColor = convertPSDTextColor(segment.fills);
  const tracking = convertPSDTracking(segment.letterSpacing, segment.fontSize);
  const leading = convertPSDLeading(segment.lineHeight, segment.fontSize);
  const fontCaps = PSD_FONT_CAPS[segment.textCase] ?? 0;
  return {
    font: { name: fontName },
    fontSize: segment.fontSize,
    fillColor,
    tracking,
    autoLeading: leading === undefined,
    ...(leading === undefined ? {} : { leading }),
    fontCaps,
    underline: segment.textDecoration === "UNDERLINE",
    strikethrough: segment.textDecoration === "STRIKETHROUGH",
  };
}

/**
 * Applies case changes Photoshop has no setting for.
 * @param characters - Segment characters.
 * @param textCase - Figma text case.
 * @returns Characters as shown.
 */
function applyPSDTextCase(characters: string, textCase: TextCase): string {
  if (textCase === "LOWER") {
    return characters.toLowerCase();
  }
  if (textCase === "TITLE") {
    return characters.replace(/(^|\s)(\S)/g, (_match, space: string, letter: string) => `${space}${letter.toUpperCase()}`);
  }
  return characters;
}

/**
 * Builds the shown text from the segments.
 * @param source - Text source.
 * @returns Text.
 */
export function resolvePSDTextCharacters(source: PSDTextSource): string {
  const parts = source.segments.map((segment) => {
    const characters = source.characters.slice(segment.start, segment.end);
    return applyPSDTextCase(characters, segment.textCase);
  });
  const text = source.segments.length > 0 ? parts.join("") : source.characters;
  return text;
}

/**
 * Builds Photoshop style runs, one per Figma segment.
 * @param segments - Text segments.
 * @returns Style runs, or undefined for a single style.
 */
function convertPSDTextStyleRuns(segments: PSDTextSegmentSource[]): PSDTextData["styleRuns"] {
  if (segments.length < 2) {
    return undefined;
  }
  return segments.map((segment) => {
    const style = convertPSDTextStyle(segment);
    return { length: segment.end - segment.start, style };
  });
}

/**
 * Finds the largest font size in the text.
 * @param source - Text source.
 * @returns Font size.
 */
function findPSDLargestFontSize(source: PSDTextSource): number {
  const fontSizes = source.segments.map((segment) => segment.fontSize);
  return Math.max(0, ...fontSizes);
}

/**
 * Calculates extra box room for text that grows in Figma, so Photoshop's slightly different metrics don't wrap or clip it.
 * @param source - Text source.
 * @returns Extra width and height.
 */
export function calculatePSDTextBoxSlack(source: PSDTextSource): Vector4 {
  const largestFontSize = findPSDLargestFontSize(source);
  const growsWide = source.autoResize === "WIDTH_AND_HEIGHT";
  const growsTall = growsWide || source.autoResize === "HEIGHT";
  const width = growsWide ? largestFontSize : 0;
  const height = growsTall ? largestFontSize : 0;
  return vector4(width, height, 0, 0);
}

/**
 * Calculates how far the box moves left so the extra width keeps the text's alignment.
 * @param alignment - Figma horizontal alignment.
 * @param slackWidth - Extra width.
 * @returns Shift along the text's x-axis.
 */
function calculatePSDTextBoxShift(alignment: PSDTextSource["horizontalAlignment"], slackWidth: number): number {
  if (alignment === "CENTER") {
    return -slackWidth / 2;
  }
  if (alignment === "RIGHT") {
    return -slackWidth;
  }
  return 0;
}

/**
 * Calculates the Photoshop text transform: the Figma text box's top-left corner and axes on the canvas, found from where the rendered image sits.
 * @param source - Text source.
 * @param imageTopLeft - Canvas position of the rendered image.
 * @param boxShift - Shift along the text's x-axis.
 * @returns Transform [xx, xy, yx, yy, tx, ty].
 */
export function calculatePSDTextTransform(source: PSDTextSource, imageTopLeft: Vector4, boxShift: number): number[] {
  const [ [ a, c, translationX ], [ b, d, translationY ] ] = source.absoluteTransform;
  const boxX = imageTopLeft.x + translationX - source.renderBoundsTopLeft.x;
  const boxY = imageTopLeft.y + translationY - source.renderBoundsTopLeft.y;
  const shiftedX = boxX + a * boxShift;
  const shiftedY = boxY + b * boxShift;
  return [ a, b, c, d, shiftedX, shiftedY ];
}

/**
 * Converts a Figma text layer to a Photoshop box text layer.
 * @param source - Text source.
 * @param imageTopLeft - Canvas position of the layer's rendered image.
 * @returns Text layer data and fill opacity.
 */
export function convertPSDText(source: PSDTextSource, imageTopLeft: Vector4): PSDTextConversionData {
  const [ firstSegment ] = source.segments;
  const text = resolvePSDTextCharacters(source);
  const style = firstSegment ? convertPSDTextStyle(firstSegment) : {};
  const styleRuns = convertPSDTextStyleRuns(source.segments);
  const slack = calculatePSDTextBoxSlack(source);
  const boxShift = calculatePSDTextBoxShift(source.horizontalAlignment, slack.x);
  const transform = calculatePSDTextTransform(source, imageTopLeft, boxShift);
  const justification = PSD_JUSTIFICATIONS[source.horizontalAlignment];
  const fillOpacity = firstSegment ? resolvePSDTextFillOpacity(firstSegment.fills) : 1;
  const textData: PSDTextData = {
    text,
    transform,
    antiAlias: "smooth",
    shapeType: "box",
    boxBounds: [ 0, 0, source.width + slack.x, source.height + slack.y ],
    style,
    ...(styleRuns ? { styleRuns } : {}),
    paragraphStyle: { justification },
  };
  return { text: textData, fillOpacity };
}
