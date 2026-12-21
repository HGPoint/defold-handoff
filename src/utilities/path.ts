/**
 * Builds resource paths and file names from the project configuration.
 * @packageDocumentation
 */

import { PROJECT_CONFIG } from "utilities/projectSettings";
import { resolveUniqueName } from "utilities/uniqueId";

/**
 * Brands an untyped string as a resource path.
 * @param path - String holding a resource path.
 * @returns Resource path.
 */
export function toResourcePath(path: string): ResourcePath {
  const resourcePath = path as ResourcePath;
  return resourcePath;
}

/**
 * Generates the path to the image assets for the atlas.
 * @param atlas - Name of the atlas.
 * @returns Path to the image assets.
 */
export function generateImageAssetsPath(atlas: string): ResourcePath {
  const { assetsPath, imageAssetsPath } = PROJECT_CONFIG.paths;
  const path = resolveFilePathFromSegments(assetsPath, imageAssetsPath, atlas);
  return path;
}

/**
 * Builds an atlas resource path.
 * @param atlas - Atlas name.
 * @param extension - Atlas file extension.
 * @returns Atlas path.
 */
export function generateAtlasPath(atlas: string, extension: string = "atlas"): ResourcePath {
  const { assetsPath, atlasAssetsPath } = PROJECT_CONFIG.paths;
  const fileName = generateAtlasFileName(atlas, extension);
  const path = resolveFilePathFromSegments(assetsPath, atlasAssetsPath, fileName);
  return path;
}

/**
 * Builds a sprite resource path.
 * @param atlasPath - Atlas path.
 * @param spriteName - Sprite name.
 * @param spriteExtension - Image extension.
 * @returns Sprite path.
 */
export function generateSpritePath(atlasPath: ResourcePath, spriteName: string, spriteExtension = "png"): ResourcePath {
  const fileName = generateSpriteFileName(spriteName, spriteExtension);
  const path = resolveFilePathFromPathName(atlasPath, fileName);
  return path;
}

/**
 * Generates the path to the font.
 * @param font - Name of the font.
 * @returns Path to the font.
 */
export function generateFontPath(font: ProjectFontData): ResourcePath {
  const { assetsPath, fontAssetsPath } = PROJECT_CONFIG.paths;
  const fileName = generateFontFileName(font.name);
  const path = resolveFilePathFromSegments(assetsPath, fontAssetsPath, fileName);
  return path;
}

/**
 * Builds a Spine scene resource path.
 * @param spinePath - Spine folder.
 * @param spineName - Spine name.
 * @returns Spine scene path.
 */
export function generateSpineScenePath(spinePath: string, spineName: string): ResourcePath {
  const { assetsPath, spineAssetsPath } = PROJECT_CONFIG.paths;
  const fileName = generateSpineSceneFileName(spineName);
  const path = resolveFilePathFromSegments(assetsPath, spineAssetsPath, spinePath, fileName);
  return path;
}

/**
 * Generates the path to the template.
 * @param templatePath - Path of the template directory.
 * @param templateName - Name of the template.
 * @returns Template path.
 */
export function generateTemplatePath(templatePath: ResourcePath, templateName: string): ResourcePath {
  const fileName = generateGUIFileName(templateName);
  const path = resolveFilePathFromPathName(templatePath, fileName);
  return path;
}

/**
 * Generates the path to the script.
 * @param scriptPath - Path of the script directory.
 * @param scriptName - Name of the script.
 * @returns Script path.
 */
export function generateScriptPath(scriptPath: ResourcePath, scriptName: string): ResourcePath {
  const fileName = generateScriptFileName(scriptName);
  const path = resolveFilePathFromPathName(scriptPath, fileName);
  return path;
}

/**
 * Generates the path to the GUI file.
 * @param name - Name of the GUI node.
 * @param filePath - File path.
 * @returns Full path to the GUI file.
 */
export function generateGUIPath(name: string, filePath?: string): string {
  const fileName = generateGUIFileName(name);
  if (filePath) {
    return `${filePath}/${fileName}`;
  }
  return fileName;
}

/**
 * Generates the path to the collection file.
 * @param name - Name of the collection.
 * @param filePath - File path.
 * @returns Full path to the collection file.
 */
