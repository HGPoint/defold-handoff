/**
 * Line helpers for Defold text format: indenting, quoting and escaping.
 * @packageDocumentation
 */

/**
 * Handles operations with Defold's component text format.
 */

import { joinLines, splitByLines } from "utilities/text";

/**
 * Indentation unit.
 */
const INDENTATION = "  ";

/**
 * Indents every line.
 * @param data - Text.
 * @returns Indented text.
 */
export function indentLines(data: string): string {
  return do_with_lines(data, indentLine);
}

/**
 * Wraps every line in quotes.
 * @param data - Text.
 * @returns Quoted text.
 */
export function wrapLinesInQuotes(data: string): string {
  return do_with_lines(data, wrapInQuotes);
}

/**
 * Escapes, quotes and terminates every line, for embedding.
 * @param data - Text.
 * @param escapeTimes - Escape depth.
 * @returns Processed text.
 */
export function processLines(data: string, escapeTimes = 1): string {
  return do_with_lines(data, processLine, escapeTimes);
}

/**
 * Applies a transformation to every line.
 * @param data - Text.
 * @param callback - Line transformation.
 * @param args - Extra transformation arguments.
 * @returns Transformed text.
 */
function do_with_lines<T extends unknown[]>(data: string, callback: (line: string, ...args: T) => string, ...args: T): string {
  const lines = splitByLines(data);
  const transformedLines = transformLines(lines, callback, ...args);
  const result = joinLines(transformedLines);
  return result;
}

/**
 * Applies a transformation to every line.
 * @param lines - Lines.
 * @param callback - Line transformation.
 * @param args - Extra transformation arguments.
 * @returns Transformed lines.
 */
function transformLines<T extends unknown[]>(lines: string[], callback: (line: string, ...args: T) => string, ...args: T): string[] {
  const transformedLines = lines.map(line => callback(line, ...args));
  return transformedLines;
}

/**
 * Escapes, quotes and terminates a line.
 * @param line - Line.
 * @param escapeLevels - Escape depth.
 * @returns Processed line.
 */
function processLine(line: string, escapeLevels = 1): string {
  const lineWithEndOfLine = insertEndOfLine(line);
  const escapedLine = escapeLineByLevel(lineWithEndOfLine, escapeLevels);
  return escapedLine;
}

/**
 * Indents a line.
 * @param line - Line.
 * @returns Indented line.
 */
function indentLine(line: string): string {
  return `${INDENTATION}${line}`;
}

/**
 * Appends an escaped newline.
 * @param data - Line.
 * @returns Line with newline.
 */
function insertEndOfLine(data: string): string {
  return `${data}\n`;
}

/**
 * Wraps a line in quotes.
 * @param data - Line.
 * @returns Quoted line.
 */
function wrapInQuotes(data: string): string {
  return `"${data}"`;
}

/**
 * Escapes a line several times.
 * @param data - Line.
 * @param escapeLevels - Escape depth.
 * @returns Escaped line.
 */
function escapeLineByLevel(data: string, escapeLevels = 1): string {
  for (let escapeLevel = 0; escapeLevel < escapeLevels; escapeLevel += 1) {
    data = escapeLine(data);
  }
  return data;
}

/**
 * Escapes quotes and backslashes in a line.
 * @param data - Line.
 * @returns Escaped line.
 */
function escapeLine(data: string): string {
  return JSON.stringify(data).slice(1, -1);
}