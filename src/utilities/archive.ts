/**
 * Zips exported bundles with JSZip.
 * @packageDocumentation
 */

import config from "config/config.json";
import JSZip from "jszip";
import { createBlob } from "utilities/blob";
import { ensureRelativePath, generateAtlasFileName, generateGameCollectionPath, generateGUIPath, generateSpineFileName, generateSpriteFileName, generateTemplatePath, resolveSpriteExtension, resolveUniqueArchivePath, toResourcePath } from "utilities/path";

/**
 * Collects the paths of the files already in an archive.
 * @param folder - Archive or one of its folders.
 * @returns Archive paths.
 */
function collectArchivePaths(folder: JSZip): ReadonlySet<string> {
  const paths = Object.keys(folder.files);
  return new Set(paths);
}

/**
 * Zips a bundle with its GUI, game collections and atlases.
 * @param bundle - Bundle to zip.
 * @param projectConfig - Project configuration.
 * @returns Zip archive.
 */
export function archiveBundle({ gui, gameObjects, atlases }: BundleData, projectConfig: Partial<ProjectData>) {
  const zip = new JSZip();
  if (gui) {
    archiveGUI(gui, zip);
  }
  if (gameObjects) {
    archiveGameObjects(gameObjects, zip);
  }
  if (atlases && atlases.length > 0) {
    const paths = {
      ...config.paths,
      ...projectConfig.paths,
    };
    const folder = zip.folder(paths.assetsPath) || zip;
    archiveAtlases(atlases, folder, paths);
  }
  return zip.generateAsync({ type: "blob" });
}

/**
 * Adds a sprite image to the images folder.
 * @param spriteData - Sprite to add.
 * @param imagesFolder - Images folder.
 */
function archiveAtlasImage({ name, format, directory, data }: SerializedSpriteData, imagesFolder: JSZip) {
  if (data) {
    const atlasImagesFolder = imagesFolder.folder(directory) || imagesFolder;
    const extension = resolveSpriteExtension(format);
    const spriteFileName = generateSpriteFileName(name, extension);
    const blob = createBlob(data);
    atlasImagesFolder.file(spriteFileName, blob);
  }
}

/**
 * Adds game collection files to the assets folder.
 * @param gameObjects - Game collections to add.
 * @param assetsFolder - Assets folder.
 */
function archiveGameObjects(gameObjects: SerializedGameCollectionData[], assetsFolder: JSZip) {
  gameObjects.forEach((gameObject) => archiveGameObject(gameObject, assetsFolder));
}

/**
 * Adds a game collection file to the assets folder.
 * @param gameObjectData - Game collection to add.
 * @param assetsFolder - Assets folder.
 */
function archiveGameObject({ name, data, filePath }: SerializedGameCollectionData, assetsFolder: JSZip) {
  const takenPaths = collectArchivePaths(assetsFolder);
  const relativePath = resolveUniqueArchivePath(name, filePath, generateGameCollectionPath, takenPaths);
  assetsFolder.file(relativePath, data);
}

/**
 * Adds GUI files to the assets folder.
 * @param guiNodes - GUI files to add.
 * @param assetsFolder - Assets folder.
 */
function archiveGUI(guiNodes: SerializedGUIData[], assetsFolder: JSZip) {
  guiNodes.forEach((guiNode) => archiveGUINode(guiNode, assetsFolder));
}

/**
 * Resolves a template's path in the archive; a template written again replaces the same file.
 * @param templateName - Template name.
 * @param templatePath - Template folder.
 * @returns Archive path.
 */
function resolveTemplateArchivePath(templateName: string, templatePath?: string): string {
  const resolvedTemplatePath = toResourcePath(templatePath ?? "");
  const templateFilePath = generateTemplatePath(resolvedTemplatePath, templateName);
  return ensureRelativePath(templateFilePath);
}

/**
 * Resolves a GUI file's path in the archive, numbering the name if the path is taken.
 * @param name - GUI name.
 * @param filePath - GUI folder.
 * @param assetsFolder - Assets folder.
 * @returns Archive path.
 */
function resolveGUIArchivePath(name: string, filePath: string | undefined, assetsFolder: JSZip): string {
  const takenPaths = collectArchivePaths(assetsFolder);
  return resolveUniqueArchivePath(name, filePath, generateGUIPath, takenPaths);
}

/**
 * Adds a GUI file to the assets folder, under its template path if it is a template.
 * @param guiNodeData - GUI file to add.
 * @param assetsFolder - Assets folder.
 */
function archiveGUINode({ name, data, template, templateName, templatePath, filePath }: SerializedGUIData, assetsFolder: JSZip) {
  const isTemplate = !!template && !!templateName;
  const relativePath = isTemplate ? resolveTemplateArchivePath(templateName, templatePath) : resolveGUIArchivePath(name, filePath, assetsFolder);
  assetsFolder.file(relativePath, data);
}

