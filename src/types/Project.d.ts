/**
 * Project configuration types.
 * @packageDocumentation
 */

/**
 * Project configuration.
 */
type ProjectData = {
  screenSize: Vector4,
  designScale: number,
  targetScale: number,
  paths: ProjectPathData,
  fontSize: number,
  fontStrokeRatio: number,
  fontFamilies: ProjectFontData[],
  autoskip: string,
  omitDefaultValues: boolean,
}

/**
 * Asset paths.
 */
type ProjectPathData = {
  assetsPath: string,
  atlasAssetsPath: string,
  imageAssetsPath: string,
  fontAssetsPath: string,
  spineAssetsPath: string,
}

/**
 * Named project entry.
 */
type ProjectEntryData = {
  id: string,
  name: string,
}

/**
 * Project font.
 */
type ProjectFontData = ProjectEntryData

/**
 * Project GUI layer.
 */
type ProjectLayerData = ProjectEntryData

/**
 * Project material.
 */
type ProjectMaterialData = ProjectEntryData & {
  path: string,
}
/**
 * Project font families after adding fonts from text layers.
 */
type ProjectFontsUpdateData = {
  fontFamilies: ProjectFontData[],
  addedFamilies: string[],
  existingFamilies: string[],
}