export function generateGameCollectionPath(name: string, filePath?: string): string {
  const fileName = generateGameCollectionFileName(name);
  if (filePath) {
    return `${filePath}/${fileName}`;
  }
  return fileName;
}

/**
 * Generates the path to the bundle file.
 * @param bundle - Bundle data to generate the path from.
 * @returns Full path to the bundle file.
 */
export function generateBundleFileName(bundle: BundleData): string {
  const fileNamePrefix = resolveBundleFileNamePrefix(bundle);
  const fileName = resolveArchiveFileName(fileNamePrefix, "resources");
  return fileName;
}

/**
 * Generates the file name for the .gui_script or the .lua script file.
 * @param scriptName - Name of the script.
 * @param lua - Whether the script is a Lua script.
 * @returns Script file name.
 */
export function generateScriptFileName(scriptName: string, lua = false): string {
  const extension = lua ? "lua" : "gui_script";
  const fileName = resolveFileName(scriptName, extension);
  return fileName;
}

/**
 * Generates the file name for the GUI.
 * @param guiName - Name of the GUI.
 * @returns GUI file name.
 */
export function generateGUIFileName(guiName: string): string {
  const fileName = resolveFileName(guiName, "gui");
  return fileName;
}

/**
 * Generates the file name for the archive with GUI components.
 * @param gui - Serialized GUI data to generate the file name from.
 * @returns Archive file name.
 */
export function generateGUINodesFileName(gui: SerializedGUIData[]) {
  const guiWithoutTemplates = gui.filter(node => !node.template);
  const reducedGUI = guiWithoutTemplates.length ? guiWithoutTemplates : gui;
  const fileNamePrefix = resolveFileNamePrefix(reducedGUI);
  const fileNameSuffix = resolveFileNameSuffix(reducedGUI, "node");
  const fileName = resolveArchiveFileName(fileNamePrefix, fileNameSuffix);
  return fileName;
}

/**
 * Generates the file name for the game collection.
 * @param gameCollectionName - Name of the game collection.
 * @returns Game collection file name.
 */
export function generateGameCollectionFileName(gameCollectionName: string): string {
  const fileName = resolveFileName(gameCollectionName, "collection");
  return fileName;
}

/**
 * Builds the archive name for game collections.
 * @param gameCollections - Game collections.
 * @returns Archive file name.
 */
export function generateGameCollectionsFileName(gameCollections: SerializedGameCollectionData[]) {
  const fileNamePrefix = resolveFileNamePrefix(gameCollections);
  const fileNameSuffix = resolveFileNameSuffix(gameCollections, "collection");
  const fileName = resolveArchiveFileName(fileNamePrefix, fileNameSuffix);
  return fileName;
}

/**
 * Builds an atlas file name.
 * @param atlas - Atlas name.
 * @param extension - Atlas file extension.
 * @returns File name.
 */
export function generateAtlasFileName(atlas: string, extension: string = "atlas"): string {
  const fileName = resolveFileName(atlas, extension);
  return fileName;
}

/**
 * Generates the file name for the archive with atlases.
 * @param atlases - Serialized atlases data to generate the file name from.
 * @returns Archive file name.
 */
export function generateAtlasesFileName(atlases: SerializedAtlasData[]) {
  const fileNamePrefix = resolveFileNamePrefix(atlases);
  const fileNameSuffix = resolveFileNameSuffix(atlases, "atlas", "atlases");
  const fileName = resolveArchiveFileName(fileNamePrefix, fileNameSuffix);
  return fileName;
}

/**
 * Builds a sprite file name.
 * @param spriteName - Sprite name.
 * @param spriteExtension - Image extension.
 * @returns File name.
 */
export function generateSpriteFileName(spriteName: string, spriteExtension = "png"): string {
  const fileName = resolveFileName(spriteName, spriteExtension);
  return fileName;
}

/**
 * Generates the file name for the archive with sprites.
 * @param atlases - Serialized atlases data to generate the file name from.
 * @returns Archive file name.
 */
