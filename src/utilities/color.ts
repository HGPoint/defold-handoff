/**
 * Color conversion helpers.
 * @packageDocumentation
 */

import { vector4 } from "utilities/math";

/**
 * Transparent white.
 */
const TRANSPARENT_WHITE = vector4(1, 1, 1, 0);

/**
 * Transparent black.
 */
const TRANSPARENT_BLACK = vector4(0);

/**
 * Opaque white.
 */
const OPAQUE_WHITE = vector4(1);

/**
 * Checks whether a Figma color is not white.
 * @param rgb - Figma color.
 * @returns Whether it is not white.
 */
export function isNonWhiteRGBColor(rgb: RGB): boolean {
  return rgb.r !== 1 || rgb.g !== 1 || rgb.b !== 1;
}

/**
 * Converts a hex color to RGBA.
 * @param hex - Hex color.
 * @returns RGBA color.
 */
export function convertHexToRGBA(hex: string): Vector4 {
  hex = hex.replace("#", "");
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;
  const a = 1;
  return vector4(r, g, b, a);
}

/**
 * Converts an RGBA color to hex.
 * @param rgba - RGBA color.
 * @returns Hex color.
 */
export function convertRGBAToHex({ x, y, z }: Vector4): string {
  const r = Math.round(x * 255).toString(16).padStart(2, "0");
  const g = Math.round(y * 255).toString(16).padStart(2, "0");
  const b = Math.round(z * 255).toString(16).padStart(2, "0");
  return `#${r}${g}${b}`;
}

/**
 * Converts a solid paint to RGBA.
 * @param paint - Solid paint.
 * @returns RGBA color.
 */
export function convertPaintToRGBA(paint: SolidPaint) {
  const { color: { r, g, b, }, opacity: a } = paint;
  return vector4(r, g, b, a);
}

/**
 * Gets the default fill color.
 * @returns Color.
 */
export function resolveBaseFill() {
  return TRANSPARENT_WHITE;
}

/**
 * Gets the default node color.
 * @returns Color.
 */
export function resolveBaseColor() {
  return OPAQUE_WHITE;
}

/**
 * Gets the default text outline color.
 * @returns Color.
 */
export function resolveBaseTextOutline() {
  return TRANSPARENT_BLACK;
}

/**
 * Gets the default text shadow color.
 * @returns Color.
 */
export function resolveBaseTextShadowColor() {
  return TRANSPARENT_BLACK;
}

/**
 * Gets the default background color.
 * @returns Color.
 */
export function resolveBaseBackgroundColor() {
  return TRANSPARENT_BLACK;
}

/**
 * Splits a color into RGB and alpha.
 * @param color - RGBA color.
 * @returns RGB with zero alpha, and the alpha.
 */
export function splitColor(color: Vector4) {
  const colorHue = vector4(color.x, color.y, color.z, 0);
  const colorAlpha = color.w;
  return {
    colorHue,
    colorAlpha,
  };
}