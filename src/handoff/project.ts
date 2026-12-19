/**
 * Project endpoints: screen size, scales, paths and font settings.
 * @packageDocumentation
 */

import config from "config/config.json";
import { getPluginData, isFigmaText, setPluginData } from "utilities/figma";
import { addProjectFontFamilies } from "utilities/projectFonts";
import { PROJECT_CONFIG } from "utilities/projectSettings";

/**
 * Loads the project configuration from the document.
 */
export function initializeProject(): void {
  const { root: document } = figma;
  const projectData = getPluginData(document, "defoldProject");
  if (projectData) {
    updateProjectProperties(projectData);
  }
}

/**
 * Applies a project configuration update and saves it.
 * @param update - Configuration update.
 */
export function updateProject(update: Partial<ProjectData>): void {
  updateProjectProperties(update);
  updateProjectData();
}

/**
 * Applies a project configuration update.
 * @param update - Configuration update.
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
 * Sets the screen size.
 * @param screenSize - Screen size, if changed.
 */
function updateScreenSize(screenSize?: Vector4): void {
  if (screenSize) {
    PROJECT_CONFIG.screenSize = screenSize ? { ...screenSize } : config.screenSize;
  }
}

/**
 * Sets the scale the design is drawn at.
 * @param designScale - Design scale, if changed.
 */
function updateDesignScale(designScale?: number): void {
  if (designScale !== undefined && designScale > 0) {
    PROJECT_CONFIG.designScale = designScale;
  }
}

/**
 * Sets the scale the game runs at.
 * @param targetScale - Target scale, if changed.
 */
function updateTargetScale(targetScale?: number): void {
  if (targetScale !== undefined && targetScale > 0) {
    PROJECT_CONFIG.targetScale = targetScale;
  }
}

/**
 * Sets path settings.
 * @param paths - Path updates.
 */
function updatePaths(paths?: Partial<ProjectPathData>): void {
  if (paths) {
    const entries = Object.entries(paths) as [keyof ProjectPathData, ProjectPathData[keyof ProjectPathData]][];
    entries.forEach(updatePath);
  }
}

/**
 * Sets one path setting.
 * @param key - Path key.
 */
function updatePath([key, updateValue]: [keyof ProjectPathData, ProjectPathData[keyof ProjectPathData]]): void {
  const value = updateValue || updateValue == "" ? updateValue : config.paths[key];
  PROJECT_CONFIG.paths[key] = value;
}

/**
 * Sets the font size.
 * @param fontSize - Font size, if changed.
 */
function updateFontSize(fontSize?: number): void {
  if (fontSize) {
    PROJECT_CONFIG.fontSize = fontSize;
  }
}

/**
 * Sets the font stroke ratio.
 * @param fontStrokeRatio - Font stroke ratio, if changed.
 */
function updateFontStrokeRatio(fontStrokeRatio?: number): void {
  if (fontStrokeRatio) {
    PROJECT_CONFIG.fontStrokeRatio = fontStrokeRatio;
  }
}

/**
 * Sets the font families.
 * @param fontFamilies - Font families, if changed.
 */
function updateFontFamilies(fontFamilies?: ProjectFontData[]): void {
  if (fontFamilies) {
    PROJECT_CONFIG.fontFamilies = fontFamilies ? [...fontFamilies] : config.defaultFontFamilies;
  }
}

/**
 * Sets the autoskip setting.
 * @param autoskip - Autoskip, if changed.
 */
function updateAutoskip(autoskip?: string): void {
  if (autoskip) {
    PROJECT_CONFIG.autoskip = autoskip;
  }
}

/**
 * Sets whether default values are omitted from exports.
 * @param omitDefaultValues - Setting, if changed.
 */
function updateOmitDefaultValues(omitDefaultValues?: boolean): void {
  if (omitDefaultValues !== undefined) {
    PROJECT_CONFIG.omitDefaultValues = omitDefaultValues;
  }
}

/**
 * Saves the project configuration to the document.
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
 * Creates an id for a new project font, in the format of the project settings editor.
 * @returns Random id.
 */
function createProjectFontId(): string {
  return Math.random().toString(36).substring(2, 9);
}

/**
 * Reads every font family a text layer uses, mixed styles included.
 * @param layer - Text layer.
 * @returns Font family names.
 */
function readTextLayerFontFamilies(layer: TextNode): string[] {
  const segments = layer.getStyledTextSegments([ "fontName" ]);
  return segments.map((segment) => segment.fontName.family);
}

/**
 * Adds the font families of the selected text layers to the project fonts and saves the project.
 * @param layers - Selected layers; layers other than text are ignored.
 * @returns Fonts update.
 */
export function importTextLayerFonts(layers: SceneNode[]): ProjectFontsUpdateData {
  const textLayers = layers.filter(isFigmaText);
  const families = textLayers.flatMap(readTextLayerFontFamilies);
  const update = addProjectFontFamilies(PROJECT_CONFIG.fontFamilies, families, createProjectFontId);
  if (update.addedFamilies.length > 0) {
    updateProject({ fontFamilies: update.fontFamilies });
  }
  return update;
}
