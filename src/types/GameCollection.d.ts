/**
 * Game collection and game object types.
 * @packageDocumentation
 */

/**
 * Depth arrangement options.
 */
type GameObjectDepthOptions = {
  arrangeDepth: boolean,
  depthAxis?: string,
  depthLayer?: number,
}

/**
 * Options for exporting a game object.
 */
type GameObjectDataExportOptions = ExportHierarchyOptions & GameObjectDepthOptions & {
  layer: ExportableLayer,
  isExportRoot?: boolean,
}

/**
 * Game collection prepared for export.
 */
type GameCollectionData = {
  name: string,
  collection: GameCollectionDefoldData,
  gameObjects: GameObjectData[],
  filePath: string,
  textures?: TextureResourceData,
}

/**
 * Game object settings stored on a layer.
 */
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

/**
 * Export-only game object metadata.
 */
type GameObjectExportMetaData = ExportableLayerData & FigmaLayerGeometryData & FigmaNodeIdentityData & {
  text_case?: TextCase,
  figma_children?: FigmaNodeId[],
  components?: GameObjectData[],
}

/**
 * Non-Defold game object data.
 */
type GameObjectTechnicalData = WithOptional<GameObjectSettingsData, "depth_axis" | "depth_layer"> & GameObjectExportMetaData

/**
 * Game object prepared for export.
 */
type GameObjectData = GameObjectDefoldData & GameObjectTechnicalData

/**
 * Game collection file.
 */
type SerializedGameCollectionData = SerializedFileData
