/**
 * Text helpers.
 * @packageDocumentation
 */

import { divideVectorByValue, readableNumber, vector4 } from "utilities/math";
import { PROJECT_CONFIG } from "utilities/projectSettings";

/**
 * Calculates a text scale from its font size and the project font size.
 * @param fontSize - Font size of the text layer.
 * @returns Text scale.
 */
export function calculateTextScale(fontSize: number) {
  const scale = fontSize / PROJECT_CONFIG.fontSize;
  return vector4(scale, scale, scale, 1);
}

/**
 * Calculates a text stroke weight from its font size and the project stroke ratio.
 * @param fontSize - Font size of the text layer.
 * @returns Text stroke weight.
 */
export function calculateTextStrokeWeight(fontSize: number) {
  return fontSize * PROJECT_CONFIG.fontStrokeRatio;
}

/**
 * Resolves the final text value based on the content of the text layer.
 * @param text - Content of the text layer.
 * @returns Text value.
 */
export function resolveText(text: string) {
  const lines = splitByLines(text);
  if (isMultilineText(lines)) {
    const combinedLines = joinLines(lines, "\\n\"\n\"");
    return combinedLines;
  }
  return text;
}

/**
 * Checks whether the text is multiline.
 * @param lines - Array of text lines.
 * @returns Whether the text is multiline.
 */
function isMultilineText(lines: string[]) {
  return lines.length > 1;
}

/**
 * Splits the text into an array of lines.
 * @param data - Text data.
 * @returns Text lines.
 */
export function splitByLines(data: string) {
  const lines = data.trim().split("\n");
  return lines;
}

/**
 * Joins an array of text lines with a divider.
 * @param lines - Array of text lines to join.
 * @param divider - Divider to join the lines.
 * @returns Joined text.
 */
export function joinLines(lines: string[], divider = "\n") {
  const result = lines.join(divider);
  return result;
}

/**
 * Formats a number, keeping a decimal on integers.
 * @param number - Number.
 * @returns Formatted number.
 */
export function formattedNumber(number: number): string {
  if (Number.isInteger(number)) {
    return number.toFixed(1);
  }
  return number.toString();
}

/**
 * Applies a text case to text.
 * @param text - Text.
 * @param textCase - Text case.
 * @returns Transformed text.
 */
export function resolveTextForm(text: string, textCase?: TextCase): string {
  if (textCase === "LOWER") {
    return text.toLowerCase();
  } else if (textCase === "UPPER") {
    return text.toUpperCase();
  } else if (textCase === "TITLE") {
    return capitalizeText(text);
  }
  return text;
}

/**
 * Capitalizes every word.
 * @param text - Text.
 * @returns Capitalized text.
 */
export function capitalizeText(text: string): string {
  return text
    .split(/\s+/)
    .map(capitalizeWord)
    .join(" ");
}

/**
 * Capitalizes a word.
 * @param text - Word.
 * @returns Capitalized word.
 */
export function capitalizeWord(text: string): string {
  if (text) {
    return text[0].toUpperCase() + text.slice(1);
  }
  return text;
}

/**
 * Calculates the scale of the GUI text node.
 * @param textScale - Text scale resolved from the font size.
 * @param parentScaleFactor - Scale factor inherited from the parent GUI nodes.
 * @returns GUI text node scale.
 */
export function calculateGUITextNodeScale(textScale: Vector4, parentScaleFactor: number): Vector4 {
  const scale = divideVectorByValue(textScale, parentScaleFactor);
  return vector4(readableNumber(scale.x), readableNumber(scale.y), 1, 1);
}
