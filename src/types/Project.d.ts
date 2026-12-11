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

type ProjectPathData = {
  assetsPath: string,
  atlasAssetsPath: string,
  imageAssetsPath: string,
  fontAssetsPath: string,
  spineAssetsPath: string,
}

type ProjectEntryData = {
  id: string,
  name: string,
}

type ProjectFontData = ProjectEntryData

type ProjectLayerData = ProjectEntryData

type ProjectMaterialData = ProjectEntryData & {
  path: string,
}