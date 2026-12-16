/**
 * Default Defold values from the configuration.
 * @packageDocumentation
 */

import config from "config/config.json";

/**
 * Gets default atlas image values.
 * @returns Defaults.
 */
export function injectSpriteDefaults() {
  return {
    ...config.atlasImageDefaultValues,
  };
}

/**
 * Gets default atlas values.
 * @returns Defaults.
 */
export function injectAtlasDefaults() {
  return {
    ...config.atlasDefaultValues,
  };
}

/**
 * Gets default collection values.
 * @returns Defaults.
 */
export function injectGameCollectionDefaults() {
  return {
    ...config.gameCollectionDefaultValues
  };
}

/**
 * Gets default game object values.
 * @returns Defaults.
 */
export function injectEmptyComponentDefaults() {
  const { scale } = config.gameObjectDefaultValues;
  return {
    scale,
    ...config.gameObjectDefaultSpecialValues,
  };
}

/**
 * Gets default sprite component values.
 * @returns Defaults.
 */
export function injectSpriteComponentDefaults() {
  const { scale, size_mode, slice9, material, blend_mode } = config.gameObjectDefaultValues;
  return {
    scale,
    size_mode,
    slice9,
    material,
    blend_mode,
    ...config.gameObjectDefaultSpecialValues,
  };
}

/**
 * Gets default label component values.
 * @returns Defaults.
 */
export function injectLabelComponentDefaults() {
  const { scale, pivot, blend_mode } = config.gameObjectDefaultValues;
  return {
    scale,
    pivot,
    blend_mode,
    ...config.gameObjectDefaultSpecialValues,
  };
}

/**
 * Gets default GUI values.
 * @returns Defaults.
 */
export function injectGUIDefaults() {
  return {
    ...config.guiDefaultValues
  };
}

/**
 * Gets default GUI node values.
 * @returns Defaults.
 */
export function injectGUINodeDefaults() {
  return {
    ...config.guiNodeDefaultValues,
    ...config.guiNodeDefaultSpecialValues
  };
}