export function generateSpritesFileName(atlases: SerializedAtlasData[]) {
  const fileNamePrefix = resolveFileNamePrefix(atlases);
  const fileName = resolveArchiveFileName(fileNamePrefix, "sprites");
  return fileName;
}

/**
 * Builds a Spine JSON file name.
 * @param spineName - Spine name.
 * @returns File name.
 */
export function generateSpineFileName(spineName: string): string {
  const fileName = resolveFileName(spineName, "json");
  return fileName;
}

/**
 * Builds a Spine scene file name.
 * @param spineName - Spine name.
 * @returns File name.
 */
export function generateSpineSceneFileName(spineName: string): string {
  const fileName = resolveFileName(spineName, "spinescene");
  return fileName;
}

/**
 * Builds the archive name for Spine files.
 * @param spines - Spine files.
 * @returns Archive name.
 */
export function generateSpinesFileName(spines: SerializedSpineData[]) {
  const fileNamePrefix = resolveFileNamePrefix(spines);
  const fileNameSuffix = resolveFileNameSuffix(spines, "spine");
  const fileName = resolveArchiveFileName(fileNamePrefix, fileNameSuffix);
  return fileName;
}

/**
 * Builds a PSD file name.
 * @param psdName - PSD name.
 * @returns File name.
 */
export function generatePSDFileName(psdName: string): string {
  const fileName = resolveFileName(psdName, "psd");
  return fileName;
}

/**
 * Builds the archive name for PSD files.
 * @param psd - PSD files.
 * @returns Archive name.
 */
export function generatePSDFilesFileName(psd: SerializedPSDData[]) {
  const fileNamePrefix = resolveFileNamePrefix(psd);
  const fileNameSuffix = resolveFileNameSuffix(psd, "psd", "psd");
  const fileName = resolveArchiveFileName(fileNamePrefix, fileNameSuffix);
  return fileName;
}

/**
 * Generates the file name for the font.
 * @param fontName - Name of the font.
 * @returns Font file name.
 */
export function generateFontFileName(fontName: string): string {
  const fileName = resolveFileName(fontName, "font");
  return fileName;
}

/**
 * Sanitizes a GUI file name.
 * @param name - File name.
 * @returns Sanitized name.
 */
export function sanitizeGUIFileName(name: string): string {
  const sanitizedName = sanitizeAutoSkipPrefix(name);
  return sanitizedName;
}

/**
 * Removes the autoskip prefix from the GUI file name.
 * @param name - GUI file name.
 * @returns Sanitized GUI file name.
 */
function sanitizeAutoSkipPrefix(name: string): string {
  if (name.startsWith(PROJECT_CONFIG.autoskip)) {
    return name.replace(PROJECT_CONFIG.autoskip, "");
  }
  return name;
}

/**
 * Resolves the file name with an extension.
 * @param name - Name of the file.
 * @param extension - File extension.
 * @returns Full file name.
 */
function resolveFileName(name: string, extension: string): string {
  return `${name}.${extension}`;
}

/**
 * Resolves the archive file name.
 * @param fileNamePrefix - Prefix of the file name.
 * @param fileNameSuffix - Suffix of the file name.
 * @returns Archive file name.
 */
function resolveArchiveFileName(fileNamePrefix: string, fileNameSuffix: string): string {
  return `${fileNamePrefix}.${fileNameSuffix}.zip`;
}

/**
 * Resolves the file name prefix.
 * @param data - Data to resolve the prefix from.
 * @returns File name prefix.
 */
function resolveFileNamePrefix<T extends { name: string }>(data: T[]): string {
  if (data.length > 1) {
    const { length } = data;
    return `${length}`;
  }
  const [{ name }] = data;
  return name;
}

/**
 * Resolves the file name suffix.
 * @param data - Data to resolve the suffix from.
 * @param single - Singular suffix.
 * @param plural - Plural suffix.
 * @returns File name suffix.
 */
function resolveFileNameSuffix<T extends { name: string }>(data: T[], single: string, plural?: string): string {
  if (data.length > 1) {
    const suffix = plural || `${single}s`;
    return suffix;
  }
  return single;
}

/**
 * Resolves the bundle file name prefix.
 * @param bundle - Bundle data to resolve the prefix from.
 * @returns Bundle file name prefix.
 */
