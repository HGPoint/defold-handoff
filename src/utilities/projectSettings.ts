/**
 * Project settings shared by the export core; handoff/project.ts loads and updates them.
 * @packageDocumentation
 */

import config from "config/config.json";
import { resolveDesignScreenSize, resolveTargetScaleRatio } from "utilities/targetScale";

/**
 * Current project configuration.
 */
export const PROJECT_CONFIG: ProjectData = {
  screenSize: { ...config.screenSize },
  designScale: config.defaultDesignScale,
  targetScale: config.defaultTargetScale,
  paths: { ...config.paths },
  fontSize: config.defaultFontSize,
  fontStrokeRatio: config.defaultFontStrokeRatio,
  fontFamilies: [...config.defaultFontFamilies],
  autoskip: config.autoskip,
  omitDefaultValues: config.omitDefaultValues,
};

/**
 * Gets the export scale ratio: target scale over design scale.
 * @returns Target scale ratio.
 */
export function resolveProjectTargetScaleRatio(): number {
  const { designScale, targetScale } = PROJECT_CONFIG;
  return resolveTargetScaleRatio(designScale, targetScale);
}

/**
 * Gets the screen size in design units.
 * @returns Screen size.
 */
export function resolveProjectDesignScreenSize(): Vector4 {
  const ratio = resolveProjectTargetScaleRatio();
  return resolveDesignScreenSize(PROJECT_CONFIG.screenSize, ratio);
}
