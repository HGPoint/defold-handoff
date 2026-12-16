type GameObjectDepthOptions = {
  arrangeDepth: boolean,
  depthAxis?: string,
  depthLayer?: number,
}

type GameObjectDataExportOptions = ExportHierarchyOptions & GameObjectDepthOptions & {
  layer: ExportableLayer,
  isExportRoot?: boolean,
}

type GameCollectionData = {
  name: string,
  collection: GameCollectionDefoldData,
  gameObjects: GameObjectData[],
  filePath: string,
  textures?: TextureResourceData,
}

type GameObjectSettingsData = {
  exclude: boolean,
  skip: boolean,
  inferred: boolean,
  scale_factor: number,
  implied_game_object: boolean,
  arrange_depth: boolean,
  depth_axis: string,
  depth_layer: number,
  path: string,
  text_as_sprite: boolean,
}

type GameObjectExportMetaData = ExportableLayerData & FigmaLayerGeometryData & FigmaNodeIdentityData & {
  text_case?: TextCase,
  figma_children?: FigmaNodeId[],
  components?: GameObjectData[],
}

type GameObjectTechnicalData = WithOptional<GameObjectSettingsData, "depth_axis" | "depth_layer"> & GameObjectExportMetaData

type GameObjectData = GameObjectDefoldData & GameObjectTechnicalData

type SerializedGameCollectionData = SerializedFileData