function resolveBundleFileNamePrefix({ gui, gameObjects }: BundleData) {
  const length = calculateBundleSize(gui, gameObjects);
  if (length === 1) {
    if (gui?.length) {
      const nonTemplateNodes = gui.filter(node => !node.template);
      if (nonTemplateNodes.length) {
        return nonTemplateNodes[0].name;
      }
      return gui[0].name;
    }
    if (gameObjects?.length) {
      return gameObjects[0].name;
    }
  }
  return `${length}`;
}

/**
 * Calculates the size of the bundle.
 * @param gui - GUI data.
 * @param gameObjects - Game objects data.
 * @returns Size of the bundle.
 */
function calculateBundleSize(gui?: SerializedGUIData[], gameObjects?: SerializedGameCollectionData[]) {
  const guiLength = gui?.filter(node => !node.template).length || 0;
  const gameObjectsLength = gameObjects?.length || 0;
  const length = guiLength + gameObjectsLength;
  return length;
}

/**
 * Joins a folder path and file name.
 * @param path - Folder path.
 * @param fileName - File name.
 * @returns File path.
 */
function resolveFilePathFromPathName(path: ResourcePath, fileName: string): ResourcePath {
  const pathSegments: string[] = [path, fileName];
  const joinedPath = joinPathSegments(pathSegments);
  const filePath = toResourcePath(joinedPath);
  return filePath;
}

/**
 * Resolves the full file path from path segments.
 * @param pathSegments - Path segments.
 * @returns Full file path.
 */
function resolveFilePathFromSegments(...pathSegments: string[]): ResourcePath {
  const joinedPath = joinPathSegments(pathSegments);
  const filePath = toResourcePath(joinedPath);
  return filePath;
}

/**
 * Joins the path segments.
 * @param pathSegments - Path segments.
 * @returns Full path.
 */
function joinPathSegments(pathSegments: string[]): string {
  const path = pathSegments.reduce(pathReducer, "");
  return path;
}

/**
 * Reducer for joining path segments.
 * @param path - Current path.
 * @param segment - Next segment.
 * @returns Updated path.
 */
function pathReducer(path: string, segment: string): string {
  if (!segment) {
    return path;
  }
  const slash = segment.startsWith("/") ? "" : "/";
  const updatedPath = `${path}${slash}${segment}`;
  return updatedPath;
}

/**
 * Removes a leading slash.
 * @param path - Path.
 * @returns Relative path.
 */
export function ensureRelativePath(path: string): string {
  if (path.startsWith("/")) {
    return path.slice(1);
  }
  return path;
}

/**
 * Resolves a file's path inside an export archive.
 * @param name - File name without extension.
 * @param filePath - Folder of the file, if any.
 * @param generatePath - Generator of the file path.
 * @returns Archive path.
 */
function resolveArchivePath(name: string, filePath: string | undefined, generatePath: ArchivePathGenerator): string {
  const path = generatePath(name, filePath);
  return ensureRelativePath(path);
}

/**
 * Resolves an archive path not taken yet, appending the lowest free index to the file name if needed.
 * @param name - File name without extension.
 * @param filePath - Folder of the file, if any.
 * @param generatePath - Generator of the file path.
 * @param takenPaths - Archive paths taken so far.
 * @returns Free archive path.
 */
export function resolveUniqueArchivePath(name: string, filePath: string | undefined, generatePath: ArchivePathGenerator, takenPaths: ReadonlySet<string>): string {
  const isNameTaken = (candidateName: string) => {
    const candidatePath = resolveArchivePath(candidateName, filePath, generatePath);
    return takenPaths.has(candidatePath);
  };
  const uniqueName = resolveUniqueName(name, isNameTaken);
  return resolveArchivePath(uniqueName, filePath, generatePath);
}

/**
 * Gets the file extension for a sprite format.
 * @param format - Sprite format.
 * @returns Extension.
 */
export function resolveSpriteExtension(format: SpriteFormat): string {
  if (format === "SVG") {
    return "svg";
  } else if (format === "JPG") {
    return "jpg";
  }
  return "png";
}
