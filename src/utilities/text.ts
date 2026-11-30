/**
 * Handles operations with text.
 * @packageDocumentation
 */

import { PROJECT_CONFIG } from "handoff/project";
import { divideVectorByValue, readableNumber, vector4 } from "utilities/math";

/**
 * Calculates the text scale based on the font size and the default font size in the project configuration.
 * @param fontSize - The font size of the text layer.
 * @returns The calculated text scale.
 */
export function calculateTextScale(fontSize: number) {
  const scale = fontSize / PROJECT_CONFIG.fontSize;
  return vector4(scale, scale, scale, 1);
}

/**
 * Calculates the text stroke weight based on the font size and the font stroke ratio in the project configuration.
 * @param fontSize - The font size of the text layer.
 * @returns The calculated text stroke weight.
 */
export function calculateTextStrokeWeight(fontSize: number) {
  return fontSize * PROJECT_CONFIG.fontStrokeRatio;
}

/**
 * Resolves the final text value based on the content of the text layer.
 * @param text - The content of the text layer.
 * @returns The resolved text value.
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
 * Checks if the text is multiline.
 * @param lines - An array of text lines.
 * @returns True if the text is multiline, false otherwise.
 */
function isMultilineText(lines: string[]) {
  return lines.length > 1;
}

/**
 * Splits the text into an array of lines.
 * @param data - The text data.
 * @returns The text lines.
 */
export function splitByLines(data: string) {
  const lines = data.trim().split("\n");
  return lines;
}

/**
 * Joins an array of text lines with a divider.
 * @param lines - The array of text lines to join.
 * @param divider - The divider to join the lines.
 * @returns The joined text.
 */
export function joinLines(lines: string[], divider = "\n") {
  const result = lines.join(divider);
  return result;
}

export function formattedNumber(number: number): string {
  if (Number.isInteger(number)) {
    return number.toFixed(1);
  }
  return number.toString();
}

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

export function capitalizeText(text: string): string {
  return text
    .split(/\s+/)
    .map(capitalizeWord)
    .join(" ");
}

export function capitalizeWord(text: string): string {
  if (text) {
    return text[0].toUpperCase() + text.slice(1);
  }
  return text;
}

/**
 * Calculates the scale of the GUI text node. The font size in Figma already includes all scale factors,
 * so the scale factor inherited from the parent GUI nodes is compensated.
 * @param textScale - The text scale resolved from the font size.
 * @param parentScaleFactor - The scale factor inherited from the parent GUI nodes.
 * @returns The GUI text node scale.
 */
export function calculateGUITextNodeScale(textScale: Vector4, parentScaleFactor: number): Vector4 {
  const scale = divideVectorByValue(textScale, parentScaleFactor);
  return vector4(readableNumber(scale.x), readableNumber(scale.y), 1, 1);
}