/**
 * Adds atlas files and their images to the assets folder.
 * @param atlases - Atlases to add.
 * @param assetsFolder - Assets folder.
 * @param paths - Project paths.
 */
function archiveAtlases(atlases: SerializedAtlasData[], assetsFolder: JSZip, paths: ProjectPathData) {
  const imagesFolder = assetsFolder.folder(paths.imageAssetsPath) || assetsFolder;
  const atlasesFolder = assetsFolder.folder(paths.atlasAssetsPath) || assetsFolder;
  atlases.forEach((atlas) => { archiveAtlas(atlas, atlasesFolder, imagesFolder); });
}

/**
 * Adds an atlas file and its images.
 * @param atlasData - Atlas to add.
 * @param atlasesFolder - Atlases folder.
 * @param imagesFolder - Images folder.
 */
function archiveAtlas({ data, name, images }: SerializedAtlasData, atlasesFolder: JSZip, imagesFolder: JSZip) {
  const atlasFileName = generateAtlasFileName(name);
  atlasesFolder.file(atlasFileName, data);
  images.forEach((image) => archiveAtlasImage(image, imagesFolder));
}

/**
 * Zips sprite images, one folder per atlas.
 * @param bundle - Bundle with atlases.
 * @returns Zip archive.
 */
export function archiveSprites({ atlases }: BundleData) {
  const zip = new JSZip();
  if (atlases && atlases.length > 0) {
    atlases.forEach((atlas) => { archiveSpriteAtlas(atlas, zip); });
  }
  return zip.generateAsync({ type: "blob" });
}

/**
 * Adds an atlas's sprite images to its own folder.
 * @param atlas - Atlas to add.
 * @param zip - Zip archive.
 */
function archiveSpriteAtlas(atlas: SerializedAtlasData, zip: JSZip) {
  const folder = zip.folder(atlas.name) || zip;
  atlas.images.forEach((image) => { archiveSpriteImage(image, folder); });
}

/**
 * Adds a sprite image to a folder.
 * @param spriteData - Sprite to add.
 * @param folder - Target folder.
 */
function archiveSpriteImage({ name, format, data }: SerializedSpriteData, folder: JSZip) {
  if (data) {
    const extension = resolveSpriteExtension(format);
    const spriteFileName = generateSpriteFileName(name, extension);
    const blob = createBlob(data);
    folder.file(spriteFileName, blob);
  }
}

/**
 * Zips Spine files with their images.
 * @param bundle - Bundle with spines and atlases.
 * @returns Zip archive.
 */
export function archiveSpineBundle({ spines, atlases }: BundleData) {
  const zip = new JSZip();
  if (spines) {
    archiveSpines(spines, zip);
  }
  if (atlases && atlases.length > 0) {
    const folder = zip.folder("images") || zip;
    if (atlases && atlases.length > 0) {
      atlases.forEach((atlas) => { archiveSpineImages(atlas, folder); });
    }
  }
  return zip.generateAsync({ type: "blob" });
}

/**
 * Adds an atlas's images to a folder.
 * @param atlas - Atlas with images.
 * @param folder - Target folder.
 */
function archiveSpineImages(atlas: SerializedAtlasData, folder: JSZip) {
  atlas.images.forEach((image) => { archiveSpriteImage(image, folder); });
}

/**
 * Adds Spine files to a folder.
 * @param spines - Spine files.
 * @param assetsFolder - Target folder.
 */
function archiveSpines(spines: SerializedSpineData[], assetsFolder: JSZip) {
  spines.forEach((spine) => { archiveSpine(spine, assetsFolder); });
}

/**
 * Adds a Spine file to a folder.
 * @param spine - Spine file.
 * @param assetsFolder - Target folder.
 */
function archiveSpine(spine: SerializedSpineData, assetsFolder: JSZip) {
  const spineFileName = generateSpineFileName(spine.name);
  assetsFolder.file(spineFileName, spine.data);
}

/**
 * Zips PSD files.
 * @param files - PSD files.
 * @returns Zip archive.
 */
export async function archivePSD(files: { fileName: string, buffer: ArrayBuffer }[]) {
  const zip = new JSZip();
  files.forEach((file) => { archivePSDFile(file, zip); });
  return zip.generateAsync({ type: "blob" });
}

/**
 * Adds a PSD file to the archive.
 * @param file - PSD file.
 * @param zip - Zip archive.
 */
function archivePSDFile({ fileName, buffer }: { fileName: string, buffer: ArrayBuffer }, zip: JSZip) {
  zip.file(fileName, buffer);
}
