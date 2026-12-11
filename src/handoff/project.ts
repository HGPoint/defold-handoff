/**
 * Provides endpoints for managing project-related features, primarily focusing on configuration (e.g., screen size, paths, fonts).
 * @packageDocumentation
 */

import config from "config/config.json";
import { getPluginData, setPluginData } from "utilities/figma";
import { purgeUnusedGUIOverridesPluginData } from "utilities/guiOverrides";
import { resolveDesignScreenSize, resolveTargetScaleRatio } from "utilities/targetScale";

/**
 * The project configuration data.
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
 * Initializes the project configuration data.
 */
export function initializeProject(): void {
  const { root: document } = figma;
  const projectData = getPluginData(document, "defoldProject");
  if (projectData) {
    updateProjectProperties(projectData);
  }
}

/**
 * Updates the project configuration data.
 * @param update - Project configuration update to apply.
 */
export function updateProject(update: Partial<ProjectData>): void {
  updateProjectProperties(update);
  updateProjectData();
}

/**
 * Updates the project configuration properties.
 * @param update - Project configuration update to apply.
 */
function updateProjectProperties(update: Partial<ProjectData>): void {
  updateScreenSize(update.screenSize);
  updateDesignScale(update.designScale);
  updateTargetScale(update.targetScale);
  updatePaths(update.paths);
  updateFontSize(update.fontSize);
  updateFontStrokeRatio(update.fontStrokeRatio);
  updateFontFamilies(update.fontFamilies);
  updateAutoskip(update.autoskip);
  updateOmitDefaultValues(update.omitDefaultValues);
}

/**
 * Updates the screen size property.
 * @param screenSize - The screen size property update to apply. 
 */
function updateScreenSize(screenSize?: Vector4): void {
  if (screenSize) {
    PROJECT_CONFIG.screenSize = screenSize ? { ...screenSize } : config.screenSize;
  }
}

/**
 * Updates the design scale property: the scale the design is drawn at. Only positive numbers are accepted.
 * @param designScale - The design scale update to apply.
 */
function updateDesignScale(designScale?: number): void {
  if (designScale !== undefined && designScale > 0) {
    PROJECT_CONFIG.designScale = designScale;
  }
}

/**
 * Updates the target scale property: the scale the game runs at. Only positive numbers are accepted.
 * @param targetScale - The target scale update to apply.
 */
function updateTargetScale(targetScale?: number): void {
  if (targetScale !== undefined && targetScale > 0) {
    PROJECT_CONFIG.targetScale = targetScale;
  }
}

/**
 * Resolves the ratio every exported measure is multiplied by: target scale / design scale.
 * @returns The target scale ratio.
 */
export function resolveProjectTargetScaleRatio(): number {
  const { designScale, targetScale } = PROJECT_CONFIG;
  return resolveTargetScaleRatio(designScale, targetScale);
}

/**
 * Resolves the project screen size (set in target units) in design units, the units of the Figma layout.
 * @returns The screen size in design units.
 */
export function resolveProjectDesignScreenSize(): Vector4 {
  const ratio = resolveProjectTargetScaleRatio();
  return resolveDesignScreenSize(PROJECT_CONFIG.screenSize, ratio);
}

/**
 * Updates the path properties.
 * @param paths - The path properties update to apply.
 */
function updatePaths(paths?: Partial<ProjectPathData>): void {
  if (paths) {
    const entries = Object.entries(paths) as [keyof ProjectPathData, ProjectPathData[keyof ProjectPathData]][];
    entries.forEach(updatePath);
  }
}

/**
 * Updates the particular path property.
 * @param key - The path property key to update.
 * @param updateValue - The new path property value update to apply.
 */
function updatePath([key, updateValue]: [keyof ProjectPathData, ProjectPathData[keyof ProjectPathData]]): void {
  const value = updateValue || updateValue == "" ? updateValue : config.paths[key];
  PROJECT_CONFIG.paths[key] = value;
}

/**
 * Updates the font size property.
 * @param fontSize - The font size property update to apply..
 */
function updateFontSize(fontSize?: number): void {
  if (fontSize) {
    PROJECT_CONFIG.fontSize = fontSize;
  }
}

/**
 * Updates the font stroke ratio property.
 * @param fontStrokeRatio - The font stroke ratio property update to apply.
 */
function updateFontStrokeRatio(fontStrokeRatio?: number): void {
  if (fontStrokeRatio) {
    PROJECT_CONFIG.fontStrokeRatio = fontStrokeRatio;
  }
}

/**
 * Updates the font families property.
 * @param fontFamilies - The new font families property update to apply.
 */
function updateFontFamilies(fontFamilies?: ProjectFontData[]): void {
  if (fontFamilies) {
    PROJECT_CONFIG.fontFamilies = fontFamilies ? [...fontFamilies] : config.defaultFontFamilies;
  }
}

/**
 * Updates the autoskip property.
 * @param autoskip - The new autoskip property update to apply.
 */
function updateAutoskip(autoskip?: string): void {
  if (autoskip) {
    PROJECT_CONFIG.autoskip = autoskip;
  }
}

/**
 * Updates the exclude default values property.
 * @param omitDefaultValues - The new exclude default values property update to apply.
 */
function updateOmitDefaultValues(omitDefaultValues?: boolean): void {
  if (omitDefaultValues !== undefined) {
    PROJECT_CONFIG.omitDefaultValues = omitDefaultValues;
  }
}

/**
 * Updates the project data from the project configuration.
 */
function updateProjectData(): void {
  const { root: document } = figma;
  const projectData: ProjectData = {
    screenSize: { ...PROJECT_CONFIG.screenSize },
    designScale: PROJECT_CONFIG.designScale,
    targetScale: PROJECT_CONFIG.targetScale,
    paths: { ...PROJECT_CONFIG.paths },
    fontSize: PROJECT_CONFIG.fontSize,
    fontStrokeRatio: PROJECT_CONFIG.fontStrokeRatio,
    fontFamilies: [...PROJECT_CONFIG.fontFamilies],
    autoskip: PROJECT_CONFIG.autoskip,
    omitDefaultValues: PROJECT_CONFIG.omitDefaultValues,
  };
  setPluginData(document, { defoldProject: projectData });
}

/**
 * Purges unused project data.
 */
export function purgeUnusedData(): void {
  purgeUnusedGUIOverridesPluginData();
}
