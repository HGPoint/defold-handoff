/**
 * Text helpers.
 * @packageDocumentation
 */

import { MULTILINE_TEXT_DIVIDER, DEFOLD_STRING_SPECIAL_CHARACTER_PATTERN, WORD_START_PATTERN } from "config/constants";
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
 * Escapes a character with a backslash.
 * @param character - Character to escape.
 * @returns Escaped character.
 */
function escapeDefoldStringCharacter(character: string): string {
  return `\\${character}`;
}

/**
 * Escapes quotes and backslashes, so the text can sit inside a quoted Defold string.
 * @param text - Text.
 * @returns Escaped text.
 */
export function escapeDefoldString(text: string): string {
  return text.replace(DEFOLD_STRING_SPECIAL_CHARACTER_PATTERN, escapeDefoldStringCharacter);
}

/**
 * Encodes text as the value of a quoted Defold text property, with line breaks kept.
 * @param text - Text.
 * @returns Encoded text.
 */
export function encodeText(text: string): string {
  const lines = splitByLines(text);
  const escapedLines = lines.map(escapeDefoldString);
  const encodedText = joinLines(escapedLines, MULTILINE_TEXT_DIVIDER);
  return encodedText;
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
 * Capitalizes the first letter of a word, keeping the whitespace before it.
 * @param _match - Matched word start.
 * @param separator - Text start or whitespace before the word.
 * @param letter - First letter of the word.
 * @returns Capitalized word start.
 */
function capitalizeWordStart(_match: string, separator: string, letter: string): string {
  const capitalLetter = letter.toUpperCase();
  return `${separator}${capitalLetter}`;
}

/**
 * Capitalizes every word, keeping spaces and line breaks.
 * @param text - Text.
 * @returns Capitalized text.
 */
export function capitalizeText(text: string): string {
  return text.replace(WORD_START_PATTERN, capitalizeWordStart);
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
 * Calculates the scale of the GUI text node.
 * @param textScale - Text scale resolved from the font size.
 * @param parentScaleFactor - Scale factor inherited from the parent GUI nodes.
 * @returns GUI text node scale.
 */
export function calculateGUITextNodeScale(textScale: Vector4, parentScaleFactor: number): Vector4 {
  const scale = divideVectorByValue(textScale, parentScaleFactor);
  return vector4(readableNumber(scale.x), readableNumber(scale.y), 1, 1);
}
